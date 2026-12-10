"use client";

import { useState, useEffect } from "react";
import { ShieldCheck, Trash2, AlertCircle } from "lucide-react";

import { signOutAction, signInWithGoogle, signInWithMicrosoft } from "@/app/actions/auth";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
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
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { useToastManager } from "@/components/ui/toast";

interface UserProfile {
  internal_id: string;
  name: string;
  avatar_url: string;
  created_at: string;
  updated_at: string;
}

interface ProviderAccount {
  id: string;
  provider: string;
  created_at: string;
}

// The only providers that can be connected (identity-link provider ids).
const SUPPORTED_PROVIDERS = [
  { id: "google", label: "Google" },
  { id: "microsoft-entra-id", label: "Microsoft Entra ID" },
] as const;

export function SettingsClient() {
  const { add } = useToastManager();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [providers, setProviders] = useState<ProviderAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [profileRes, providersRes] = await Promise.all([
          fetch("/api/user/profile"),
          fetch("/api/user/providers"),
        ]);
        if (!cancelled && profileRes.ok) {
          const data = await profileRes.json();
          const loaded: UserProfile | null = data.profile ?? null;
          setProfile(loaded);
          setName(loaded?.name ?? "");
          setAvatarUrl(loaded?.avatar_url ?? "");
        } else if (!cancelled) {
          setLoadError(
            "Failed to load your profile. Check that the user service is running, then refresh the page.",
          );
        }
        if (!cancelled && providersRes.ok) {
          const data = await providersRes.json();
          setProviders(data.providers || []);
        }
      } catch {
        if (!cancelled) {
          setLoadError(
            "Failed to load your profile. Check that the user service is running, then refresh the page.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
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
        throw new Error(data?.details || data?.error || "Failed to save profile");
      }
      setProfile(data.profile as UserProfile);
      window.dispatchEvent(
        new CustomEvent("jiffycrm:profile-updated", {
          detail: { name: (data.profile as UserProfile).name },
        }),
      );
      add({ title: "Success", description: "Profile saved", type: "success" });
    } catch (err) {
      add({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed to save profile",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProfile = async () => {
    setDeleting(true);
    try {
      const response = await fetch("/api/user/profile", { method: "DELETE" });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.details || data?.error || "Failed to delete profile");
      }
      add({ title: "Success", description: "Profile deleted", type: "success" });
      await signOutAction();
    } catch (err) {
      setDeleting(false);
      setDeleteOpen(false);
      add({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed to delete profile",
        type: "error",
      });
    }
  };

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-6 p-4">
        <Skeleton className="h-7 w-48" />
        <Card>
          <CardHeader className="space-y-2">
            <Skeleton className="h-12 w-12 rounded-full" />
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-4 w-full max-w-md" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-20 w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 p-4">
      {loadError && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Couldn&apos;t load your profile</AlertTitle>
          <AlertDescription>{loadError}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-center gap-4">
            <Avatar className="h-20 w-20">
              {profile?.avatar_url ? (
                <AvatarImage src={profile.avatar_url} alt={profile.name} />
              ) : null}
              <AvatarFallback className="text-2xl">
                {profile?.name?.charAt(0).toUpperCase() || "U"}
              </AvatarFallback>
            </Avatar>
            <div>
              <CardTitle className="text-2xl">
                {profile?.name || "Set up your profile"}
              </CardTitle>
              <CardDescription>
                {profile
                  ? "This profile is visible to other services that look you up by your internal ID."
                  : "You haven't saved a profile yet. Choose a display name to get started."}
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Separator className="mb-4" />
          <form onSubmit={handleSaveProfile}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="profile-name">Display name</FieldLabel>
                <Input
                  id="profile-name"
                  placeholder="Your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={100}
                  required
                />
                <FieldDescription>
                  1–100 characters. Shown to other JiffyCRM services when they look up your profile.
                </FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor="profile-avatar-url">Avatar URL (optional)</FieldLabel>
                <Input
                  id="profile-avatar-url"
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
            <div className="mt-4 flex gap-2">
              <Button type="submit" disabled={saving}>
                {saving ? "Saving…" : "Save profile"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Sign-in methods</CardTitle>
          <CardDescription>
            Connect Google or Microsoft to sign in with it. You MUST use the
            same email address as your current account — connecting with a
            different email will create a new, separate account instead of
            linking to this one.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {SUPPORTED_PROVIDERS.map((supported) => {
            const linked = providers.find((p) => p.provider === supported.id);
            return (
              <div
                key={supported.id}
                className="flex items-center justify-between p-4 border rounded-lg"
              >
                <div className="flex items-center gap-3">
                  <ShieldCheck className="size-5" />
                  <p className="font-medium">{supported.label}</p>
                </div>
                {linked ? (
                  <Badge>Connected</Badge>
                ) : (
                  <form action={supported.id === "google" ? signInWithGoogle : signInWithMicrosoft}>
                    <Button type="submit" variant="outline" size="sm">
                      Connect
                    </Button>
                  </form>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Password &amp; two-factor authentication</CardTitle>
          <CardDescription>
            JiffyCRM uses enterprise single sign-on. Passwords and
            two-factor authentication are managed by your identity
            provider and cannot be changed here.
          </CardDescription>
        </CardHeader>
      </Card>

      <Card className="border-destructive/50">
        <CardHeader>
          <CardTitle className="text-destructive">Delete profile</CardTitle>
          <CardDescription>
            Soft-deletes your profile (display name and avatar) in the
            user service. Your sign-in identity and organization
            memberships are not affected, and saving a new profile
            later restores it.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            variant="destructive"
            disabled={!profile || deleting}
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 className="size-4" />
            Delete profile
          </Button>
          {!profile && (
            <p className="mt-2 text-sm text-muted-foreground">
              No profile exists yet, so there is nothing to delete.
            </p>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete your profile?</AlertDialogTitle>
            <AlertDialogDescription>
              Your display name and avatar will be removed from the user
              service and you will be signed out. Your sign-in identity
              and organization memberships are kept, and you can restore
              the profile by saving a new one after signing back in.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteProfile}
              disabled={deleting}
              className={buttonVariants({ variant: "destructive" })}
            >
              {deleting ? "Deleting…" : "Delete profile"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

    </div>
  );
}
