"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { Plus, Users, AlertCircle } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useToastManager } from "@/components/ui/toast";

interface Organization {
  organization_id: string;
  name: string;
  slug: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export function OrganizationsContent() {
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [createOrgOpen, setCreateOrgOpen] = useState(false);
  const [newOrgName, setNewOrgName] = useState("");
  const [newOrgSlug, setNewOrgSlug] = useState("");
  const { add } = useToastManager();
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch("/api/organizations");
        if (response.status === 401) {
          if (!cancelled) {
            router.replace("/login");
          }
          return;
        }
        if (!response.ok) {
          throw new Error("Failed to fetch organizations");
        }
        const data = await response.json();
        if (!cancelled) {
          setOrganizations(data.organizations || []);
        }
      } catch {
        if (!cancelled) {
          setLoadError(
            "Failed to load organizations. Check that the membership service is running, then refresh the page.",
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
  }, [router]);

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetch("/api/organizations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newOrgName.trim() || newOrgSlug.trim(),
          slug: newOrgSlug.trim(),
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          data?.details || data?.error || "Failed to create organization",
        );
      }
      setOrganizations((prev) => [...prev, data as Organization]);
      window.dispatchEvent(
        new CustomEvent("jiffycrm:org-created", {
          detail: { organizationId: (data as Organization).organization_id },
        }),
      );
      setCreateOrgOpen(false);
      setNewOrgName("");
      setNewOrgSlug("");
      add({
        title: "Success",
        description: "Organization created successfully",
        type: "success",
      });
    } catch (err) {
      add({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed to create organization",
        type: "error",
      });
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-8 w-24" />
        </div>
        <Skeleton className="h-8 w-72" />
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardContent className="space-y-4">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-8 w-20" />
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Users className="size-6" />
          <h1 className="text-2xl font-semibold">Organizations</h1>
          <Badge variant="secondary">{organizations.length}</Badge>
        </div>
        <Button onClick={() => setCreateOrgOpen(true)}>
          <Plus className="size-4" />
          Create
        </Button>
      </div>

      {loadError && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Couldn&apos;t load organizations</AlertTitle>
          <AlertDescription>{loadError}</AlertDescription>
        </Alert>
      )}

      {organizations.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Users />
                </EmptyMedia>
                <EmptyTitle>No organizations yet</EmptyTitle>
                <EmptyDescription>
                  Create your first organization. You can only join an
                  organization when its owner invites you.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button onClick={() => setCreateOrgOpen(true)}>
                  <Plus className="size-4" />
                  Create Organization
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {organizations.map((org) => (
                <Card key={org.organization_id}>
                  <CardHeader>
                    <CardTitle className="text-lg">{org.name}</CardTitle>
                    <CardDescription>
                      {org.slug ? `@${org.slug}` : "No slug"} • {org.status}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground">
                      Created:{" "}
                      {org.created_at
                        ? new Date(org.created_at).toLocaleDateString()
                        : "Unknown"}
                    </p>
                  </CardContent>
                  <CardFooter className="justify-end">
                    <Link
                      href={`/organizations/${org.organization_id}`}
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                    >
                      Open
                    </Link>
                  </CardFooter>
                </Card>
              ))}
            </div>
      )}

      <Dialog open={createOrgOpen} onOpenChange={setCreateOrgOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create Organization</DialogTitle>
            <DialogDescription>
              Create a new organization. You will become the owner.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateOrg}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="organization-slug">Slug</FieldLabel>
                <Input
                  id="organization-slug"
                  placeholder="my-company"
                  value={newOrgSlug}
                  onChange={(e) =>
                    setNewOrgSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))
                  }
                  required
                />
                <FieldDescription>
                  Required. Lowercase letters, digits, and hyphens. Must be
                  unique — it can&apos;t match another organization&apos;s slug.
                </FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor="organization-name">Display name (optional)</FieldLabel>
                <Input
                  id="organization-name"
                  placeholder={newOrgSlug || "Defaults to your slug"}
                  value={newOrgName}
                  onChange={(e) => setNewOrgName(e.target.value)}
                  maxLength={100}
                />
                <FieldDescription>
                  Optional. Defaults to your slug if left empty.
                </FieldDescription>
              </Field>
            </FieldGroup>
            <DialogFooter className="mt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOrgOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit">
                <Plus className="size-4" />
                Create
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
