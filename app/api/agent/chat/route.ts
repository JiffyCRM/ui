import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, type CurrentUser } from "@/lib/auth/session";
import {
  AgentError,
  getEntity,
  getField,
  getRecord,
  listEntities,
  listFields,
  listFilterableFields,
  listMyOrganizations,
  listRecords,
  listSortableFields,
} from "@/lib/agent-service";
import { listMembers, MembershipError } from "@/lib/membership";

export const runtime = "nodejs";

type ChatMessage = { role?: string; content?: string };

type LLMMessage =
  | { role: "system" | "user" | "assistant"; content: string }
  | { role: "assistant"; content: string | null; tool_calls: ToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };

type ToolCall = {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
};

type ToolDef = {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
};

const DEFAULT_NVIDIA_BASE_URL = "https://integrate.api.nvidia.com/v1";
const DEFAULT_NVIDIA_MODEL = "nvidia/nemotron-3.5-lightning-30b-a3b";
const LLM_TIMEOUT_MS = 60_000;
const MAX_TOOL_ROUNDS = 6;

/** Return an HTTP status for a gRPC agent failure. */
function agentErrorStatus(error: unknown): number {
  if (error instanceof MembershipError) {
    if (error.grpcCode === 16) return 401;
    if (error.grpcCode === 7) return 403;
    return 502;
  }
  if (!(error instanceof AgentError)) return 500;
  switch (error.grpcCode) {
    case 16:
      return 401;
    case 7:
      return 403;
    case 3:
      return 400;
    case 5:
      return 404;
    case 14:
      return 504;
    default:
      return 502;
  }
}

/** Build an error message without leaking downstream implementation details. */
function agentErrorMessage(error: unknown): string {
  if (
    (error instanceof AgentError || error instanceof MembershipError) &&
    error.grpcCode === 7
  ) {
    return "You do not have permission to read that CRM data.";
  }
  if (
    (error instanceof AgentError || error instanceof MembershipError) &&
    error.grpcCode === 16
  ) {
    return "Your session could not be authenticated by the agent service.";
  }
  if (error instanceof Error && error.message === "LLM_TIMEOUT") {
    return "The LLM timed out. Try a faster model in the API key panel.";
  }
  return "The agent service could not answer that request.";
}



const UUID_PATTERN = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;
const THINKING_PATTERN = /<(think|thinking|analysis|antThinking)[\s\S]*?<\/\1\s*>/gi;

/** Remove reasoning blocks and opaque IDs before any answer reaches the UI. */
function sanitizeAnswer(text: string): string {
  return text
    .replace(THINKING_PATTERN, "")
    .replace(/<(think|thinking|analysis|antThinking)\b[^>]*>/gi, "")
    .replace(UUID_PATTERN, "")
    .replace(/\(\s*\)/g, "")
    .replace(/\[\s*\]/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/ +([,.;:!?])/g, "$1")
    .replace(/ *\n *\n *(?=\n|$)/g, "")
    .trim();
}

function readOnlyTools(): ToolDef[] {
  const orgId = { type: "string", description: "Organization UUID (internal only; never show in answers)." };
  return [
    tool("list_members", "Count or list members of an organization (requires org.members.read permission). Returns total count and counts by status. Use when the user asks how many members/users are in an organization.", { type: "object", properties: { organization_id: orgId }, required: ["organization_id"], additionalProperties: false }),
    tool("list_entities", "List CRM entity definitions (objects like contacts/deals).", { type: "object", properties: { organization_id: orgId }, required: ["organization_id"], additionalProperties: false }),
    tool("get_entity", "Get one entity definition by ID.", { type: "object", properties: { organization_id: orgId, id: { type: "string", description: "Entity UUID." } }, required: ["organization_id", "id"], additionalProperties: false }),
    tool("list_fields", "List field definitions for an entity, including sensitivity/filterable/sortable flags.", { type: "object", properties: { organization_id: orgId, entity_id: { type: "string", description: "Entity UUID." } }, required: ["organization_id", "entity_id"], additionalProperties: false }),
    tool("get_field", "Get one field definition by ID.", { type: "object", properties: { organization_id: orgId, id: { type: "string", description: "Field UUID." } }, required: ["organization_id", "id"], additionalProperties: false }),
    tool("list_records", "List CRM records. Sensitive values are stripped by the agent service. Never filter/sort on sensitive fields.", {
      type: "object",
      properties: {
        organization_id: orgId,
        entity_definition_id: { type: "string", description: "Entity UUID (preferred)." },
        entity_name: { type: "string", description: "Entity slug/name when ID is unknown." },
        limit: { type: "integer", minimum: 1, maximum: 50, description: "Max records (default 20)." },
        offset: { type: "integer", minimum: 0, description: "Pagination offset (default 0)." },
      },
      required: ["organization_id"],
      additionalProperties: false,
    }),
    tool("get_record", "Get one CRM record by ID. Sensitive values are stripped by the agent service.", { type: "object", properties: { organization_id: orgId, record_id: { type: "string", description: "Record UUID." } }, required: ["organization_id", "record_id"], additionalProperties: false }),
    tool("list_filterable_fields", "List non-sensitive fields that can be used for record filtering.", { type: "object", properties: { organization_id: orgId, entity_definition_id: { type: "string" }, entity_name: { type: "string" } }, required: ["organization_id"], additionalProperties: false }),
    tool("list_sortable_fields", "List non-sensitive fields that can be used for record sorting.", { type: "object", properties: { organization_id: orgId, entity_definition_id: { type: "string" }, entity_name: { type: "string" } }, required: ["organization_id"], additionalProperties: false }),
  ];
}

