"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Users, Settings as SettingsIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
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
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

import type { Member } from "@/features/organization/org-types";

interface MembersTableProps {
  members: Member[];
  canManageMembers: boolean;
  canAssignRoles: boolean;
  currentUserId: string | null;
  organizationId: string;
  onEditRoles: (member: Member) => void;
  onKick: (member: Member) => void;
}

const MEMBER_PAGE_SIZE = 10;

const MEMBER_SORT_OPTIONS: { value: string; label: string }[] = [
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

function joinedTime(member: { joined_at: string | null }): number {
  const time = member.joined_at ? new Date(member.joined_at).getTime() : 0;
  return Number.isNaN(time) ? 0 : time;
}

export function MembersTable({
  members,
  canManageMembers,
  canAssignRoles,
  currentUserId,
  organizationId,
  onEditRoles,
  onKick,
}: MembersTableProps) {
  const router = useRouter();
  const [memberQuery, setMemberQuery] = useState("");
  const [memberSort, setMemberSort] = useState<"joined-desc" | "joined-asc" | "name-asc" | "name-desc">("joined-desc");
  const [memberPage, setMemberPage] = useState(1);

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

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Members</h2>
        <Button onClick={() => router.push(`/organizations/${organizationId}/members/invite`)} disabled>
          Invite Member
        </Button>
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
                  setMemberSort(value as typeof memberSort);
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
                                <DropdownMenuTrigger
                                  className="inline-flex items-center justify-center rounded-lg p-1 hover:bg-muted transition-colors"
                                  aria-label={`Settings for ${member.name || "member"}`}
                                >
                                  <SettingsIcon className="size-4" />
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem
                                    disabled={!canAssignRoles}
                                    onClick={() => void onEditRoles(member)}
                                  >
                                    Edit roles
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    disabled={member.internal_id === currentUserId}
                                    className="text-destructive"
                                    onClick={() => onKick(member)}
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
              <Pagination className="flex justify-center">
                <PaginationContent>
                  <PaginationItem>
                    <PaginationPrevious
                      aria-disabled={currentMemberPage === 1}
                      className={currentMemberPage === 1 ? "pointer-events-none opacity-50" : undefined}
                      onClick={() => {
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
                        onClick={() => setMemberPage(page)}
                      >
                        {page}
                      </PaginationLink>
                    </PaginationItem>
                  ))}
                  <PaginationItem>
                    <PaginationNext
                      aria-disabled={currentMemberPage === totalMemberPages}
                      className={currentMemberPage === totalMemberPages ? "pointer-events-none opacity-50" : undefined}
                      onClick={() => {
                        if (currentMemberPage < totalMemberPages) {
                          setMemberPage(currentMemberPage + 1);
                        }
                      }}
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            </>
          )}
        </>
      )}
    </div>
  );
}
