"use client";

import { useState, useEffect } from "react";
import { User, Mail, Shield, Bell, LogOut, Settings, Key, ChevronLeft, Check, X } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ToastProvider, Toaster, useToastManager } from "@/components/ui/toast";
import { Skeleton } from "@/components/ui/skeleton";

interface UserProfile {
  id: string;
  email?: string;
  name?: string;
  image?: string;
  created_at?: string;
  updated_at?: string;
}

export function UserProfileClient() {
  const router = useRouter();
  const { add } = useToastManager();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"profile" | "security" | "notifications" | "sessions">("profile");

  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [isEditing, setIsEditing] = useState(false);

  const fetchProfile = async () => {
    try {
      const response = await fetch("/api/auth/session");
      if (response.ok) {
        const data = await response.json();
        setProfile({ id: data.user?.id, ...data.user });
      }
    } catch (err) {
      console.error("Failed to fetch profile", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  const handleSaveProfile = async () => {
    try {
      add({ title: "Saved", description: "Profile updated (demo)", type: "success" });
      setIsEditing(false);
    } catch (err) {
      add({ title: "Error", description: "Failed to save", type: "error" });
    }
  };

  if (loading) {
    return (
      <ToastProvider>
        <div className="space-y-6">
          <Skeleton className="h-7 w-40" />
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
          <div>
            <h1 className="text-2xl font-semibold">Profile</h1>
            <p className="text-sm text-muted-foreground">Manage your account settings</p>
          </div>
        </div>

        <Tabs defaultValue={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="profile"><User className="size-4 mr-2" /> Profile</TabsTrigger>
            <TabsTrigger value="security"><Shield className="size-4 mr-2" /> Security</TabsTrigger>
            <TabsTrigger value="notifications"><Bell className="size-4 mr-2" /> Notifications</TabsTrigger>
            <TabsTrigger value="sessions"><Key className="size-4 mr-2" /> Sessions</TabsTrigger>
          </TabsList>

          <TabsContent value="profile">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-4">
                  <Avatar className="h-20 w-20">
                    <AvatarFallback className="text-2xl">
                      {profile?.name?.charAt(0).toUpperCase() || profile?.id?.charAt(0).toUpperCase() || "U"}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <h2 className="text-2xl font-semibold">{profile?.name || "User"}</h2>
                    <p className="text-muted-foreground">{profile?.email || "No email"}</p>
                    <Badge variant="secondary" className="mt-2">{profile?.id?.slice(0, 8)}...</Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <Separator />
                {isEditing ? (
                  <form onSubmit={(e) => { e.preventDefault(); handleSaveProfile(); }} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="name">Display Name</Label>
                      <Input
                        id="name"
                        value={editName || profile?.name || ""}
                        onChange={(e) => setEditName(e.target.value)}
                        placeholder="Enter your name"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <Input
                        id="email"
                        type="email"
                        value={editEmail || profile?.email || ""}
                        onChange={(e) => setEditEmail(e.target.value)}
                        placeholder="Enter your email"
                        disabled
                      />
                      <p className="text-xs text-muted-foreground">Email cannot be changed</p>
                    </div>
                    <div className="flex gap-2">
                      <Button type="submit">
                        <Check className="size-4 mr-2" />
                        Save
                      </Button>
                      <Button type="button" variant="outline" onClick={() => setIsEditing(false)}>
                        <X className="size-4 mr-2" />
                        Cancel
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="space-y-4">
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-2">
                        <Label>Display Name</Label>
                        <p className="text-lg">{profile?.name || "Not set"}</p>
                      </div>
                      <div className="space-y-2">
                        <Label>Email</Label>
                        <p className="text-lg">{profile?.email || "Not set"}</p>
                      </div>
                    </div>
                    <Button onClick={() => { setEditName(profile?.name || ""); setEditEmail(profile?.email || ""); setIsEditing(true); }}>
                      <Settings className="size-4 mr-2" />
                      Edit Profile
                    </Button>
                  </div>
                )}
              </CardContent>
              <CardFooter>
                <form action={"/api/auth/signout"} method="POST">
                  <Button type="submit" variant="destructive">
                    <LogOut className="size-4 mr-2" />
                    Sign Out
                  </Button>
                </form>
              </CardFooter>
            </Card>
          </TabsContent>

          <TabsContent value="security">
            <Card>
              <CardHeader>
                <CardTitle>Security</CardTitle>
                <CardDescription>Manage your authentication settings</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <h3 className="text-lg font-medium mb-4">Sign-in Methods</h3>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex items-center gap-3">
                        <Shield className="size-5" />
                        <div>
                          <p className="font-medium">Enterprise SSO (Google/Microsoft)</p>
                          <p className="text-sm text-muted-foreground">Managed by your organization</p>
                        </div>
                      </div>
                      <Badge variant="default">Active</Badge>
                    </div>
                  </div>
                </div>
                <Separator />
                <div>
                  <h3 className="text-lg font-medium mb-4">Password</h3>
                  <p className="text-muted-foreground mb-4">Your account uses enterprise single sign-on. Password authentication is not available.</p>
                  <Button variant="outline" disabled>Change Password</Button>
                </div>
                <Separator />
                <div>
                  <h3 className="text-lg font-medium mb-4">Two-Factor Authentication</h3>
                  <p className="text-muted-foreground mb-4">2FA is managed by your identity provider.</p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="notifications">
            <Card>
              <CardHeader>
                <CardTitle>Notifications</CardTitle>
                <CardDescription>Manage how you receive notifications</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <h3 className="text-lg font-medium mb-4">Email Notifications</h3>
                  <div className="space-y-3">
                    <label className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">Organization invitations</p>
                        <p className="text-sm text-muted-foreground">Receive emails when invited to organizations</p>
                      </div>
                      <input type="checkbox" defaultChecked />
                    </label>
                    <label className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">Role changes</p>
                        <p className="text-sm text-muted-foreground">Notified when your roles are updated</p>
                      </div>
                      <input type="checkbox" defaultChecked />
                    </label>
                    <label className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">Mentions</p>
                        <p className="text-sm text-muted-foreground">Notified when mentioned in comments</p>
                      </div>
                      <input type="checkbox" defaultChecked />
                    </label>
                    <label className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">System announcements</p>
                        <p className="text-sm text-muted-foreground">Important updates from JiffyCRM</p>
                      </div>
                      <input type="checkbox" defaultChecked />
                    </label>
                  </div>
                </div>
                <Separator />
                <div>
                  <h3 className="text-lg font-medium mb-4">In-App Notifications</h3>
                  <p className="text-muted-foreground mb-4">Real-time notifications in the app (coming soon)</p>
                  <div className="space-y-3">
                    <label className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">Enable in-app notifications</p>
                        <p className="text-sm text-muted-foreground">Show notification badge and center</p>
                      </div>
                      <input type="checkbox" disabled />
                    </label>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="sessions">
            <Card>
              <CardHeader>
                <CardTitle>Active Sessions</CardTitle>
                <CardDescription>Manage your active sign-in sessions</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-4 border rounded-lg bg-green-50">
                    <div className="flex items-center gap-4">
                      <div className="p-2 bg-green-100 rounded-lg">
                        <Shield className="size-5 text-green-600" />
                      </div>
                      <div>
                        <p className="font-medium">Current Session</p>
                        <p className="text-sm text-muted-foreground">This device • Active now</p>
                      </div>
                    </div>
                    <Badge variant="default">Current</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Other sessions will appear here when you sign in from other devices.
                    <Button variant="link" className="ml-2">Revoke all other sessions</Button>
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
        <Toaster />
      </div>
    </ToastProvider>
  );
}