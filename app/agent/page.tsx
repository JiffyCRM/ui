import { Suspense } from "react";
import { AgentChatClient } from "./agent-chat-client";

export const metadata = {
  title: "AI Agent | JiffyCRM",
};

export const dynamic = "force-dynamic";

export default function AgentPage() {
  return (
    <div className="min-h-screen bg-background">
      <Suspense fallback={<div className="flex h-[calc(100vh-4rem)] items-center justify-center">Loading...</div>}>
        <AgentChatClient />
      </Suspense>
    </div>
  );
}