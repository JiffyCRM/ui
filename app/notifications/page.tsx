import { Bell } from "lucide-react";

import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

export const metadata = {
  title: "Notifications | JiffyCRM",
};

export default function NotificationsPage() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 p-4">
      <h1 className="text-2xl font-semibold">Notifications</h1>
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Bell />
          </EmptyMedia>
          <EmptyTitle>No notifications</EmptyTitle>
          <EmptyDescription>
            Coming soon. Organization invitations, role changes, mentions,
            task assignments, and announcements will appear here once a
            notification service exists.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    </div>
  );
}
