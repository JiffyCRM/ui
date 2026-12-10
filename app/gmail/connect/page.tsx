import Link from "next/link";

import { connectGmail } from "@/app/actions/gmail";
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

export const metadata = {
  title: "Connect Gmail | JiffyCRM",
};

export default async function ConnectGmailPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const resolvedParams = await searchParams;
  const error = typeof resolvedParams.error === "string" ? resolvedParams.error : null;
  const message = typeof resolvedParams.message === "string" ? resolvedParams.message : null;

  if (error) {
    return (
      <div className="mx-auto w-full max-w-3xl p-4">
        <div className="mx-auto w-full max-w-3xl">
          <Card className="border-destructive">
            <CardHeader>
              <CardTitle>Connection failed</CardTitle>
              <CardDescription>
                {message ? (
                  <p>{message}</p>
                ) : (
                  <p>Unable to start Gmail authorization. Please try again.</p>
                )}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Error code: {error}
              </p>
            </CardContent>
            <CardFooter>
              <Link href="/gmail/connect" className="inline-flex items-center rounded-md text-sm font-medium ring-offset-background transition-colors hover:bg-muted hover:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 px-4 py-2">
                Try again
              </Link>
              <Link href="/organizations" className="mt-2 inline-flex items-center rounded-md text-sm font-medium ring-offset-background transition-colors hover:bg-muted hover:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 px-4 py-2">
                Back to organizations
              </Link>
            </CardFooter>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl p-4">
      <div className="mx-auto w-full max-w-3xl">
        <Card>
          <CardHeader>
            <CardTitle>Connect Gmail Mailbox</CardTitle>
            <CardDescription>
              Authorize JiffyCRM to access your Gmail mailbox. You will be
              redirected to Google to complete the authorization.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form action={connectGmail} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="organization_id">Organization ID</Label>
                <Input
                  id="organization_id"
                  name="organization_id"
                  type="text"
                  placeholder="Enter your organization UUID"
                  required
                />
                <p className="text-xs text-muted-foreground">
                  The organization ID is a UUID. You can find it in your
                  organization settings.
                </p>
              </div>
              <Button type="submit" className="w-full">
                Connect Gmail
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
