"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Send, Loader2, Bot, User, Copy, X, KeyRound, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "@/components/ui/toast";

const LLM_KEY_STORAGE = "jiffycrm.llm.apiKey";
const LLM_MODEL_STORAGE = "jiffycrm.llm.model";
const LLM_BASE_URL_STORAGE = "jiffycrm.llm.baseUrl";
const READ_ONLY_FALLBACK_ANSWER =
  "I can't answer this, but I can answer any question about read-only data.";
const UUID_PATTERN = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;
const THINKING_PATTERN = /<(think|thinking|analysis|antThinking)[\s\S]*?<\/\1\s*>/gi;

/** Strip reasoning blocks and opaque IDs before displaying assistant text. */
function sanitizeDisplay(text: string): string {
  return text
    .replace(THINKING_PATTERN, "")
    .replace(/<(think|thinking|analysis|antThinking)\b[^>]*>/gi, "")
    .replace(UUID_PATTERN, "")
    .replace(/\(\s*\)/g, "")
    .replace(/\[\s*\]/g, "")
    .replace(/ +([,.;:!?])/g, "$1")
    .trim();
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

type OrganizationOption = {
  organization_id: string;
  name: string;
  slug: string;
};

interface AgentChatClientProps {
  organizationId?: string;
  compact?: boolean;
}

export function AgentChatClient({
  organizationId,
  compact = false,
}: AgentChatClientProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [abortController, setAbortController] = useState<AbortController | null>(null);
  const [organizations, setOrganizations] = useState<OrganizationOption[]>([]);
  const [selectedOrganizationId, setSelectedOrganizationId] = useState("");
  const [selectionProp, setSelectionProp] = useState(organizationId ?? "");
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [keyDraft, setKeyDraft] = useState("");
  const [modelDraft, setModelDraft] = useState("");
  const [baseUrlDraft, setBaseUrlDraft] = useState("");
  const [showKeyPanel, setShowKeyPanel] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const activeOrganizationId =
    (organizationId ?? "") === selectionProp
      ? selectedOrganizationId || organizationId || ""
      : organizationId || "";

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const storedKey = window.localStorage.getItem(LLM_KEY_STORAGE) ?? "";
        const storedModel = window.localStorage.getItem(LLM_MODEL_STORAGE) ?? "";
        const storedBaseUrl = window.localStorage.getItem(LLM_BASE_URL_STORAGE) ?? "";
        setApiKey(storedKey);
        setKeyDraft(storedKey);
        setModel(storedModel);
        setModelDraft(storedModel);
        setBaseUrl(storedBaseUrl);
        setBaseUrlDraft(storedBaseUrl);
      } catch {
        // localStorage may be unavailable in private browsing.
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const saveKey = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedKey = keyDraft.trim();
    const trimmedModel = modelDraft.trim();
    const trimmedBaseUrl = baseUrlDraft.trim();
    try {
      if (trimmedKey) {
        window.localStorage.setItem(LLM_KEY_STORAGE, trimmedKey);
      } else {
        window.localStorage.removeItem(LLM_KEY_STORAGE);
      }
      if (trimmedModel) {
        window.localStorage.setItem(LLM_MODEL_STORAGE, trimmedModel);
      } else {
        window.localStorage.removeItem(LLM_MODEL_STORAGE);
      }
      if (trimmedBaseUrl) {
        window.localStorage.setItem(LLM_BASE_URL_STORAGE, trimmedBaseUrl);
      } else {
        window.localStorage.removeItem(LLM_BASE_URL_STORAGE);
      }
      setApiKey(trimmedKey);
      setModel(trimmedModel);
      setBaseUrl(trimmedBaseUrl);
      setShowKeyPanel(false);
      toast.add({
        title: trimmedKey ? "API key saved in this browser" : "API key cleared",
      });
    } catch {
      toast.add({
        title: "Could not save API key",
        description: "Browser storage is unavailable.",
        type: "error",
      });
    }
  };

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const orgsResponse = await fetch("/api/organizations");
        if (!orgsResponse.ok) return;
        const data = (await orgsResponse.json()) as {
          organizations?: OrganizationOption[];
        };
        if (cancelled) return;
        const items = data.organizations ?? [];
        setOrganizations(items);
        setSelectedOrganizationId(
          (current) => current || organizationId || items[0]?.organization_id || "",
        );
      } catch {
        // The chat surfaces a missing organization when the user submits.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [organizationId]);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  const copyToClipboard = async (text: string) => {
    await navigator.clipboard.writeText(text);
    toast.add({ title: "Copied to clipboard" });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;
    if (!activeOrganizationId) {
      toast.add({
        title: "Select an organization",
        description: "Choose an organization before asking the agent.",
        type: "error",
      });
      return;
    }

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: "user",
      content: input,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    const controller = new AbortController();
    setAbortController(controller);

    let assistantMessageId: string | null = null;
    const showFallbackAnswer = () => {
      setMessages((prev) => {
        if (assistantMessageId && prev.some((m) => m.id === assistantMessageId)) {
          return prev.map((m) =>
            m.id === assistantMessageId
              ? { ...m, content: READ_ONLY_FALLBACK_ANSWER }
              : m,
          );
        }
        return [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            content: READ_ONLY_FALLBACK_ANSWER,
            timestamp: new Date(),
          },
        ];
      });
    };

    try {
      const chatResponse = await fetch("/api/agent/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-organization-id": activeOrganizationId,
          ...(apiKey ? { "x-llm-api-key": apiKey } : {}),
          ...(model ? { "x-llm-model": model } : {}),
          ...(baseUrl ? { "x-llm-base-url": baseUrl } : {}),
        },
        body: JSON.stringify({
          organization_id: activeOrganizationId,
          messages: [
            ...messages.map((m) => ({ role: m.role, content: m.content })),
            { role: "user", content: input },
          ],
        }),
        signal: controller.signal,
      });

      if (!chatResponse.ok) {
        showFallbackAnswer();
        return;
      }

      const reader = chatResponse.body?.getReader();
      const decoder = new TextDecoder();
      let rawContent = "";
      const newAssistantMessageId = crypto.randomUUID();
      assistantMessageId = newAssistantMessageId;

      setMessages((prev) => [
        ...prev,
        {
          id: newAssistantMessageId,
          role: "assistant",
          content: "",
          timestamp: new Date(),
        },
      ]);

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split("\n").filter((line) => line.startsWith("data: "));

          for (const line of lines) {
            try {
              const data = JSON.parse(line.slice(6)) as {
                content?: string;
                error?: string;
              };
              if (data.error) {
                showFallbackAnswer();
                return;
              }
              if (data.content) {
                rawContent += data.content;
              }
            } catch {
              // Ignore parse errors
            }
          }
        }
      }

      // Render only the finalized, sanitized answer — never partial or reasoning text.
      const finalContent = sanitizeDisplay(rawContent);
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === assistantMessageId
            ? { ...msg, content: finalContent || READ_ONLY_FALLBACK_ANSWER }
            : msg,
        ),
      );
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        return;
      }
      console.error("Chat error:", error);
      showFallbackAnswer();
    } finally {
      setIsLoading(false);
      setAbortController(null);
    }
  };

  const handleStop = () => {
    if (abortController) {
      abortController.abort();
      setAbortController(null);
      setIsLoading(false);
    }
  };

  const organizationSelect = (
    <select
      value={activeOrganizationId}
      onChange={(event) => {
        setSelectionProp(organizationId ?? "");
        setSelectedOrganizationId(event.target.value);
      }}
      className="h-8 max-w-[180px] min-w-0 rounded-md border border-input bg-background px-2 text-xs"
      aria-label="Agent organization"
    >
      <option value="">Select organization</option>
      {activeOrganizationId &&
        !organizations.some((org) => org.organization_id === activeOrganizationId) && (
          <option value={activeOrganizationId}>Current organization</option>
        )}
      {organizations.map((org) => (
        <option key={org.organization_id} value={org.organization_id}>
          {org.name || org.slug}
        </option>
      ))}
    </select>
  );

  const keyButton = (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => setShowKeyPanel((open) => !open)}
      aria-expanded={showKeyPanel}
      title={apiKey ? "Change or clear your OpenAI-compatible API key" : "Set your OpenAI-compatible API key"}
      className="h-8 gap-1.5 text-xs"
    >
      {apiKey ? <Check className="size-3.5 text-emerald-500" /> : <KeyRound className="size-3.5" />}
      {apiKey ? "Key set" : "API key"}
    </Button>
  );

  const keyPanel = showKeyPanel ? (
    <form
      onSubmit={saveKey}
      className="border-b bg-muted/30 px-4 py-3 space-y-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold">
            <KeyRound className="size-3.5 text-muted-foreground" />
            <span>LLM connection</span>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Any OpenAI-compatible API. Saved in this browser only.
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => setShowKeyPanel(false)}
          aria-label="Close API key settings"
          className="size-6 shrink-0"
        >
          <X className="size-3.5" />
        </Button>
      </div>

      <div className="space-y-1">
        <label htmlFor="llm-api-key" className="block text-[11px] font-medium">
          API key <span className="font-normal text-muted-foreground">(required)</span>
        </label>
        <Input
          id="llm-api-key"
          type="password"
          autoComplete="off"
          value={keyDraft}
          onChange={(e) => setKeyDraft(e.target.value)}
          placeholder="sk-... or nvapi-..."
          aria-label="OpenAI-compatible API key"
          className="h-8 text-xs"
        />
      </div>

      <div className="space-y-1">
        <label htmlFor="llm-base-url" className="block text-[11px] font-medium">
          Base URL <span className="font-normal text-muted-foreground">(optional)</span>
        </label>
        <Input
          id="llm-base-url"
          type="text"
          autoComplete="off"
          value={baseUrlDraft}
          onChange={(e) => setBaseUrlDraft(e.target.value)}
          placeholder="https://integrate.api.nvidia.com/v1"
          aria-label="OpenAI-compatible base URL"
          className="h-8 text-xs"
        />
        <p className="text-[10px] text-muted-foreground">
          Default: NVIDIA NIM. For OpenAI use https://api.openai.com/v1.
        </p>
      </div>

      <div className="space-y-1">
        <label htmlFor="llm-model" className="block text-[11px] font-medium">
          Model <span className="font-normal text-muted-foreground">(optional)</span>
        </label>
        <Input
          id="llm-model"
          type="text"
          autoComplete="off"
          value={modelDraft}
          onChange={(e) => setModelDraft(e.target.value)}
          placeholder="nvidia/nemotron-3.5-lightning-30b-a3b"
          aria-label="LLM model"
          className="h-8 text-xs"
        />
        <p className="text-[10px] text-muted-foreground">
          Default: nvidia/nemotron-3.5-lightning-30b-a3b
        </p>
      </div>

      <div className="flex items-center justify-between gap-2 border-t pt-2.5">
        <span className="text-[10px] leading-tight text-muted-foreground">
          Key is sent to the UI server on each chat request.
        </span>
        <div className="flex shrink-0 gap-1.5">
          {apiKey && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setKeyDraft("");
                setModelDraft("");
                setBaseUrlDraft("");
                setApiKey("");
                setModel("");
                setBaseUrl("");
                try {
                  window.localStorage.removeItem(LLM_KEY_STORAGE);
                  window.localStorage.removeItem(LLM_MODEL_STORAGE);
                  window.localStorage.removeItem(LLM_BASE_URL_STORAGE);
                } catch {
                  // ignore storage errors
                }
                setShowKeyPanel(false);
                toast.add({ title: "API key cleared" });
              }}
              className="h-7 text-xs"
            >
              Clear
            </Button>
          )}
          <Button type="submit" size="sm" className="h-7 text-xs">
            Save
          </Button>
        </div>
      </div>
    </form>
  ) : null;

  return (
    <div
      className={
        compact
          ? "flex h-full min-h-0 flex-col"
          : "flex h-[calc(100vh-4rem)] flex-col"
      }
    >
      {!compact && (
        <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-sm supports-[backdrop-filter]:bg-background/60">
          <div className="flex max-w-4xl items-center justify-between gap-3 px-4 py-3.5 mx-auto lg:px-8">
            <div className="flex items-center gap-2">
              <span className="font-semibold tracking-tight text-foreground">AI Agent</span>
            </div>
            <div className="flex items-center gap-3">
              {organizationSelect}
              {keyButton}
              <span className="text-sm text-muted-foreground">
                Read-only CRM tools
              </span>
            </div>
          </div>
        </header>
      )}

      {compact ? (
        <div className="flex items-center justify-between gap-2 border-b px-4 py-2">
          <div>{organizationSelect}</div>
          {keyButton}
        </div>
      ) : null}

      {keyPanel}

      <ScrollArea className="flex-1 overflow-y-auto p-4 max-w-4xl mx-auto w-full">
        <div className="flex flex-col gap-4 max-w-3xl mx-auto w-full">
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-64 text-center text-muted-foreground">
              <Bot className="size-12 mb-4 opacity-50" />
              <h3 className="text-lg font-medium">Welcome to JiffyCRM AI Agent</h3>
              <p className="mt-2 text-sm max-w-xs">
                Ask about entities, fields, records, and organizations. Answers use
                read-only agent tools with your permissions.
              </p>
              <div className="mt-4 flex flex-wrap gap-2 justify-center text-xs text-muted-foreground">
                <span className="px-2 py-1 bg-muted rounded">{"\"Show me all accounts\""}</span>
                <span className="px-2 py-1 bg-muted rounded">{"\"List Deal fields\""}</span>
                <span className="px-2 py-1 bg-muted rounded">{"\"How many members in this org?\""}</span>
              </div>
            </div>
          )}

          {messages.map((message) => (
            <div
              key={message.id}
              className={`flex gap-3 ${message.role === "user" ? "flex-row-reverse" : ""}`}
            >
              <div
                className={`flex-shrink-0 size-8 rounded-full flex items-center justify-center ${
                  message.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted"
                }`}
              >
                {message.role === "user" ? (
                  <User className="size-4" />
                ) : (
                  <Bot className="size-4 text-muted-foreground" />
                )}
              </div>
              <div
                className={`flex flex-col gap-1 max-w-[70%] ${
                  message.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`px-4 py-2 rounded-2xl ${
                    message.role === "user"
                      ? "bg-primary text-primary-foreground rounded-tr-none"
                      : "bg-muted rounded-tl-none"
                  }`}
                >
                  <div className="prose prose-sm max-w-none whitespace-pre-wrap">
                    {message.content}
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground px-1">
                  <span>{message.timestamp.toLocaleTimeString()}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => copyToClipboard(message.content)}
                    className="opacity-0 group-hover:opacity-100 transition-opacity"
                    aria-label="Copy message"
                  >
                    <Copy className="size-3" />
                  </Button>
                </div>
              </div>
            </div>
          ))}

          {isLoading && (
            <div className="flex gap-3">
              <div className="flex-shrink-0 size-8 rounded-full bg-muted flex items-center justify-center">
                <Bot className="size-4 text-muted-foreground" />
              </div>
              <div className="bg-muted rounded-2xl rounded-tl-none px-4 py-2">
                <div className="flex items-center gap-2">
                  <Loader2 className="size-4 animate-spin text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">Thinking...</span>
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </ScrollArea>

      <div className="border-t border-border/60 bg-background/80 backdrop-blur-sm supports-[backdrop-filter]:bg-background/60">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <form onSubmit={handleSubmit} className="flex gap-2">
            <div className="flex-1 relative">
              <Textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  isLoading
                    ? "Agent is thinking..."
                    : activeOrganizationId
                      ? "Ask about your CRM data..."
                      : "Select an organization first"
                }
                disabled={isLoading || !activeOrganizationId}
                className="min-h-[44px] max-h-[200px] resize-none pr-10"
                rows={1}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSubmit(e as unknown as React.FormEvent);
                  }
                }}
              />
              {input && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-2 top-1/2 -translate-y-1/2"
                  onClick={() => setInput("")}
                  aria-label="Clear input"
                >
                  <X className="size-4 text-muted-foreground" />
                </Button>
              )}
            </div>
            <Button
              type="submit"
              disabled={!input.trim() || isLoading || !activeOrganizationId}
              size="lg"
              className="h-[44px]"
            >
              {isLoading ? (
                <>
                  <Loader2 className="size-4 mr-2 animate-spin" />
                  <X className="size-4" />
                </>
              ) : (
                <Send className="size-4" />
              )}
            </Button>
            {isLoading && (
              <Button
                type="button"
                variant="destructive"
                size="lg"
                onClick={handleStop}
                className="h-[44px]"
              >
                <X className="size-4 mr-2" />
                Stop
              </Button>
            )}
          </form>
          <p className="mt-2 text-xs text-center text-muted-foreground">
            Read-only agent · Respects permissions · Sensitive data filtered
          </p>
        </div>
      </div>
    </div>
  );
}
