"use client";

import Link from "next/link";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Users,
  Bell,
  LayoutDashboard,
  Mail,
  Settings as SettingsIcon,
  LogOut,
  Bot,
  Send,
  ChevronRight,
  Database,
  FileText,
  KeyRound,
  ScrollText,
} from "lucide-react";
import { usePanelRef } from "react-resizable-panels";

import { signOutAction } from "@/app/actions/auth";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

const PUBLIC_PREFIXES = ["/login"];

function isPublicPath(pathname: string): boolean {
  return pathname === "/" || PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

type OrgSection =
  | "overview"
  | "members"
  | "roles"
  | "invitations"
  | "logs"
  | "entities"
  | "settings";

const ORG_SECTIONS: { value: OrgSection; label: string; icon: typeof LayoutDashboard }[] = [
  { value: "overview", label: "Overview", icon: LayoutDashboard },
  { value: "members", label: "Members", icon: Users },
  { value: "roles", label: "Roles", icon: KeyRound },
  { value: "invitations", label: "Invitations", icon: Mail },
  { value: "logs", label: "Logs", icon: ScrollText },
];

function OrgSectionGroup({ organizationId }: { organizationId: string }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const entityParam = searchParams.get("entity");
  const [entitiesOpen, setEntitiesOpen] = useState(false);
  const [entitiesState, setEntitiesState] = useState<{
    organizationId: string;
    items: { id: string; name: string; display_name: string }[];
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    let requestId = 0;
    const loadEntities = async () => {
      const currentRequest = ++requestId;
      try {
        const response = await fetch(`/api/organizations/${organizationId}/entities`);
        if (response.ok && !cancelled && currentRequest === requestId) {
          const data = await response.json();
          setEntitiesState({ organizationId, items: data.entities || [] });
        }
      } catch {
        // Tree stays empty; the entities panel surfaces load errors.
      }
    };
    void loadEntities();
    const onEntitiesChanged = (event: Event) => {
      const changedOrganizationId = (
        event as CustomEvent<{ organizationId?: string }>
      ).detail?.organizationId;
      if (!changedOrganizationId || changedOrganizationId === organizationId) {
        void loadEntities();
      }
    };
    window.addEventListener("jiffycrm:entities-changed", onEntitiesChanged);
    return () => {
      cancelled = true;
      window.removeEventListener("jiffycrm:entities-changed", onEntitiesChanged);
    };
  }, [organizationId]);

  const shellEntities =
    entitiesState?.organizationId === organizationId ? entitiesState.items : [];
  const entitiesLoading = entitiesState?.organizationId !== organizationId;
  const orgBase = `/organizations/${organizationId}`;
  const active: OrgSection | null =
    pathname === orgBase
      ? "overview"
      : pathname.startsWith(`${orgBase}/members`)
        ? "members"
        : pathname.startsWith(`${orgBase}/roles`)
          ? "roles"
          : pathname.startsWith(`${orgBase}/invitations`)
            ? "invitations"
            : pathname.startsWith(`${orgBase}/logs`)
              ? "logs"
              : pathname.startsWith(`${orgBase}/entities`)
                ? "entities"
                : pathname.startsWith(`${orgBase}/settings`)
                  ? "settings"
                  : null;

  return (
    <SidebarGroup>
      <SidebarGroupLabel>Organization</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {ORG_SECTIONS.map((item) => (
            <SidebarMenuItem key={item.value}>
              <SidebarMenuButton
                isActive={active === item.value}
                tooltip={item.label}
                render={
                  <Link
                    href={item.value === "overview" ? orgBase : `${orgBase}/${item.value}`}
                  />
                }
              >
                <item.icon />
                <span>{item.label}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
          <Collapsible
            open={entitiesOpen}
            onOpenChange={setEntitiesOpen}
            className="group/collapsible"
          >
            <SidebarMenuItem>
              <div className="flex items-center gap-1">
                <SidebarMenuButton
                  className="flex-1"
                  isActive={active === "entities"}
                  tooltip="Entities"
                  onClick={() => setEntitiesOpen(true)}
                  render={<Link href={`${orgBase}/entities`} />}
                >
                  <Database />
                  <span>Entities</span>
                </SidebarMenuButton>
                <CollapsibleTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Toggle entities list"
                      className="shrink-0"
                    />
                  }
                >
                  <ChevronRight className="size-4 transition-transform group-data-[state=open]/collapsible:rotate-90" />
                </CollapsibleTrigger>
              </div>
              <CollapsibleContent>
                <SidebarMenuSub>
                  {entitiesLoading ? (
                    <>
                      <SidebarMenuSubItem>
                        <Skeleton className="h-6 w-24" />
                      </SidebarMenuSubItem>
                      <SidebarMenuSubItem>
                        <Skeleton className="h-6 w-20" />
                      </SidebarMenuSubItem>
                      <SidebarMenuSubItem>
                        <Skeleton className="h-6 w-28" />
                      </SidebarMenuSubItem>
                    </>
                  ) : shellEntities.length === 0 ? (
                    <SidebarMenuSubItem>
                      <span className="px-2 text-xs text-muted-foreground">No entities</span>
                    </SidebarMenuSubItem>
                  ) : (
                    shellEntities.map((entity) => (
                      <SidebarMenuSubItem key={entity.id}>
                        <SidebarMenuSubButton
                          href={`${orgBase}/entities?entity=${entity.name}`}
                          isActive={active === "entities" && entityParam === entity.name}
                        >
                          <FileText />
                          <span>{entity.display_name}</span>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                    ))
                  )}
                </SidebarMenuSub>
              </CollapsibleContent>
            </SidebarMenuItem>
          </Collapsible>
          <SidebarMenuItem>
            <SidebarMenuButton
              isActive={active === "settings"}
              tooltip="Settings"
              render={<Link href={`${orgBase}/settings`} />}
            >
              <SettingsIcon />
              <span>Settings</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

/**
 * Persistent authenticated app shell: renders the left sidebar (main nav,
 * contextual organization sections, and the user name + personal Settings
 * segment pinned at the bottom) around every non-public page. Public
 * areas (home, login) render bare.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [userName, setUserName] = useState<string | null>(null);
  // Organization section-group persistence: pinned when an org is opened
  // (route) or created (event below); clicking the main tabs does NOT
  // clear it. In-memory only, so a fresh page load defaults back to no
  // open organization.
  const [pinnedOrganizationId, setPinnedOrganizationId] = useState<string | null>(null);
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const aiPanelRef = usePanelRef();
  const pathOrganizationId = pathname?.match(/^\/organizations\/([^/]+)$/)?.[1] ?? null;
  const [lastPathname, setLastPathname] = useState(pathname);
  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    if (pathOrganizationId) {
      setPinnedOrganizationId(pathOrganizationId);
    }
  }

  const toggleAiPanel = () => {
    if (aiPanelOpen) {
      aiPanelRef.current?.collapse();
    } else {
      aiPanelRef.current?.expand();
    }
  };

  useEffect(() => {
    const onOrgCreated = (event: Event) => {
      const organizationId = (event as CustomEvent<{ organizationId?: string }>).detail
        ?.organizationId;
      if (organizationId) {
        setPinnedOrganizationId(organizationId);
      }
    };
    window.addEventListener("jiffycrm:org-created", onOrgCreated);
    return () => window.removeEventListener("jiffycrm:org-created", onOrgCreated);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch("/api/user/profile");
        if (response.ok && !cancelled) {
          const data = await response.json();
          setUserName(data.profile?.name || null);
        }
      } catch {
        // Name is decorative here; pages surface real load errors.
      }
    })();
    const onProfileUpdated = (event: Event) => {
      const name = (event as CustomEvent<{ name?: string }>).detail?.name;
      if (name) {
        setUserName(name);
      }
    };
    window.addEventListener("jiffycrm:profile-updated", onProfileUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener("jiffycrm:profile-updated", onProfileUpdated);
    };
  }, []);

  if (pathname && isPublicPath(pathname)) {
    return <>{children}</>;
  }

  const organizationId = pathOrganizationId ?? pinnedOrganizationId;

  return (
    // Organization pages get a fixed-height frame: the sidebars and the
    // agent panel stay pinned to the viewport while only the center
    // panel scrolls. Without a definite height the panel group grows
    // with its content and the whole document scrolls instead.
    <SidebarProvider className={organizationId ? "h-svh overflow-hidden" : undefined}>
      <Sidebar>
        <SidebarHeader>
          <div className="flex items-center gap-2 px-2 py-1 text-lg font-semibold">
            <Logo />
            JiffyCRM
          </div>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Menu</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={pathname === "/organizations"}
                    tooltip="Organizations"
                    render={<Link href="/organizations" />}
                  >
                    <Users />
                    <span>Organizations</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    isActive={pathname === "/notifications"}
                    tooltip="Notifications"
                    render={<Link href="/notifications" />}
                  >
                    <Bell />
                    <span>Notifications</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          {organizationId && (
            <Suspense fallback={null}>
              <OrgSectionGroup organizationId={organizationId} />
            </Suspense>
          )}
        </SidebarContent>
        <SidebarFooter className="border-t border-border/60 bg-muted/50 p-2">
          <div className="flex items-center gap-1">
            <span
              className="min-w-0 flex-1 truncate px-1 text-sm font-medium"
              title={userName ?? undefined}
            >
              {userName ?? "Your account"}
            </span>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Settings"
              aria-current={pathname?.startsWith("/settings") ? "page" : undefined}
              className={
                pathname?.startsWith("/settings")
                  ? "bg-accent text-accent-foreground"
                  : undefined
              }
              nativeButton={false}
              render={<Link href="/settings" />}
            >
              <SettingsIcon className="size-4" />
            </Button>
            <ThemeToggle />
            <form action={signOutAction}>
              <Button type="submit" variant="ghost" size="icon" aria-label="Sign out">
                <LogOut className="size-4" />
              </Button>
            </form>
          </div>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>

      <SidebarInset className={organizationId ? "min-h-0" : undefined}>
        <header className="flex h-12 shrink-0 items-center gap-2 border-b px-4">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-2 h-4" />
          <div className="ml-auto">
            {organizationId && (
              <Button
                variant="ghost"
                size="icon"
                aria-label="Toggle AI agent panel"
                aria-pressed={aiPanelOpen}
                className={aiPanelOpen ? "bg-accent" : undefined}
                onClick={toggleAiPanel}
              >
                <Bot className="size-5" />
              </Button>
            )}
          </div>
        </header>
        {organizationId ? (
          <ResizablePanelGroup orientation="horizontal" className="min-h-0 flex-1">
            <ResizablePanel defaultSize="100%" minSize="40%" className="min-h-0">
              <div className="h-full min-h-0 overflow-y-auto">{children}</div>
            </ResizablePanel>
            <ResizableHandle withHandle />
            <ResizablePanel
              className="min-h-0"
              panelRef={aiPanelRef}
              defaultSize={0}
              minSize="15%"
              maxSize="45%"
              collapsible
              collapsedSize={0}
              onResize={(size) => setAiPanelOpen(size.asPercentage > 0)}
            >
              <div className="flex h-full min-h-0 flex-col border-l bg-background">
                <div className="flex items-center gap-2 border-b px-4 py-3">
                  <Bot className="size-5" />
                  <span className="font-semibold">AI Agent</span>
                  <Badge variant="secondary">Coming soon</Badge>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto p-4">
                  <Empty>
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <Bot />
                      </EmptyMedia>
                      <EmptyTitle>AI agent chat coming soon</EmptyTitle>
                      <EmptyDescription>
                        This space is reserved for the organization AI agent.
                        It will be able to help with this organization&apos;s
                        data once the agent service is connected.
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                </div>
                <div className="border-t p-3">
                  <div className="flex gap-2">
                    <Input disabled placeholder="Ask the AI agent…" aria-label="Ask the AI agent (coming soon)" />
                    <Button disabled size="icon" aria-label="Send message (coming soon)">
                      <Send className="size-4" />
                    </Button>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">Chat is not available yet.</p>
                </div>
              </div>
            </ResizablePanel>
          </ResizablePanelGroup>
        ) : (
          children
        )}
      </SidebarInset>
    </SidebarProvider>
  );
}
