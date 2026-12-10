"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Plus, Users, Mail, ChevronLeft, Trash2, AlertCircle, Search, Settings as SettingsIcon, KeyRound, Database } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToastManager } from "@/components/ui/toast";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

interface Organization {
  organization_id: string;
  name: string;
  slug: string;
  status: string;
  created_at: string;
  updated_at: string;
}

interface Member {
  organization_id: string;
  internal_id: string;
  name: string | null;
  avatar_url: string | null;
  status: string;
  joined_at: string;
  roles: Role[];
  highest_position: number;
  created_at: string;
  updated_at: string;
}

interface Role {
  role_id: string;
  organization_id: string;
  name: string;
  position: number;
  is_everyone: boolean;
  is_default: boolean;
  color: string;
  hoist: boolean;
  mentionable: boolean;
  permissions: string[];
  created_at: string;
  updated_at: string;
}

interface Invitation {
  invitation_id: string;
  organization_id: string;
  invited_internal_id: string;
  roles: Role[];
  status: string;
  invited_by: string;
  expires_at: string;
  created_at: string;
  accepted_at: string;
}

interface EntityField {
  id: string;
  name: string;
  display_name: string;
  description: string;
  field_type: string;
  is_required: boolean;
  is_unique: boolean;
  is_sensitive: boolean;
  is_default: boolean;
  enum_options: string[];
  reference_entity_id: string;
  sort_order: number;
}

interface EntityWithFields {
  id: string;
  name: string;
  display_name: string;
  description: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
  fields: EntityField[];
}

const ROLE_PERMISSION_OPTIONS = [
  "org.members.read",
  "org.members.manage",
  "org.roles.read",
  "org.roles.assign",
  "org.invitations.read",
  "org.invitations.manage",
  "org.organization.update",
];

type Section = "overview" | "members" | "roles" | "invitations" | "entities" | "settings";

type MemberSort = "joined-desc" | "joined-asc" | "name-asc" | "name-desc";

const MEMBER_PAGE_SIZE = 10;

const MEMBER_SORT_OPTIONS: { value: MemberSort; label: string }[] = [
  { value: "joined-desc", label: "Join date (newest)" },
  { value: "joined-asc", label: "Join date (oldest)" },
  { value: "name-asc", label: "Name (A–Z)" },
  { value: "name-desc", label: "Name (Z–A)" },
];

/** Human join age, e.g. "today", "3 days ago", "2 months ago", "1 year ago". */
function formatJoinAge(iso: string): string {
  if (!iso) {
    return "Unknown";
  }
  const joinedMs = new Date(iso).getTime();
  if (Number.isNaN(joinedMs)) {
    return "Unknown";
  }
  const days = Math.floor((Date.now() - joinedMs) / 86_400_000);
  if (days <= 0) {
    return "today";
  }
  if (days === 1) {
    return "1 day ago";
  }
  if (days < 30) {
    return `${days} days ago`;
  }
  const months = Math.floor(days / 30);
  if (months < 12) {
    return months === 1 ? "1 month ago" : `${months} months ago`;
  }
  const years = Math.floor(days / 365);
  return years === 1 ? "1 year ago" : `${years} years ago`;
}

function joinedTime(member: Member): number {
  const time = member.joined_at ? new Date(member.joined_at).getTime() : 0;
  return Number.isNaN(time) ? 0 : time;
}

