"use client";

import { useState, useEffect } from "react";
import { Plus, Users, Mail, Settings, Shield, ChevronLeft, Trash2, Edit, X, Check, AlertCircle } from "lucide-react";
import { useRouter, useParams } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToastProvider, Toaster, useToastManager } from "@/components/ui/toast";
import { Skeleton } from "@/components/ui/skeleton";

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

export function OrganizationDetailClient({ organizationId }: { organizationId: string }) {
  const router = useRouter();
  const params = useParams();
  const { add } = useToastManager();

  const [organization, setOrganization] = useState<Organization | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"overview" | "members" | "invitations" | "settings">("overview");

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRoleIds, setInviteRoleIds] = useState<string[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);

  useEffect(() => {
    fetchOrganization();
    fetchMembers();
    fetchInvitations();
    fetchRoles();
  }, [organizationId]);

  const fetchOrganization = async () => {
    try {
      const response = await fetch(`/api/organizations/${organizationId}`);
      if (response.ok) {
        const data = await response.json();
        setOrganization(data);
      }
    } catch (err) {
      console.error("Failed to fetch organization", err);
    }
  };

  const fetchMembers = async () => {
    try {
      const response = await fetch(`/api/organizations/${organizationId}/members`);
      if (response.ok) {
        const data = await response.json();
        setMembers(data.members || []);
      }
    } catch (err) {
      console.error("Failed to fetch members", err);
    }
  };

  const fetchInvitations = async () => {
    try {
      const response = await fetch(`/api/organizations/${organizationId}/invitations`);
      if (response.ok) {
        const data = await response.json();
        setInvitations(data.invitations || []);
      }
    } catch (err) {
      console.error("Failed to fetch invitations", err);
    }
  };

  const fetchRoles = async () => {
    try {
      const response = await fetch(`/api/organizations/${organizationId}/roles`);
      if (response.ok) {
        const data = await response.json();
        setRoles(data.roles || []);
      }
    } catch (err) {
      console.error("Failed to fetch roles", err);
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
    } catch (err) {
      add({ title: "Error", description: "Failed to create invitation", type: "error" });
    }
  };

  if (loading) {
    return (
      <ToastProvider>
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <Skeleton className="h-7 w-60" />
          </div>
          <Tabs defaultValue="overview" className="space-y-4">
            <TabsList>
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="members">Members</TabsTrigger>
              <TabsTrigger value="invitations">Invitations</TabsTrigger>
              <TabsTrigger value="settings">Settings</TabsTrigger>
            </TabsList>
            <TabsContent value="overview">
              <Card>
                <CardContent className="space-y-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    <Card><CardContent className="space-y-4"><Skeleton className="h-20 w-full" /></CardContent></Card>
                    <Card><CardContent className="space-y-4"><Skeleton className="h-20 w-full" /></CardContent></Card>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
            <TabsContent value="members">
              <Card>
                <CardHeader>
                  <Skeleton className="h-5 w-32" />
                </CardHeader>
                <CardContent className="space-y-4">
                  <Skeleton className="h-20 w-full" />
                </CardContent>
              </Card>
            </TabsContent>
            <TabsContent value="invitations">
              <Card>
                <CardHeader>
                  <Skeleton className="h-5 w-32" />
                </CardHeader>
                <CardContent className="space-y-4">
                  <Skeleton className="h-20 w-full" />
                </CardContent>
              </Card>
            </TabsContent>
            <TabsContent value="settings">
              <Card>
                <CardHeader>
                  <Skeleton className="h-5 w-32" />
                </CardHeader>
                <CardContent className="space-y-4">
                  <Skeleton className="h-20 w-full" />
                </CardContent>
              </Card>
            </TabsContent>
            </Tabs>
        </div>
      </ToastProvider>
    );
  }

  return (
    <ToastProvider>
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.push("/organizations")}>
            <ChevronLeft className="size-4" />
          </Button>
          <div className="flex-1">
            <h1 className="text-2xl font-semibold">{organization?.name}</h1>
            <p className="text-sm text-muted-foreground">
              {organization?.slug ? `@${organization.slug}` : "No slug"} • {organization?.status}
            </p>
          </div>
        </div>

        <Tabs defaultValue={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="members">Members <Badge variant="secondary">{members.length}</Badge></TabsTrigger>
            <TabsTrigger value="invitations">Invitations <Badge variant="secondary">{invitations.length}</Badge></TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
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
          </TabsContent>

          <TabsContent value="members">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Members</h2>
              <Button disabled>Invite Member</Button>
            </div>
            <Card>
              <CardContent>
                {members.length === 0 ? (
                  <div className="py-12 text-center">
                    <Users className="size-12 mx-auto text-muted-foreground mb-4" />
                    <h3 className="text-lg font-medium mb-2">No members yet</h3>
                    <p className="text-muted-foreground">Invite people to join this organization.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b">
                          <th className="text-left p-4">Member</th>
                          <th className="text-left p-4">Roles</th>
                          <th className="text-left p-4">Status</th>
                          <th className="text-left p-4">Joined</th>
                          <th className="text-right p-4">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {members.map((member) => (
                          <tr key={member.internal_id} className="border-b">
                            <td className="p-4">
                              <div className="flex items-center gap-3">
                                <Avatar className="h-8 w-8">
                                  <AvatarFallback>{member.internal_id.slice(0, 2).toUpperCase()}</AvatarFallback>
                                </Avatar>
                                <div>
                                  <p className="font-medium">{member.internal_id.slice(0, 8)}...</p>
                                  <p className="text-sm text-muted-foreground">{member.internal_id}</p>
                                </div>
                              </div>
                            </td>
                            <td className="p-4">
                              <div className="flex flex-wrap gap-1">
                                {member.roles.map((role) => (
                                  <Badge key={role.role_id} variant="secondary">{role.name}</Badge>
                                ))}
                              </div>
                            </td>
                            <td className="p-4">
                              <Badge variant={member.status === "active" ? "default" : "secondary"}>
                                {member.status}
                              </Badge>
                            </td>
                            <td className="p-4 text-sm text-muted-foreground">
                              {member.joined_at ? new Date(member.joined_at).toLocaleDateString() : "Unknown"}
                            </td>
                            <td className="p-4 text-right">
                              <DropdownMenu>
                                <DropdownMenuTrigger>
                                  <Button variant="ghost" size="icon">
                                    <AlertCircle className="size-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem>Edit Roles</DropdownMenuItem>
                                  <DropdownMenuItem className="text-destructive" onClick={() => {}}>Remove</DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="invitations">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Invitations</h2>
              <Button onClick={() => setInviteOpen(true)}>
                <Plus className="size-4 mr-2" />
                Invite Member
              </Button>
            </div>
            <Card>
              <CardContent>
                {invitations.length === 0 ? (
                  <div className="py-12 text-center">
                    <Mail className="size-12 mx-auto text-muted-foreground mb-4" />
                    <h3 className="text-lg font-medium mb-2">No invitations</h3>
                    <p className="text-muted-foreground">Invite people to join this organization.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b">
                          <th className="text-left p-4">Email</th>
                          <th className="text-left p-4">Roles</th>
                          <th className="text-left p-4">Status</th>
                          <th className="text-left p-4">Expires</th>
                          <th className="text-right p-4">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {invitations.map((inv) => (
                          <tr key={inv.invitation_id} className="border-b">
                            <td className="p-4 font-mono text-sm">{inv.invited_internal_id || "Pending email"}</td>
                            <td className="p-4">
                              <div className="flex flex-wrap gap-1">
                                {inv.roles.map((role) => (
                                  <Badge key={role.role_id} variant="secondary">{role.name}</Badge>
                                ))}
                              </div>
                            </td>
                            <td className="p-4">
                              <Badge variant={inv.status === "pending" ? "default" : inv.status === "accepted" ? "default" : "secondary"}>
                                {inv.status}
                              </Badge>
                            </td>
                            <td className="p-4 text-sm text-muted-foreground">
                              {inv.expires_at ? new Date(inv.expires_at).toLocaleDateString() : "Unknown"}
                            </td>
                            <td className="p-4 text-right">
                              <DropdownMenu>
                                <DropdownMenuTrigger>
                                  <Button variant="ghost" size="icon">
                                    <AlertCircle className="size-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem className="text-destructive" onClick={() => {}}>Revoke</DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="settings">
            <Card>
              <CardHeader>
                <CardTitle>Organization Settings</CardTitle>
                <CardDescription>Manage organization name, slug, and status</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="org-name">Name</Label>
                  <Input
                    id="org-name"
                    defaultValue={organization?.name}
                    disabled
                  />
                  <p className="text-xs text-muted-foreground">Editing coming soon</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="org-slug">Slug</Label>
                  <Input
                    id="org-slug"
                    defaultValue={organization?.slug}
                    disabled
                  />
                  <p className="text-xs text-muted-foreground">Editing coming soon</p>
                </div>
                <div className="space-y-2">
                  <Label>Status</Label>
                  <div className="flex gap-2">
                    <Badge variant={organization?.status === "active" ? "default" : "secondary"}>
                      {organization?.status}
                    </Badge>
                    <Button variant="outline" disabled>Change Status</Button>
                  </div>
                </div>
                <div className="pt-4 border-t">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-medium">Danger Zone</h4>
                      <p className="text-sm text-muted-foreground">Permanently delete this organization and all its data.</p>
                    </div>
                    <Button variant="destructive" disabled>
                      <Trash2 className="size-4 mr-2" />
                      Delete Organization
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Invite Member</DialogTitle>
              <DialogDescription>Send an invitation to join this organization</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleInvite} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="invite-email">Email</Label>
                <Input
                  id="invite-email"
                  type="email"
                  placeholder="member@example.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Roles</Label>
                <div className="flex flex-wrap gap-2">
                  {roles.map((role) => (
                    <label key={role.role_id} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={inviteRoleIds.includes(role.role_id)}
                        onChange={(e) => setInviteRoleIds(e.target.checked ? [...inviteRoleIds, role.role_id] : inviteRoleIds.filter(id => id !== role.role_id))}
                      />
                      <span>{role.name}</span>
                    </label>
                  ))}
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit">
                  <Plus className="size-4 mr-2" />
                  Send Invitation
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        <Toaster />
      </div>
    </ToastProvider>
  );
}