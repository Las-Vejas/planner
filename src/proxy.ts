import { NextResponse, type NextRequest } from "next/server";

/**
 * Cloudflare Access sits in front of the app and sets this header on every request.
 * Only the email in ALLOWED_EMAIL may use the app. Skipped in development.
 */
export function proxy(request: NextRequest) {
  if (process.env.NODE_ENV === "development") return NextResponse.next();

  const allowed = process.env.ALLOWED_EMAIL?.trim().toLowerCase();
  const email = request.headers.get("cf-access-authenticated-user-email")?.trim().toLowerCase();

  if (!allowed || !email || email !== allowed) {
    return new NextResponse("Forbidden", { status: 403 });
  }
  return NextResponse.next();
}

export const config = {
  // Everything except the health check and static build assets.
  matcher: ["/((?!api/health|_next/static|_next/image).*)"],
};
