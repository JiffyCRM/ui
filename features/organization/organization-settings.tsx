"use client";

import { Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";

interface OrganizationSettingsProps {
  organization: { name: string | null; slug: string | null; status: string } | null;
}

export function OrganizationSettings({ organization }: OrganizationSettingsProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Organization Settings</CardTitle>
        <CardDescription>Manage organization name, slug, and status</CardDescription>
      </CardHeader>
      <CardContent>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="org-name">Name</FieldLabel>
            <Input id="org-name" defaultValue={organization?.name ?? ""} disabled />
            <FieldDescription>Editing coming soon</FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor="org-slug">Slug</FieldLabel>
            <Input id="org-slug" defaultValue={organization?.slug ?? ""} disabled />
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
              <p className="text-sm text-muted-foreground">
                Permanently delete this organization and all its data.
              </p>
            </div>
            <Button variant="destructive" disabled>
              <Trash2 className="size-4" />
              Delete Organization
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
