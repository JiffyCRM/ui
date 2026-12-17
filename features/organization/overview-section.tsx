"use client";

import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { OrgHeader } from "./org-header";
import { useOrganization } from "./use-organization";

interface OverviewSectionProps {
  organizationId: string;
}

interface OverviewCounts {
  members: number;
  pendingInvitations: number;
  roles: number;
}

/** The organization landing page: header, info card, and quick stats. */
export function OverviewSection({ organizationId }: OverviewSectionProps) {
  const { organization, loading, error } = useOrganization(organizationId);
  const [counts, setCounts] = useState<OverviewCounts | null>(null);
  const [countsLoading, setCountsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [membersRes, invitationsRes, rolesRes] = await Promise.all([
          fetch(`/api/organizations/${organizationId}/members`),
          fetch(`/api/organizations/${organizationId}/invitations`),
          fetch(`/api/organizations/${organizationId}/roles`),
        ]);
        const [membersData, invitationsData, rolesData] = await Promise.all([
          membersRes.json().catch(() => null),
          invitationsRes.json().catch(() => null),
          rolesRes.json().catch(() => null),
        ]);
        if (cancelled) {
          return;
        }
        setCounts({
          members: Array.isArray(membersData?.members) ? membersData.members.length : 0,
          pendingInvitations: Array.isArray(invitationsData?.invitations)
            ? invitationsData.invitations.filter(
                (invitation: { status: string }) => invitation.status === "pending",
              ).length
            : 0,
          roles: Array.isArray(rolesData?.roles) ? rolesData.roles.length : 0,
        });
      } catch {
        if (!cancelled) {
          setCounts(null);
        }
      } finally {
        if (!cancelled) {
          setCountsLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [organizationId]);

  if (loading) {
    return null; // OrgHeader renders its own skeleton while loading.
  }

  return (
    <>
      <OrgHeader organization={organization} loading={loading} error={error} />

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Organization Info</CardTitle>
            <CardDescription>Basic details about this organization</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between py-2 border-b">
              <span className="text-muted-foreground">Name</span>
              <span className="font-medium">{organization?.name}</span>
            </div>
            <div className="flex justify-between py-2 border-b">
              <span className="text-muted-foreground">Slug</span>
              <span className="font-medium font-mono">
                {organization?.slug ? `@${organization.slug}` : "Not set"}
              </span>
            </div>
            <div className="flex justify-between py-2 border-b">
              <span className="text-muted-foreground">Status</span>
              <Badge variant={organization?.status === "active" ? "default" : "secondary"}>
                {organization?.status}
              </Badge>
            </div>
            <div className="flex justify-between py-2 border-b">
              <span className="text-muted-foreground">Created</span>
              <span className="font-medium">
                {organization?.created_at
                  ? new Date(organization.created_at).toLocaleDateString()
                  : "Unknown"}
              </span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-muted-foreground">Updated</span>
              <span className="font-medium">
                {organization?.updated_at
                  ? new Date(organization.updated_at).toLocaleDateString()
                  : "Unknown"}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Quick Stats</CardTitle>
            <CardDescription>Member and invitation counts</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-3">
            <div className="p-4 bg-muted/50 rounded-lg text-center">
              <div className="text-3xl font-bold">
                {countsLoading ? "–" : counts?.members ?? "–"}
              </div>
              <div className="text-sm text-muted-foreground">Total Members</div>
            </div>
            <div className="p-4 bg-muted/50 rounded-lg text-center">
              <div className="text-3xl font-bold">
                {countsLoading ? "–" : counts?.pendingInvitations ?? "–"}
              </div>
              <div className="text-sm text-muted-foreground">Pending Invitations</div>
            </div>
            <div className="p-4 bg-muted/50 rounded-lg text-center">
              <div className="text-3xl font-bold">
                {countsLoading ? "–" : counts?.roles ?? "–"}
              </div>
              <div className="text-sm text-muted-foreground">Roles</div>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}