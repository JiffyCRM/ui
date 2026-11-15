import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
    } & DefaultSession["user"];
  }

  interface User {
    internalUserId?: string;
  }

  interface Profile {
    internalUserId?: string;
    email_verified?: boolean;
    tid?: string;
    oid?: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    userId?: string;
  }
}
