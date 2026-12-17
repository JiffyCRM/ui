"use client";

import { useEffect, useState } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useToastManager } from "@/components/ui/toast";
import { OrgHeader } from "@/features/organization/org-header";
import type { Member } from "@/features/organization/org-types";
import { useOrganization } from "@/features/organization/use-organization";
import { EditMemberRolesDialog } from "./edit-member-roles-dialog";
import { KickDialog } from "./kick-dialog";
import { MembersTable } from "./members-table";

interface MembersSectionProps {
  organizationId: string;
}

/** The members page: member list plus role assignment and kick dialogs. */
export function MembersSection({ organizationId }: MembersSectionProps) {
  const { add } = useToastManager();
  const { organization, loading: orgLoading, error: orgError } = useOrganization(organizationId);

  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [canManageMembers, setCanManageMembers] = useState(false);
  const [canAssignRoles, setCanAssignRoles] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [kickTarget, setKickTarget] = useState<Member | null>(null);
  const [kicking, setKicking] = useState(false);
  const [editTarget, setEditTarget] = useState<Member | null>(null);
  const [allRoles, setAllRoles] = useState<Member["roles"][number][]>([]);
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);
  const [savingRoles, setSavingRoles] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const response = await fetch(`/api/organizations/${organizationId}/members`);
        if (!response.ok) {
          throw new Error("failed");
        }
        const data = await response.json();
        if (cancelled) {
          return;
        }
        setMembers(data.members || []);
        setCanManageMembers(Boolean(data.canManageMembers));
        setCanAssignRoles(Boolean(data.canAssignRoles));
        setCurrentUserId(data.currentUserId ?? null);
      } catch {
        if (!cancelled) {
          setLoadError(
            "Failed to load members. Check that the membership service is running, then refresh the page.",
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
  }, [organizationId]);

  const refreshMembers = async () => {
    try {
      const response = await fetch(`/api/organizations/${organizationId}/members`);
      if (response.ok) {
        const data = await response.json();
        setMembers(data.members || []);
        setCanManageMembers(Boolean(data.canManageMembers));
        setCanAssignRoles(Boolean(data.canAssignRoles));
        setCurrentUserId(data.currentUserId ?? null);
      }
    } catch {
      // Best-effort refresh; the triggering action already reported its result.
    }
  };

  const openEditRoles = async (member: Member) => {
    setEditTarget(member);
    setSelectedRoleIds(member.roles.map((role) => role.role_id));
    if (allRoles.length === 0) {
      try {
        const response = await fetch(`/api/organizations/${organizationId}/roles`);
        if (response.ok) {
          const data = await response.json();
          setAllRoles(data.roles || []);
        }
      } catch {
        // Roles list stays empty; save will surface any server error.
      }
    }
  };

  const handleSaveRoles = async () => {
    if (!editTarget) {
      return;
    }
    const currentIds = editTarget.roles.map((role) => role.role_id);
    const addRoleIds = selectedRoleIds.filter((id) => !currentIds.includes(id));
    const removeRoleIds = currentIds.filter((id) => !selectedRoleIds.includes(id));
    setSavingRoles(true);
    try {
      const response = await fetch(
        `/api/organizations/${organizationId}/members/${editTarget.internal_id}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ add_role_ids: addRoleIds, remove_role_ids: removeRoleIds }),
        },
      );
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.details || data?.error || "Failed to update roles");
      }
      setEditTarget(null);
      add({ title: "Success", description: "Roles updated", type: "success" });
      await refreshMembers();
    } catch (err) {
      add({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed to update roles",
        type: "error",
      });
    } finally {
      setSavingRoles(false);
    }
  };

  const handleKick = async () => {
    if (!kickTarget) {
      return;
    }
    setKicking(true);
    try {
      const response = await fetch(
        `/api/organizations/${organizationId}/members/${kickTarget.internal_id}`,
        { method: "DELETE" },
      );
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.details || data?.error || "Failed to kick member");
      }
      setKickTarget(null);
      add({
        title: "Success",
        description: "Member removed from organization",
        type: "success",
      });
      await refreshMembers();
    } catch (err) {
      add({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed to kick member",
        type: "error",
      });
    } finally {
      setKicking(false);
    }
  };

  if (loading || orgLoading) {
    return null; // OrgHeader renders its own skeleton while loading.
  }

  return (
    <>
      <OrgHeader organization={organization} loading={orgLoading} error={orgError} />

      {loadError && (
        <Alert variant="destructive">
          <AlertTitle>Couldn&apos;t load members</AlertTitle>
          <AlertDescription>{loadError}</AlertDescription>
        </Alert>
      )}

      {!loadError && (
        <MembersTable
          members={members}
          canManageMembers={canManageMembers}
          canAssignRoles={canAssignRoles}
          currentUserId={currentUserId}
          organizationId={organizationId}
          onEditRoles={openEditRoles}
          onKick={(member) => setKickTarget(member)}
        />
      )}

      <EditMemberRolesDialog
        open={editTarget !== null}
        memberName={editTarget?.name ?? null}
        allRoles={allRoles}
        selectedRoleIds={selectedRoleIds}
        canAssignRoles={canAssignRoles}
        saving={savingRoles}
        onOpenChange={(open) => {
          if (!open && !savingRoles) {
            setEditTarget(null);
          }
        }}
        onRoleToggle={(roleId) =>
          setSelectedRoleIds((current) =>
            current.includes(roleId)
              ? current.filter((id) => id !== roleId)
              : [...current, roleId],
          )
        }
        onSave={() => void handleSaveRoles()}
        onCancel={() => setEditTarget(null)}
      />

      <KickDialog
        open={kickTarget !== null}
        memberName={kickTarget?.name ?? null}
        kicking={kicking}
        onOpenChange={(open) => {
          if (!open) {
            setKickTarget(null);
          }
        }}
        onKick={() => void handleKick()}
      />
    </>
  );
}