"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Logo } from "@/components/logo";
import { useToastManager } from "@/components/ui/toast";

/**
 * First-run account setup. The auth proxy redirects every authenticated
 * request here while the signed-in user has no profile in the user
 * service; saving a name (+ optional avatar URL) lifts the gate.
 */
export function WelcomeClient() {
  const router = useRouter();
  const { add } = useToastManager();

  const [name, setName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const response = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), avatar_url: avatarUrl.trim() }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.details || data?.error || "Failed to create your profile");
      }
      window.dispatchEvent(
        new CustomEvent("jiffycrm:profile-updated", {
          detail: { name: data.profile?.name },
        }),
      );
      add({ title: "Success", description: "Your account is set up", type: "success" });
      router.push("/organizations");
      router.refresh();
    } catch (err) {
      setSaving(false);
      add({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed to create your profile",
        type: "error",
      });
    }
  };

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="space-y-4">
        <div className="flex items-center gap-2 text-lg font-semibold">
          <Logo />
          JiffyCRM
        </div>
        <div className="flex items-center gap-4">
          <Avatar className="h-16 w-16">
            {avatarUrl.trim() ? (
              <AvatarImage src={avatarUrl.trim()} alt={name.trim() || "Your avatar"} />
            ) : null}
            <AvatarFallback className="text-xl">
              {name.trim().charAt(0).toUpperCase() || "U"}
            </AvatarFallback>
          </Avatar>
          <div>
            <CardTitle className="text-2xl">Set up your account</CardTitle>
            <CardDescription>
              Welcome! Choose a display name to finish creating your account.
              You can add a picture now or skip it.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="welcome-name">Display name</FieldLabel>
              <Input
                id="welcome-name"
                placeholder="Your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={100}
                required
                autoFocus
              />
              <FieldDescription>
                1–100 characters. Shown to other JiffyCRM services when they look up your profile.
              </FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="welcome-avatar-url">Picture URL (optional)</FieldLabel>
              <Input
                id="welcome-avatar-url"
                type="url"
                placeholder="https://example.com/avatar.png"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
              />
              <FieldDescription>
                Link to an image. Leave empty to use your initial instead.
              </FieldDescription>
            </Field>
          </FieldGroup>
          <Button type="submit" className="mt-4 w-full" disabled={saving}>
            {saving ? "Creating your account…" : "Create account"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