export function OrganizationDetailClient({ organizationId }: { organizationId: string }) {
  const router = useRouter();
  const { add } = useToastManager();

  const [organization, setOrganization] = useState<Organization | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [memberQuery, setMemberQuery] = useState("");
  const [memberSort, setMemberSort] = useState<MemberSort>("joined-desc");
  const [memberPage, setMemberPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const searchParams = useSearchParams();
  const sectionParam = searchParams.get("section");
  const entityParam = searchParams.get("entity");
  const activeSection: Section =
    sectionParam === "members" ||
    sectionParam === "roles" ||
    sectionParam === "invitations" ||
    sectionParam === "entities" ||
    sectionParam === "settings"
      ? sectionParam
      : "overview";

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRoleIds, setInviteRoleIds] = useState<string[]>([]);
  const [canManageMembers, setCanManageMembers] = useState(false);
  const [canAssignRoles, setCanAssignRoles] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [kickTarget, setKickTarget] = useState<Member | null>(null);
  const [kicking, setKicking] = useState(false);
  const [editTarget, setEditTarget] = useState<Member | null>(null);
  const [allRoles, setAllRoles] = useState<Role[]>([]);
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);
  const [rolesLoading, setRolesLoading] = useState(false);
  const [savingRoles, setSavingRoles] = useState(false);
  const [entities, setEntities] = useState<EntityWithFields[]>([]);
  const [createRoleOpen, setCreateRoleOpen] = useState(false);
  const [newRoleName, setNewRoleName] = useState("");
  const [newRolePermissions, setNewRolePermissions] = useState<string[]>([]);
  const [createEntityOpen, setCreateEntityOpen] = useState(false);
  const [newEntityName, setNewEntityName] = useState("");
  const [newEntityDisplayName, setNewEntityDisplayName] = useState("");

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [orgRes, membersRes, invitationsRes, rolesRes, entitiesRes] = await Promise.all([
          fetch(`/api/organizations/${organizationId}`),
          fetch(`/api/organizations/${organizationId}/members`),
          fetch(`/api/organizations/${organizationId}/invitations`),
          fetch(`/api/organizations/${organizationId}/roles`),
          fetch(`/api/organizations/${organizationId}/entities`),
        ]);
        if (!cancelled && orgRes.ok) {
          setOrganization(await orgRes.json());
        } else if (!cancelled) {
          setLoadError("Organization not found or you are not a member of it.");
        }
        if (!cancelled && membersRes.ok) {
          const data = await membersRes.json();
          setMembers(data.members || []);
          setCanManageMembers(Boolean(data.canManageMembers));
          setCanAssignRoles(Boolean(data.canAssignRoles));
          setCurrentUserId(data.currentUserId ?? null);
        }
        if (!cancelled && invitationsRes.ok) {
          const data = await invitationsRes.json();
          setInvitations(data.invitations || []);
        }
        if (!cancelled && rolesRes.ok) {
          const data = await rolesRes.json();
          setRoles(data.roles || []);
        }
        if (!cancelled && entitiesRes.ok) {
          const data = await entitiesRes.json();
          setEntities(data.entities || []);
        }
      } catch {
        if (!cancelled) {
          setLoadError(
            "Failed to load organization. Check that the membership service is running, then refresh the page.",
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
      setRolesLoading(true);
      try {
        const response = await fetch(`/api/organizations/${organizationId}/roles`);
        if (response.ok) {
          const data = await response.json();
          setAllRoles(data.roles || []);
        }
      } catch {
        // Roles list stays empty; save will surface any server error.
      } finally {
        setRolesLoading(false);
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
      const response = await fetch(`/api/organizations/${organizationId}/members/${editTarget.internal_id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ add_role_ids: addRoleIds, remove_role_ids: removeRoleIds }),
      });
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
      add({ title: "Success", description: "Member removed from organization", type: "success" });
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

  const selectedEntity =
    entities.find((entity) => entity.name === entityParam) ?? null;

  const filteredMembers = members.filter((member) =>
    (member.name ?? "").toLowerCase().includes(memberQuery.trim().toLowerCase()),
  );
  const sortedMembers = [...filteredMembers].sort((a, b) => {
    switch (memberSort) {
      case "joined-asc":
        return joinedTime(a) - joinedTime(b);
      case "name-asc":
        return (a.name ?? "").localeCompare(b.name ?? "");
      case "name-desc":
        return (b.name ?? "").localeCompare(a.name ?? "");
      default:
        return joinedTime(b) - joinedTime(a);
    }
  });
  const totalMemberPages = Math.max(1, Math.ceil(sortedMembers.length / MEMBER_PAGE_SIZE));
  const currentMemberPage = Math.min(memberPage, totalMemberPages);
  const pagedMembers = sortedMembers.slice(
    (currentMemberPage - 1) * MEMBER_PAGE_SIZE,
    currentMemberPage * MEMBER_PAGE_SIZE,
  );

  if (loading) {
    return (
      <div className="space-y-6 p-4">
        <Skeleton className="h-7 w-60" />
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardContent className="space-y-4">
              <Skeleton className="h-20 w-full" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="space-y-4">
              <Skeleton className="h-20 w-full" />
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4">
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => router.push("/organizations")}
          aria-label="Back to organizations"
        >
          <ChevronLeft className="size-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-semibold">{organization?.name}</h1>
          <p className="text-sm text-muted-foreground">
            {organization?.slug ? `@${organization.slug}` : "No slug"} • {organization?.status}
          </p>
        </div>
      </div>

      {loadError && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Couldn&apos;t load organization</AlertTitle>
              <AlertDescription>{loadError}</AlertDescription>
            </Alert>
          )}

          {activeSection === "overview" && (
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
                    <span className="font-medium font-mono">{organization?.slug ? `@${organization.slug}` : "Not set"}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b">
                    <span className="text-muted-foreground">Status</span>
                    <Badge variant={organization?.status === "active" ? "default" : "secondary"}>
                      {organization?.status}
                    </Badge>
                  </div>
                  <div className="flex justify-between py-2 border-b">
                    <span className="text-muted-foreground">Created</span>
                    <span className="font-medium">{organization?.created_at ? new Date(organization.created_at).toLocaleDateString() : "Unknown"}</span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-muted-foreground">Updated</span>
                    <span className="font-medium">{organization?.updated_at ? new Date(organization.updated_at).toLocaleDateString() : "Unknown"}</span>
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
                    <div className="text-3xl font-bold">{members.length}</div>
                    <div className="text-sm text-muted-foreground">Total Members</div>
                  </div>
                  <div className="p-4 bg-muted/50 rounded-lg text-center">
                    <div className="text-3xl font-bold">{invitations.filter(i => i.status === "pending").length}</div>
                    <div className="text-sm text-muted-foreground">Pending Invitations</div>
                  </div>
                  <div className="p-4 bg-muted/50 rounded-lg text-center">
                    <div className="text-3xl font-bold">{roles.length}</div>
                    <div className="text-sm text-muted-foreground">Roles</div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {activeSection === "members" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">Members</h2>
                <Button disabled>Invite Member</Button>
              </div>
              {members.length === 0 ? (
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <Users />
                    </EmptyMedia>
                    <EmptyTitle>No members yet</EmptyTitle>
                    <EmptyDescription>Invite people to join this organization.</EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <InputGroup className="w-full sm:max-w-xs">
                      <InputGroupAddon>
                        <Search />
                      </InputGroupAddon>
                      <InputGroupInput
                        placeholder="Filter by name…"
                        aria-label="Filter members by name"
                        value={memberQuery}
                        onChange={(e) => {
                          setMemberQuery(e.target.value);
                          setMemberPage(1);
                        }}
                      />
                    </InputGroup>
                    <Select
                      value={memberSort}
                      onValueChange={(value) => {
                        if (value) {
                          setMemberSort(value as MemberSort);
                          setMemberPage(1);
                        }
                      }}
                    >
                      <SelectTrigger aria-label="Sort members" className="w-48">
                        <SelectValue placeholder="Sort by" />
                      </SelectTrigger>
                      <SelectContent>
                        {MEMBER_SORT_OPTIONS.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {pagedMembers.length === 0 ? (
                    <Empty>
                      <EmptyHeader>
                        <EmptyMedia variant="icon">
                          <Users />
                        </EmptyMedia>
                        <EmptyTitle>No members match</EmptyTitle>
                        <EmptyDescription>
                          No member name matches “{memberQuery.trim()}”.
                        </EmptyDescription>
                      </EmptyHeader>
                      <EmptyContent>
                        <Button
                          variant="outline"
                          onClick={() => {
                            setMemberQuery("");
                            setMemberPage(1);
                          }}
                        >
                          Clear filter
                        </Button>
                      </EmptyContent>
                    </Empty>
                  ) : (
                    <>
                      <Card>
                        <CardContent>
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>Name</TableHead>
                                <TableHead>Joined</TableHead>
                                <TableHead className="text-right">
                                  <span className="sr-only">Actions</span>
                                </TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {pagedMembers.map((member) => (
                                <TableRow key={member.internal_id}>
                                  <TableCell>
                                    <div className="flex items-center gap-3">
                                      <Avatar className="h-8 w-8">
                                        {member.avatar_url ? (
                                          <AvatarImage src={member.avatar_url} alt={member.name ?? ""} />
                                        ) : null}
                                        <AvatarFallback>
                                          {(member.name?.charAt(0) ?? "?").toUpperCase()}
                                        </AvatarFallback>
                                      </Avatar>
                                      <div>
                                        <p className="font-medium">{member.name || "Unknown user"}</p>
                                        <div className="flex flex-wrap gap-1">
                                          {member.roles.map((role) => (
                                            <Badge key={role.role_id} variant="secondary">{role.name}</Badge>
                                          ))}
                                        </div>
                                      </div>
                                    </div>
                                  </TableCell>
                                  <TableCell className="text-sm text-muted-foreground">
                                    {member.joined_at ? (
                                      <>
                                        {new Date(member.joined_at).toLocaleDateString()}{" "}
                                        <span>({formatJoinAge(member.joined_at)})</span>
                                      </>
                                    ) : (
                                      "Unknown"
                                    )}
                                  </TableCell>
                                  <TableCell className="text-right">
                                    {canManageMembers && (
                                      <DropdownMenu>
                                        <DropdownMenuTrigger>
                                          <Button
                                            variant="ghost"
                                            size="icon"
                                            aria-label={`Settings for ${member.name || "member"}`}
                                          >
                                            <SettingsIcon className="size-4" />
                                          </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end">
                                          <DropdownMenuItem
                                            disabled={!canAssignRoles}
                                            onClick={() => void openEditRoles(member)}
                                          >
                                            Edit roles
                                          </DropdownMenuItem>
                                          <DropdownMenuItem
                                            disabled={member.internal_id === currentUserId}
                                            className="text-destructive"
                                            onClick={() => setKickTarget(member)}
                                          >
                                            Kick
                                          </DropdownMenuItem>
                                        </DropdownMenuContent>
                                      </DropdownMenu>
                                    )}
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </CardContent>
                      </Card>

                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <p className="text-sm text-muted-foreground">
                          Showing {(currentMemberPage - 1) * MEMBER_PAGE_SIZE + 1}–
                          {Math.min(currentMemberPage * MEMBER_PAGE_SIZE, sortedMembers.length)} of{" "}
                          {sortedMembers.length}
                        </p>
                        <Pagination>
                          <PaginationContent>
                            <PaginationItem>
                              <PaginationPrevious
                                href="#"
                                aria-disabled={currentMemberPage === 1}
                                className={currentMemberPage === 1 ? "pointer-events-none opacity-50" : ""}
                                onClick={(e) => {
                                  e.preventDefault();
                                  if (currentMemberPage > 1) {
                                    setMemberPage(currentMemberPage - 1);
                                  }
                                }}
                              />
                            </PaginationItem>
                            {Array.from({ length: totalMemberPages }, (_, i) => i + 1).map((page) => (
                              <PaginationItem key={page}>
                                <PaginationLink
                                  href="#"
                                  isActive={page === currentMemberPage}
                                  onClick={(e) => {
                                    e.preventDefault();
                                    setMemberPage(page);
                                  }}
                                >
                                  {page}
                                </PaginationLink>
                              </PaginationItem>
                            ))}
                            <PaginationItem>
                              <PaginationNext
                                href="#"
                                aria-disabled={currentMemberPage === totalMemberPages}
                                className={currentMemberPage === totalMemberPages ? "pointer-events-none opacity-50" : ""}
                                onClick={(e) => {
                                  e.preventDefault();
                                  if (currentMemberPage < totalMemberPages) {
                                    setMemberPage(currentMemberPage + 1);
                                  }
                                }}
                              />
                            </PaginationItem>
                          </PaginationContent>
                        </Pagination>
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          )}

          {activeSection === "roles" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">Roles</h2>
                <Button onClick={() => setCreateRoleOpen(true)}>
                  <Plus className="size-4" />
                  Create role
                </Button>
              </div>
              {roles.length === 0 ? (
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <KeyRound />
                    </EmptyMedia>
                    <EmptyTitle>No roles yet</EmptyTitle>
                    <EmptyDescription>Roles define what members can do in this organization.</EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <Card>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Name</TableHead>
                          <TableHead>Position</TableHead>
                          <TableHead>Permissions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {roles.map((role) => (
                          <TableRow key={role.role_id}>
                            <TableCell>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-medium">{role.name}</span>
                                {role.is_everyone && <Badge variant="secondary">@everyone</Badge>}
                                {role.permissions.includes("*") && <Badge>Owner</Badge>}
                              </div>
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">{role.position}</TableCell>
                            <TableCell>
                              <div className="flex flex-wrap gap-1">
                                {role.permissions.map((code) => (
                                  <Badge key={code} variant="outline">
                                    {code === "*" ? "All permissions" : code}
                                  </Badge>
                                ))}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {activeSection === "invitations" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">Invitations</h2>
                <Button onClick={() => setInviteOpen(true)}>
                  <Plus className="size-4" />
                  Invite Member
                </Button>
              </div>
              {invitations.length === 0 ? (
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <Mail />
                    </EmptyMedia>
                    <EmptyTitle>No invitations</EmptyTitle>
                    <EmptyDescription>Invite people to join this organization.</EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <Card>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Email</TableHead>
                          <TableHead>Roles</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Expires</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {invitations.map((inv) => (
                          <TableRow key={inv.invitation_id}>
                            <TableCell className="font-mono text-sm">{inv.invited_internal_id || "Pending email"}</TableCell>
                            <TableCell>
                              <div className="flex flex-wrap gap-1">
                                {inv.roles.map((role) => (
                                  <Badge key={role.role_id} variant="secondary">{role.name}</Badge>
                                ))}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant={inv.status === "pending" ? "default" : inv.status === "accepted" ? "default" : "secondary"}>
                                {inv.status}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                              {inv.expires_at ? new Date(inv.expires_at).toLocaleDateString() : "Unknown"}
                            </TableCell>
                            <TableCell className="text-right">
                              <DropdownMenu>
                                <DropdownMenuTrigger>
                                  <Button variant="ghost" size="icon" aria-label="Invitation actions">
                                    <AlertCircle className="size-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem className="text-destructive">Revoke</DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {activeSection === "entities" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">Entities</h2>
                <Button onClick={() => setCreateEntityOpen(true)}>
                  <Plus className="size-4" />
                  Create entity
                </Button>
              </div>
              {selectedEntity ? (
                <div className="space-y-4">
                  <Link
                    href={`/organizations/${organizationId}?section=entities`}
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                  >
                    <ChevronLeft className="size-4" />
                    All entities
                  </Link>
                  <Card>
                    <CardHeader>
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle>{selectedEntity.display_name}</CardTitle>
                        {selectedEntity.is_default && <Badge variant="secondary">Default</Badge>}
                        <Badge variant="outline">{selectedEntity.name}</Badge>
                      </div>
                      <CardDescription>
                        {selectedEntity.description || "No description"}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <h3 className="font-medium">Fields</h3>
                      {selectedEntity.fields.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No fields defined yet.</p>
                      ) : (
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Field</TableHead>
                              <TableHead>Type</TableHead>
                              <TableHead>Flags</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {selectedEntity.fields.map((field) => (
                              <TableRow key={field.id}>
                                <TableCell>
                                  <p className="font-medium">{field.display_name}</p>
                                  <p className="text-xs text-muted-foreground">{field.name}</p>
                                </TableCell>
                                <TableCell>
                                  <Badge variant="secondary">{field.field_type}</Badge>
                                </TableCell>
                                <TableCell>
                                  <div className="flex flex-wrap gap-1">
                                    {field.is_required && <Badge>Required</Badge>}
                                    {field.is_unique && <Badge variant="outline">Unique</Badge>}
                                    {field.is_sensitive && <Badge variant="outline">Sensitive</Badge>}
                                  </div>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      )}
                      <p className="text-sm text-muted-foreground">
                        Entity editor coming soon — fields are read-only from the entity service for now.
                      </p>
                    </CardContent>
                  </Card>
                </div>
              ) : entities.length === 0 ? (
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <Database />
                    </EmptyMedia>
                    <EmptyTitle>No entities yet</EmptyTitle>
                    <EmptyDescription>
                      Create your first entity to start structuring this organization&apos;s data.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {entities.map((entity) => (
                    <Card key={entity.id}>
                      <CardHeader>
                        <div className="flex flex-wrap items-center gap-2">
                          <CardTitle className="text-lg">{entity.display_name}</CardTitle>
                          {entity.is_default && <Badge variant="secondary">Default</Badge>}
                        </div>
                        <CardDescription>{entity.description || "No description"}</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <p className="text-sm text-muted-foreground">
                          {entity.fields.length} field{entity.fields.length === 1 ? "" : "s"}
                        </p>
                      </CardContent>
                      <CardFooter className="justify-end">
                        <Link
                          href={`/organizations/${organizationId}?section=entities&entity=${entity.name}`}
                          className={buttonVariants({ variant: "outline", size: "sm" })}
                        >
                          Open
                        </Link>
                      </CardFooter>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeSection === "settings" && (
            <Card>
              <CardHeader>
                <CardTitle>Organization Settings</CardTitle>
                <CardDescription>Manage organization name, slug, and status</CardDescription>
              </CardHeader>
              <CardContent>
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="org-name">Name</FieldLabel>
                    <Input id="org-name" defaultValue={organization?.name} disabled />
                    <FieldDescription>Editing coming soon</FieldDescription>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="org-slug">Slug</FieldLabel>
                    <Input id="org-slug" defaultValue={organization?.slug} disabled />
                    <FieldDescription>Editing coming soon</FieldDescription>
                  </Field>
                  <Field>
                    <FieldLabel>Status</FieldLabel>
                    <div className="flex gap-2">
                      <Badge variant={organization?.status === "active" ? "default" : "secondary"}>
                        {organization?.status}
                      </Badge>
                      <Button variant="outline" disabled>Change Status</Button>
                    </div>
                  </Field>
                </FieldGroup>
                <div className="pt-4 border-t mt-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-medium">Danger Zone</h4>
                      <p className="text-sm text-muted-foreground">Permanently delete this organization and all its data.</p>
                    </div>
                    <Button variant="destructive" disabled>
                      <Trash2 className="size-4" />
                      Delete Organization
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Invite Member</DialogTitle>
                <DialogDescription>Send an invitation to join this organization</DialogDescription>
              </DialogHeader>
              <form onSubmit={handleInvite}>
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="invite-email">Email</FieldLabel>
                    <Input
                      id="invite-email"
                      type="email"
                      placeholder="member@example.com"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      required
                    />
                  </Field>
                  <Field>
                    <FieldLabel>Roles</FieldLabel>
                    <div className="flex flex-wrap gap-2">
                      {roles.map((role) => (
                        <div key={role.role_id} className="flex items-center gap-2">
                          <Checkbox
                            id={`invite-role-${role.role_id}`}
                            checked={inviteRoleIds.includes(role.role_id)}
                            onCheckedChange={(checked) =>
                              setInviteRoleIds(
                                checked
                                  ? [...inviteRoleIds, role.role_id]
                                  : inviteRoleIds.filter((id) => id !== role.role_id),
                              )
                            }
                          />
                          <Label htmlFor={`invite-role-${role.role_id}`}>{role.name}</Label>
                        </div>
                      ))}
                    </div>
                  </Field>
                </FieldGroup>
                <DialogFooter className="mt-4">
                  <Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit">
                    <Plus className="size-4" />
                    Send Invitation
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>

      <Dialog open={createRoleOpen} onOpenChange={setCreateRoleOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create role</DialogTitle>
            <DialogDescription>
              Role creation is coming soon — this panel is a placeholder.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setCreateRoleOpen(false);
              setNewRoleName("");
              setNewRolePermissions([]);
              add({
                title: "Coming soon",
                description: "Role creation is not available yet — this panel is a placeholder.",
                type: "info",
              });
            }}
          >
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="new-role-name">Name</FieldLabel>
                <Input
                  id="new-role-name"
                  placeholder="e.g. Support"
                  value={newRoleName}
                  onChange={(e) => setNewRoleName(e.target.value)}
                  required
                />
              </Field>
              <Field>
                <FieldLabel>Permissions</FieldLabel>
                <div className="flex flex-wrap gap-2">
                  {ROLE_PERMISSION_OPTIONS.map((permission) => (
                    <div key={permission} className="flex items-center gap-2">
                      <Checkbox
                        id={`new-role-perm-${permission}`}
                        checked={newRolePermissions.includes(permission)}
                        onCheckedChange={(checked) =>
                          setNewRolePermissions(
                            checked
                              ? [...newRolePermissions, permission]
                              : newRolePermissions.filter((p) => p !== permission),
                          )
                        }
                      />
                      <Label htmlFor={`new-role-perm-${permission}`} className="font-mono text-xs">
                        {permission}
                      </Label>
                    </div>
                  ))}
                </div>
              </Field>
            </FieldGroup>
            <DialogFooter className="mt-4">
              <Button type="button" variant="outline" onClick={() => setCreateRoleOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">
                <Plus className="size-4" />
                Create role
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={createEntityOpen} onOpenChange={setCreateEntityOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create entity</DialogTitle>
            <DialogDescription>
              Entity creation is coming soon — this panel is a placeholder.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setCreateEntityOpen(false);
              setNewEntityName("");
              setNewEntityDisplayName("");
              add({
                title: "Coming soon",
                description: "Entity creation is not available yet — this panel is a placeholder.",
                type: "info",
              });
            }}
          >
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="new-entity-name">Name (slug)</FieldLabel>
                <Input
                  id="new-entity-name"
                  placeholder="e.g. invoice"
                  value={newEntityName}
                  onChange={(e) =>
                    setNewEntityName(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))
                  }
                  required
                />
                <FieldDescription>Lowercase letters, digits, and underscores. Unique per organization.</FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor="new-entity-display-name">Display name (optional)</FieldLabel>
                <Input
                  id="new-entity-display-name"
                  placeholder="Invoice"
                  value={newEntityDisplayName}
                  onChange={(e) => setNewEntityDisplayName(e.target.value)}
                />
              </Field>
            </FieldGroup>
            <DialogFooter className="mt-4">
              <Button type="button" variant="outline" onClick={() => setCreateEntityOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">
                <Plus className="size-4" />
                Create entity
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={editTarget !== null}
        onOpenChange={(open) => {
          if (!open && !savingRoles) {
            setEditTarget(null);
          }
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit roles</DialogTitle>
            <DialogDescription>
              Roles for {editTarget?.name || "this member"} in this organization.
            </DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field>
              <FieldLabel>Roles</FieldLabel>
              {rolesLoading ? (
                <Skeleton className="h-20 w-full" />
              ) : allRoles.length === 0 ? (
                <p className="text-sm text-muted-foreground">No roles available.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {allRoles.filter((role) => !role.is_everyone).map((role) => (
                    <div key={role.role_id} className="flex items-center gap-2">
                      <Checkbox
                        id={`edit-role-${role.role_id}`}
                        checked={selectedRoleIds.includes(role.role_id)}
                        disabled={!canAssignRoles}
                        onCheckedChange={(checked) =>
                          setSelectedRoleIds(
                            checked
                              ? [...selectedRoleIds, role.role_id]
                              : selectedRoleIds.filter((id) => id !== role.role_id),
                          )
                        }
                      />
                      <Label htmlFor={`edit-role-${role.role_id}`}>{role.name}</Label>
                    </div>
                  ))}
                </div>
              )}
              {!canAssignRoles && (
                <FieldDescription>
                  You don&apos;t have permission to assign roles in this organization.
                </FieldDescription>
              )}
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={savingRoles}
              onClick={() => setEditTarget(null)}
            >
              Cancel
            </Button>
            <Button onClick={() => void handleSaveRoles()} disabled={savingRoles || !canAssignRoles}>
              {savingRoles ? "Saving…" : "Save roles"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={kickTarget !== null}
        onOpenChange={(open) => {
          if (!open && !kicking) {
            setKickTarget(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Kick {kickTarget?.name || "this member"}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              They will be removed from this organization and lose access to
              its data. They can be invited again later.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={kicking}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void handleKick()}
              disabled={kicking}
              className={buttonVariants({ variant: "destructive" })}
            >
              {kicking ? "Kicking…" : "Kick member"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
