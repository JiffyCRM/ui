import { Suspense } from "react";
import { Building2, Globe, Lock, ShieldCheck } from "lucide-react";

import { signInWithGoogle, signInWithMicrosoft } from "@/app/actions/auth";
import { LoginError } from "@/app/login/auth-error";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ThemeToggle } from "@/components/theme-toggle";

export const metadata = {
  title: "Sign in | JiffyCRM",
};

const providers = [
  {
    name: "Microsoft Entra ID",
    description: "Work or school account",
    icon: Building2,
    action: signInWithMicrosoft,
  },
  {
    name: "Google",
    description: "Google Workspace or Google account",
    icon: Globe,
    action: signInWithGoogle,
  },
];

export default function LoginPage() {
  return (
    <main className="min-h-screen bg-background">
      <div className="grid min-h-screen lg:grid-cols-2">
        <section className="hidden flex-col justify-between bg-muted p-10 lg:flex">
          <div className="flex items-center gap-2 text-lg font-semibold">
            <Building2 className="size-6" />
            JiffyCRM
          </div>
          <div className="max-w-md space-y-6">
            <Badge variant="secondary">Enterprise identity</Badge>
            <h1 className="text-4xl font-semibold tracking-tight">
              Single sign-on for your organization
            </h1>
            <p className="text-muted-foreground">
              Sign in with your organization&apos;s identity provider. JiffyCRM
              stores only an internal user ID and never keeps your email or
              provider credentials in your session.
            </p>
            <ul className="space-y-3 text-sm text-muted-foreground">
              <li className="flex items-center gap-2">
                <ShieldCheck className="size-4" />
                Microsoft Entra ID for work accounts
              </li>
              <li className="flex items-center gap-2">
                <ShieldCheck className="size-4" />
                Google Workspace and Google accounts
              </li>
              <li className="flex items-center gap-2">
                <ShieldCheck className="size-4" />
                Provider-verified identity with no stored password
              </li>
            </ul>
          </div>
          <p className="text-sm text-muted-foreground">
            Secure access for modern teams.
          </p>
        </section>

        <section className="flex items-center justify-center px-4 py-12">
          <Card className="w-full max-w-md">
            <CardHeader className="flex flex-row items-start justify-between">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2 lg:hidden">
                  <Building2 className="size-6" />
                  <span className="font-semibold">JiffyCRM</span>
                </div>
                <CardTitle>Sign in to JiffyCRM</CardTitle>
                <CardDescription>
                  Choose your organization&apos;s identity provider.
                </CardDescription>
              </div>
              <ThemeToggle />
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <Suspense fallback={null}>
                <LoginError />
              </Suspense>

              {providers.map((provider) => {
                const Icon = provider.icon;
                return (
                  <form key={provider.name} action={provider.action}>
                    <Button
                      type="submit"
                      variant="outline"
                      className="h-auto w-full items-start justify-start gap-3 py-3"
                    >
                      <Icon className="mt-0.5 size-4" />
                      <span className="flex flex-col items-start gap-0.5">
                        <span className="font-medium">
                          Continue with {provider.name}
                        </span>
                        <span className="text-xs font-normal text-muted-foreground">
                          {provider.description}
                        </span>
                      </span>
                    </Button>
                  </form>
                );
              })}
            </CardContent>
            <CardFooter className="flex flex-col gap-3 text-xs text-muted-foreground">
              <div className="flex w-full items-center justify-between">
                <span>Need help?</span>
                <span>Privacy · Terms</span>
              </div>
              <div className="flex w-full items-center gap-2">
                <Lock className="size-3" />
                <span>Enterprise-grade security</span>
              </div>
            </CardFooter>
          </Card>
        </section>
      </div>
    </main>
  );
}
