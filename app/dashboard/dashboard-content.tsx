import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Building2, LogOut, ShieldCheck, Users, Plus, User } from "lucide-react";

import { signOutAction } from "@/app/actions/auth";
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
import { Mail } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";

export async function DashboardContent() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  await connection();

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-lg font-semibold">
          <Building2 className="size-6" />
          JiffyCRM
        </div>
        <Badge variant="secondary">
          <ShieldCheck className="size-3" />
          Signed in
        </Badge>
      </header>

      <div className="flex flex-wrap gap-3">
        <Link href="/organizations" className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-primary hover:text-primary/80">
          <Users className="size-4" />
          Organizations
        </Link>
        <Link href="/organizations" className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-border hover:bg-accent transition-colors">
          <Plus className="size-4" />
          Create Organization
        </Link>
        <Link href="/user" className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-border hover:bg-accent transition-colors">
          <User className="size-4" />
          Profile
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Your account</CardTitle>
          <CardDescription>
            JiffyCRM resolved your session to an internal user ID. Your email and
            provider details stay inside identity-link.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1 rounded-lg border bg-muted/40 p-4">
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Internal user ID
            </p>
            <code className="block font-mono text-sm break-all">{user.id}</code>
          </div>
          <p className="text-sm text-muted-foreground">
            Other services should use this ID when calling JiffyCRM APIs.
          </p>
        </CardContent>
        <CardFooter>
          <form action={signOutAction}>
            <Button type="submit" variant="outline">
              <LogOut className="size-4" />
              Sign out
            </Button>
          </form>
        </CardFooter>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail className="size-5" />
            Connect Gmail
          </CardTitle>
          <CardDescription>
            Authorize JiffyCRM to access your Gmail mailbox for CRM
            integration.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Connect your Gmail mailbox to JiffyCRM. You will be redirected to
            Google to complete the authorization.
          </p>
        </CardContent>
        <CardFooter>
          <a href="/gmail/connect" className="inline-flex w-full items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors hover:bg-muted hover:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 px-4 py-2">
            Connect Gmail
          </a>
        </CardFooter>
      </Card>
    </div>
  );
}
