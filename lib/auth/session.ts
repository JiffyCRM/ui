import "server-only";

import { auth } from "@/auth";

export type CurrentUser = {
  id: string;
};

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = await auth();
  const id = session?.user?.id;

  return id ? { id } : null;
}
