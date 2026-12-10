export { auth as proxy } from "@/auth";

// Deny-by-default: the proxy (and the authorized callback in auth.ts)
// covers every page route, so newly added routes are protected unless
// explicitly allowlisted as public inside authorized (/, /login,
// /api/auth). API routes and static assets are excluded here; API route
// handlers enforce their own session checks and return 401 JSON.
export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
