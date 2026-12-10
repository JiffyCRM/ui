"use client";

import Link from "next/link";
import { useState } from "react";
import { Plus, Bell, Users, Mail, ChevronDown, CheckCircle, AlertCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  ToastProvider,
  Toaster,
  useToastManager,
} from "@/components/ui/toast";

interface Organization {
  organization_id: string;
  name: string;
  slug: string;
  status: string;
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

export function OrganizationsContent() {
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"my-orgs" | "invitations" | "notifications">("my-orgs");
  const [createOrgOpen, setCreateOrgOpen] = useState(false);
  const [joinOrgOpen, setJoinOrgOpen] = useState(false);
  const [newOrgName, setNewOrgName] = useState("");
  const [newOrgSlug, setNewOrgSlug] = useState("");
  const [inviteToken, setInviteToken] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const { add } = useToastManager();

  const fetchOrganizations = async () => {
    try {
      setLoading(true);
      const response = await fetch("/api/organizations");
      if (!response.ok) {
        throw new Error("Failed to fetch organizations");
      }
      const data = await response.json();
      setOrganizations(data.organizations || []);
    } catch (err) {
      add({
        title: "Error",
        description: "Failed to load organizations",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetch("/api/organizations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newOrgName, slug: newOrgSlug || undefined }),
      });
      if (!response.ok) {
        throw new Error("Failed to create organization");
      }
      const data = await response.json();
      setOrganizations((prev) => [...prev, data]);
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

  const handleJoinOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetch("/api/organizations/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: inviteToken, email: inviteEmail }),
      });
      if (!response.ok) {
        throw new Error("Failed to join organization");
      }
      await fetchOrganizations();
      setJoinOrgOpen(false);
      setInviteToken("");
      setInviteEmail("");
      add({
        title: "Success",
        description: "Joined organization successfully",
        type: "success",
      });
    } catch (err) {
      add({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed to join organization",
        type: "error",
      });
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="h-7 w-40 bg-muted animate-pulse rounded" />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardContent className="space-y-4">
              <div className="h-20 w-full bg-muted animate-pulse rounded" />
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <ToastProvider>
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Users className="size-6" />
            <h1 className="text-2xl font-semibold">Organizations</h1>
            <span className="text-sm text-muted-foreground">({organizations.length})</span>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" onClick={() => setJoinOrgOpen(true)}>
              <Mail className="size-4" />
              <span className="hidden sm:inline">Join</span>
            </Button>
            <Button onClick={() => setCreateOrgOpen(true)}>
              <Plus className="size-4" />
              <span className="hidden sm:inline">Create</span>
            </Button>
          </div>
        </div>

        <div className="flex gap-2 border-b">
          <button
            className={`px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === "my-orgs"
                ? "border-b-2 border-primary text-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
            onClick={() => setActiveTab("my-orgs")}
          >
            My Organizations
          </button>
          <button
            className={`px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === "invitations"
                ? "border-b-2 border-primary text-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
            onClick={() => setActiveTab("invitations")}
          >
            Invitations
          </button>
          <button
            className={`px-4 py-2 text-sm font-medium transition-colors relative ${
              activeTab === "notifications"
                ? "border-b-2 border-primary text-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
            onClick={() => setActiveTab("notifications")}
          >
            <Bell className="size-4 inline mr-1" />
            Notifications
          </button>
        </div>

        {activeTab === "my-orgs" && (
          <div className="space-y-4">
            {organizations.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <Users className="size-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="text-lg font-medium mb-2">No organizations yet</h3>
                  <p className="text-muted-foreground mb-4">
                    Create your first organization or join an existing one using an invitation.
                  </p>
                  <div className="flex gap-2 justify-center">
                    <Button onClick={() => setCreateOrgOpen(true)}>
                      <Plus className="size-4 mr-2" />
                      Create Organization
                    </Button>
                    <Button variant="outline" onClick={() => setJoinOrgOpen(true)}>
                      <Mail className="size-4 mr-2" />
                      Join Organization
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {organizations.map((org) => (
                  <Card key={org.organization_id}>
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div>
                          <CardTitle className="text-lg">{org.name}</CardTitle>
                          <CardDescription>
                            {org.slug ? `@${org.slug}` : "No slug"} • {org.status}
                          </CardDescription>
                        </div>
                        <DropdownMenu>
                          <DropdownMenuTrigger>
                            <Button variant="ghost" size="icon">
                              <ChevronDown className="size-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem>View details</DropdownMenuItem>
                            <DropdownMenuItem>Members</DropdownMenuItem>
                            <DropdownMenuItem>Settings</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm text-muted-foreground">
                        Created: {new Date(org.created_at).toLocaleDateString()}
                      </p>
                    </CardContent>
                    <CardFooter className="flex justify-end gap-2">
                      <Link href={`/organizations/${org.organization_id}`}>
                        <Button variant="outline" size="sm">Open</Button>
                      </Link>
                      <Button variant="default" size="sm">Manage</Button>
                    </CardFooter>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "invitations" && (
          <Card>
            <CardHeader>
              <CardTitle>Join an Organization</CardTitle>
              <CardDescription>
                Use an invitation token to join an existing organization.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleJoinOrg} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="token">Invitation Token</Label>
                  <Input
                    id="token"
                    placeholder="Enter invitation token"
                    value={inviteToken}
                    onChange={(e) => setInviteToken(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Your Email</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="Enter your email"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    required
                  />
                </div>
                <Button type="submit" className="w-full">
                  <Mail className="size-4 mr-2" />
                  Join Organization
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {activeTab === "notifications" && (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Notifications</CardTitle>
                  <CardDescription>
                    Placeholder for future notification center.
                  </CardDescription>
                </div>
                <Bell className="size-8 text-muted-foreground" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-center py-12">
                <Bell className="size-16 mx-auto text-muted-foreground/50 mb-4" />
                <h3 className="text-lg font-medium mb-2">Notifications Center</h3>
                <p className="text-muted-foreground mb-6">
                  This is a placeholder for the notifications feature. In the future, this will show:
                </p>
                <ul className="text-left max-w-md mx-auto space-y-2 text-sm text-muted-foreground">
                  <li className="flex items-center gap-2">
                    <CheckCircle className="size-4 text-green-500" /> Organization invitations
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="size-4 text-green-500" /> Role changes
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="size-4 text-green-500" /> New mentions
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="size-4 text-green-500" /> Task assignments
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="size-4 text-green-500" /> System announcements
                  </li>
                </ul>
                <div className="mt-6 p-4 bg-muted/50 rounded-lg">
                  <AlertCircle className="size-5 text-orange-500 mb-2" />
                  <p className="text-sm text-muted-foreground">
                    Notifications require a dedicated notification service and real-time infrastructure
                    (WebSockets, SSE, or push notifications) which will be implemented in a future release.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        <Dialog open={createOrgOpen} onOpenChange={setCreateOrgOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Create Organization</DialogTitle>
              <DialogDescription>
                Create a new organization. You will become the owner.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreateOrg} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  placeholder="My Company"
                  value={newOrgName}
                  onChange={(e) => setNewOrgName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="slug">Slug (optional)</Label>
                <Input
                  id="slug"
                  placeholder="my-company"
                  value={newOrgSlug}
                  onChange={(e) => setNewOrgSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                />
                <p className="text-xs text-muted-foreground">
                  Used for URLs. Auto-generated from name if not provided.
                </p>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setCreateOrgOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit">
                  <Plus className="size-4 mr-2" />
                  Create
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