"use client";

import { useEffect, useState } from "react";

import { useToastManager } from "@/components/ui/toast";
import { OrgHeader } from "@/features/organization/org-header";
import type { Role } from "@/features/organization/org-types";
import { useOrganization } from "@/features/organization/use-organization";
import { InviteDialog } from "./invite-dialog";
import { InvitationsTable, type Invitation } from "./invitations-table";

interface InvitationsSectionProps {
  organizationId: string;
}

/** The invitations page: pending invitation list plus the invite dialog. */
export function InvitationsSection({ organizationId }: InvitationsSectionProps) {
  const { add } = useToastManager();
  const { organization, loading: orgLoading, error: orgError } = useOrganization(organizationId);

  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRoleIds, setInviteRoleIds] = useState<string[]>([]);
  const [allRoles, setAllRoles] = useState<Role[]>([]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      try {
        const [invitationsRes, rolesRes] = await Promise.all([
          fetch(`/api/organizations/${organizationId}/invitations`),
          fetch(`/api/organizations/${organizationId}/roles`),
        ]);
        const invitationsData = invitationsRes.ok ? await invitationsRes.json() : null;
        const rolesData = rolesRes.ok ? await rolesRes.json() : null;
        if (cancelled) {
          return;
        }
        setInvitations(invitationsData?.invitations || []);
        setAllRoles(rolesData?.roles || []);
      } catch {
        // The table renders its empty state; the invite handler surfaces errors.
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [organizationId]);

  const fetchInvitations = async () => {
    try {
      const response = await fetch(`/api/organizations/${organizationId}/invitations`);
      if (response.ok) {
        const data = await response.json();
        setInvitations(data.invitations || []);
      }
    } catch {
      // Refresh is best-effort; the invite handler surfaces its own result.
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetch(`/api/organizations/${organizationId}/invitations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: inviteEmail, role_ids: inviteRoleIds }),
      });
      if (!response.ok) throw new Error("Failed to create invitation");
      await fetchInvitations();
      setInviteOpen(false);
      setInviteEmail("");
      setInviteRoleIds([]);
      add({ title: "Success", description: "Invitation sent", type: "success" });
    } catch {
      add({ title: "Error", description: "Failed to create invitation", type: "error" });
    }
  };

  if (loading || orgLoading) {
    return null; // OrgHeader renders its own skeleton while loading.
  }

  return (
    <>
      <OrgHeader organization={organization} loading={orgLoading} error={orgError} />

      <InvitationsTable invitations={invitations} onInvite={() => setInviteOpen(true)} />

      <InviteDialog
        open={inviteOpen}
        allRoles={allRoles}
        inviteEmail={inviteEmail}
        inviteRoleIds={inviteRoleIds}
        saving={false}
        onOpenChange={setInviteOpen}
        onEmailChange={setInviteEmail}
        onRoleToggle={(roleId) =>
          setInviteRoleIds((current) =>
            current.includes(roleId)
              ? current.filter((id) => id !== roleId)
              : [...current, roleId],
          )
        }
        onSubmit={handleInvite}
      />
    </>
  );
}