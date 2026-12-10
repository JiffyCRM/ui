import NextAuth, { type NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";

import {
  GOOGLE_PROVIDER_ID,
  IdentityResolutionError,
  MICROSOFT_PROVIDER_ID,
  parseAllowedMicrosoftTenantIDs,
  resolveProviderIdentity,
} from "@/lib/auth/providers";
import { getOrCreateUser, IdentityLinkError } from "@/lib/identity-link";

const providers: NextAuthConfig["providers"] = [];

if (process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET) {
  providers.push(
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
    }),
  );
}

if (
  process.env.AUTH_MICROSOFT_ENTRA_ID_ID &&
  process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET
) {
  providers.push(
    MicrosoftEntraID({
      clientId: process.env.AUTH_MICROSOFT_ENTRA_ID_ID,
      clientSecret: process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET,
      issuer:
        process.env.AUTH_MICROSOFT_ENTRA_ID_ISSUER?.trim() ||
        "https://login.microsoftonline.com/organizations/v2.0",
      authorization: { params: { scope: "openid profile email" } },
      profile(profile) {
        const claims = profile as {
          sub?: string;
          name?: string;
          email?: string;
          tid?: string;
          oid?: string;
        };

        return {
          id: claims.sub,
          name: claims.name ?? null,
          email: claims.email ?? null,
          image: null,
          tid: claims.tid,
          oid: claims.oid,
        };
      },
    }),
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers,
  secret: process.env.AUTH_SECRET,
  trustHost: process.env.NODE_ENV === "development" || process.env.AUTH_TRUST_HOST === "true",
  session: {
    strategy: "jwt",
    maxAge: 24 * 60 * 60,
    updateAge: 24 * 60 * 60,
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  callbacks: {
    async signIn({ user, account, profile }) {
      if (!account || !profile) {
        return false;
      }

      let identity;
      try {
        identity = resolveProviderIdentity({
          provider: account.provider,
          providerAccountId: account.providerAccountId,
          profile: {
            email: profile.email,
            email_verified: profile.email_verified,
            tid: profile.tid,
            oid: profile.oid,
          },
          allowedMicrosoftTenantIDs: parseAllowedMicrosoftTenantIDs(
            process.env.ALLOWED_MICROSOFT_TENANT_IDS,
          ),
        });
      } catch (error) {
        if (error instanceof IdentityResolutionError) {
          console.warn("[auth] OAuth identity rejected", {
            provider: account.provider,
            reason: error.code,
          });
        }
        return false;
      }

      try {
        const internalUser = await getOrCreateUser({
          provider: identity.provider,
          providerSubject: identity.providerSubject,
          email: identity.email,
        });

        user.internalUserId = internalUser.id;
        profile.internalUserId = internalUser.id;
        return true;
      } catch (error) {
        if (error instanceof IdentityLinkError) {
          console.error("[auth] identity-link GetOrCreate failed", {
            provider: account.provider,
            code: error.grpcCode,
          });
        } else {
          console.error("[auth] identity-link GetOrCreate failed", {
            provider: account.provider,
            code: "unknown",
          });
        }
        return false;
      }
    },
    async jwt({ token, user, profile }) {
      const internalUserID = user?.internalUserId ?? profile?.internalUserId;
      if (internalUserID) {
        token.userId = internalUserID;
        token.sub = internalUserID;
      }

      delete token.email;
      delete token.name;
      delete token.picture;

      return token;
    },
    async session({ session, token }) {
      return {
        expires: session.expires,
        user: {
          id: typeof token.userId === "string" ? token.userId : "",
        },
      };
    },
    authorized({ auth: session, request }) {
      const publicPaths = [
        "/login",
        "/api/auth",
        "/",
      ];
      const isPublic = publicPaths.some((path) =>
        request.nextUrl.pathname === path || request.nextUrl.pathname.startsWith(path + "/"),
      );
      if (isPublic) {
        return true;
      }
      return Boolean(session?.user?.id);
    },
  },
});

export { GOOGLE_PROVIDER_ID, MICROSOFT_PROVIDER_ID };
