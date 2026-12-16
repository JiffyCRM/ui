"use client";

import { useCallback, useRef, useSyncExternalStore } from "react";
import Link from "next/link";
import { Building2, Mail, ShieldCheck, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ThemeToggle } from "@/components/theme-toggle";
import { Logo } from "@/components/logo";
import { agent } from "@/lib/agent";
import type { AgentComponent } from "@ui-sdk/react/agent";

const features = [
  {
    icon: Building2,
    title: "Enterprise SSO",
    description:
      "Single sign-on with Microsoft Entra ID and Google Workspace. No stored passwords.",
  },
  {
    icon: ShieldCheck,
    title: "Secure by design",
    description:
      "JiffyCRM stores only an internal user ID and never keeps your provider credentials.",
  },
  {
    icon: Zap,
    title: "Fast setup",
    description:
      "Connect your identity provider and start managing customers in minutes.",
  },
  {
    icon: Mail,
    title: "Built for teams",
    description:
      "Role-based access, shared records, and audit trails for modern teams.",
  },
];

// The agent bridge reads the rendered page, so its snapshot can only be
// taken on the client. Sync it as an external store: subscribe to the
// agent's change stream and cache the last snapshot so getSnapshot is
// stable between changes (useSyncExternalStore requires that).
function useAgentSnapshot(): AgentComponent[] | null {
  const cache = useRef<AgentComponent[] | null>(null);

  const subscribe = useCallback((onStoreChange: () => void) => {
    return agent.subscribe(() => {
      cache.current = null;
      onStoreChange();
    });
  }, []);

  const getSnapshot = useCallback(() => {
    cache.current ??= agent.snapshot();
    return cache.current;
  }, []);

  return useSyncExternalStore(subscribe, getSnapshot, () => null);
}

export function HomeClient() {
  // Read the agent content from the page using the Vercel UI SDK.
  const snapshot = useAgentSnapshot();

  return (
    <div className="min-h-screen bg-background">
      {/* Rectangular header: title, login button, dark/light mode toggle */}
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-sm supports-[backdrop-filter]:bg-background/60">
        <div className="flex max-w-7xl items-center justify-between gap-3 px-4 py-3.5 mx-auto lg:px-8">
          <div className="flex items-center gap-2">
            <Logo />
            <span className="font-semibold tracking-tight text-foreground">
              JiffyCRM
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Link href="/login">
              <Button>Log in</Button>
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Portfolio: nice section to attract customers */}
      <section className="max-w-7xl px-4 py-16 mx-auto lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h2 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Customer relationships that last
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Secure access for your organization with enterprise single sign-on,
            role-based access, and shared customer records.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((feature) => (
            <Card
              key={feature.title}
              className="hover:border-accent/50 transition-border"
            >
              <CardHeader className="flex flex-row items-center space-y-0 pb-2">
                <feature.icon className="mr-2 size-5 text-primary" />
                <CardTitle className="text-base">{feature.title}</CardTitle>
              </CardHeader>
              <CardContent className="pb-2">
                <CardDescription className="text-sm leading-relaxed">
                  {feature.description}
                </CardDescription>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Agent page snapshot (Vercel UI SDK) */}
      <section className="border-t border-border/40 bg-muted/30">
        <div className="max-w-7xl px-4 py-8 mx-auto lg:px-8">
          <details className="group">
            <summary
              className="cursor-pointer font-medium text-sm text-muted-foreground hover:text-foreground"
            >
              Agent page snapshot (Vercel UI SDK)
            </summary>
            <div className="mt-3 max-h-64 overflow-auto rounded-lg border border-border p-3 text-xs bg-background text-muted-foreground">
              <pre className="text-sm font-mono">
                {JSON.stringify(snapshot, null, 2)}
              </pre>
            </div>
          </details>
        </div>
      </section>
    </div>
  );
}