function tool(name: string, description: string, parameters: Record<string, unknown>): ToolDef {
  return { type: "function", function: { name, description, parameters } };
}

function normalizeBaseURL(value: string | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return trimmed.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

function llmConfig(request: NextRequest) {
  const apiKey =
    request.headers.get("x-llm-api-key")?.trim() ||
    process.env.NVIDIA_API_KEY?.trim() ||
    process.env.OPENAI_API_KEY?.trim() ||
    process.env.LLM_API_KEY?.trim() ||
    "";
  const baseURL =
    normalizeBaseURL(request.headers.get("x-llm-base-url") ?? undefined) ||
    normalizeBaseURL(process.env.NVIDIA_BASE_URL) ||
    normalizeBaseURL(process.env.OPENAI_BASE_URL) ||
    normalizeBaseURL(process.env.LLM_BASE_URL) ||
    DEFAULT_NVIDIA_BASE_URL;
  const model =
    request.headers.get("x-llm-model")?.trim() ||
    process.env.NVIDIA_MODEL?.trim() ||
    process.env.OPENAI_MODEL?.trim() ||
    process.env.LLM_MODEL?.trim() ||
    DEFAULT_NVIDIA_MODEL;
  return { apiKey, baseURL, model };
}

async function callLLM(request: NextRequest, messages: LLMMessage[], tools: ToolDef[]): Promise<{ content: string | null; tool_calls?: ToolCall[] }> {
  const { apiKey, baseURL, model } = llmConfig(request);
  if (!apiKey) {
    throw new Error("LLM_API_KEY_MISSING");
  }
  let res: Response;
  try {
    res = await fetch(`${baseURL}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, messages, tools, tool_choice: "auto", stream: false, temperature: 0.2, max_tokens: 900 }),
      signal: AbortSignal.timeout(LLM_TIMEOUT_MS),
    });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new Error("LLM_TIMEOUT");
    }
    throw error;
  }
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 400);
    throw new Error(`LLM request failed (${res.status}): ${detail}`);
  }
  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string | null; tool_calls?: ToolCall[] } }>;
  };
  const message = json.choices?.[0]?.message;
  // Ignore reasoning_content / reasoning fields: thinking is never surfaced.
  return { content: message?.content ?? null, tool_calls: message?.tool_calls };
}

function systemPrompt(organizationId: string): string {
  return [
    "You are the JiffyCRM agent assistant.",
    "Only answer questions about the user's JiffyCRM data that can be answered with the provided read-only tools (members, entities, fields, records, filterable/sortable fields).",
    "If the user greets you or makes small talk (e.g. hi, hello, thanks), respond briefly and politely and invite them to ask a CRM data question.",
    "If the question is not about JiffyCRM data, refuse. This includes math, general knowledge, trivia, world facts, coding help, opinions, or anything outside the CRM data.",
    "For refusals, reply exactly with: \"I can only help with read-only questions about your JiffyCRM data (organizations, members, entities, fields, and records).\"",
    "Never answer general-knowledge or math questions, even if you know the answer.",
    "Use the provided tools to fetch real data; never invent records, fields, IDs, or permissions.",
    "Never include UUIDs, opaque IDs, internal IDs, organization IDs, record IDs, entity IDs, field IDs, member IDs, or any ID values in your answers. Refer to items only by their names or labels.",
    "Never output chain-of-thought, reasoning, or <think>/<thinking>/<analysis> blocks. Return only the final answer.",
    "Do not perform or suggest write actions (no create/update/delete/send).",
    "Sensitive field values are stripped by the agent service; if data is missing because it is sensitive or unauthorized, say so plainly.",
    `Internal default organization_id for tool calls: ${organizationId}. Use it internally, never show it to the user.`,
    "Be concise and factual. Format lists/tables clearly in Markdown.",
  ].join(" ");
}

function parseArgs(raw: string): Record<string, unknown> {
  try {
    const value = JSON.parse(raw || "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

async function runTool(
  name: string,
  args: Record<string, unknown>,
  userId: string,
  organizationId: string,
): Promise<unknown> {
  const org = typeof args.organization_id === "string" && args.organization_id ? args.organization_id : organizationId;
  switch (name) {
    case "list_members": {
      const members = await listMembers(userId, org);
      const byStatus: Record<string, number> = {};
      for (const member of members) {
        byStatus[member.status] = (byStatus[member.status] ?? 0) + 1;
      }
      return { total: members.length, by_status: byStatus };
    }
    case "list_entities":
      return { entities: await listEntities(userId, org) };
    case "get_entity":
      return { entity: await getEntity(userId, org, String(args.id ?? "")) };
    case "list_fields":
      return { fields: await listFields(userId, org, String(args.entity_id ?? "")) };
    case "get_field":
      return { field: await getField(userId, org, String(args.id ?? "")) };
    case "list_records": {
      const entityId = typeof args.entity_definition_id === "string" ? args.entity_definition_id : "";
      const entityName = typeof args.entity_name === "string" ? args.entity_name : undefined;
      if (!entityId && !entityName) return { error: "entity_definition_id or entity_name is required" };
      const limit = typeof args.limit === "number" ? Math.min(50, Math.max(1, Math.floor(args.limit))) : 20;
      const offset = typeof args.offset === "number" ? Math.max(0, Math.floor(args.offset)) : 0;
      return await listRecords(userId, org, { entity_definition_id: entityId, entity_name: entityName, limit, offset });
    }
    case "get_record":
      return { record: await getRecord(userId, org, String(args.record_id ?? "")) };
    case "list_filterable_fields":
      return { fields: await listFilterableFields(userId, org, { entity_definition_id: String(args.entity_definition_id ?? ""), entity_name: typeof args.entity_name === "string" ? args.entity_name : undefined }) };
    case "list_sortable_fields":
      return { fields: await listSortableFields(userId, org, { entity_definition_id: String(args.entity_definition_id ?? ""), entity_name: typeof args.entity_name === "string" ? args.entity_name : undefined }) };
    default:
      return { error: `Unknown tool: ${name}` };
  }
}

function safeJson(value: unknown): string {
  return JSON.stringify(value, (_k, v) => (typeof v === "bigint" ? v.toString() : v));
}

/** Answer a question using an LLM with read-only agent tools. */
async function answerQuery(
  request: NextRequest,
  userId: string,
  organizationId: string,
  messages: ChatMessage[],
): Promise<string> {
  const llmMessages: LLMMessage[] = [
    { role: "system", content: systemPrompt(organizationId) },
    ...messages
      .filter((m): m is { role: "user" | "assistant"; content: string } =>
        (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim().length > 0,
      )
      .slice(-12)
      .map((m) => ({ role: m.role, content: m.content.trim() })),
  ];

  const tools = readOnlyTools();
  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    const result = await callLLM(request, llmMessages, tools);
    const toolCalls = result.tool_calls ?? [];
    if (toolCalls.length === 0) {
      return sanitizeAnswer(result.content ?? "") || "I couldn't produce an answer from the available CRM data.";
    }

    llmMessages.push({ role: "assistant", content: sanitizeAnswer(result.content ?? "") || null, tool_calls: toolCalls });
    for (const call of toolCalls) {
      const name = call.function?.name ?? "";
      const args = parseArgs(call.function?.arguments ?? "{}");
      try {
        const output = await runTool(name, args, userId, organizationId);
        llmMessages.push({ role: "tool", tool_call_id: call.id, content: safeJson(output) });
      } catch (error) {
        const message = error instanceof AgentError ? agentErrorMessage(error) : "Tool execution failed.";
        llmMessages.push({ role: "tool", tool_call_id: call.id, content: safeJson({ error: message }) });
      }
    }
  }

  return "I reached the tool-call limit while gathering CRM data. Please narrow the question.";
}

/** Resolve the active organization from the header or the caller's memberships. */
async function resolveOrganizationId(
  user: CurrentUser,
  request: NextRequest,
): Promise<string> {
  const headerOrgId = request.headers.get("x-organization-id")?.trim();
  if (headerOrgId) return headerOrgId;

  const organizations = await listMyOrganizations(user.id);
  const firstOrg = organizations[0];
  if (!firstOrg) {
    throw new AgentError(3, "x-organization-id header required");
  }
  return firstOrg.organization_id;
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { messages?: ChatMessage[]; organization_id?: string } = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const messages = Array.isArray(body.messages) ? body.messages : [];
  const lastMessage = [...messages].reverse().find((message) => message.role === "user");
  const userQuery = lastMessage?.content?.trim() ?? "";
  if (!userQuery) {
    return NextResponse.json({ error: "Empty query" }, { status: 400 });
  }

  let answer: string;
  try {
    const organizationId =
      body.organization_id?.trim() || (await resolveOrganizationId(user, request));
    const history = messages.filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string");
    answer = await answerQuery(request, user.id, organizationId, history.length > 0 ? history : [{ role: "user", content: userQuery }]);
  } catch (error) {
    console.error("Agent chat error:", error);
    if (error instanceof Error && error.message === "LLM_API_KEY_MISSING") {
      return NextResponse.json(
        { error: "Add your OpenAI-compatible API key in the AI Agent panel (stored in this browser), or start the UI with NVIDIA_API_KEY / OPENAI_API_KEY." },
        { status: 503 },
      );
    }
    return NextResponse.json(
      { error: agentErrorMessage(error) },
      { status: agentErrorStatus(error) },
    );
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(
        encoder.encode(`data: ${JSON.stringify({ content: answer })}\n\n`),
      );
      controller.close();
    },
  });

  return new NextResponse(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
