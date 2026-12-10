export { auth as proxy } from "@/auth";

export const config = {
  matcher: [
    "/organizations/:path*",
    "/settings/:path*",
    "/notifications/:path*",
    "/gmail/:path*",
    "/welcome/:path*",
  ],
};
