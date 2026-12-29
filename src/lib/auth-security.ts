import { NextRequest, NextResponse } from "next/server";

export const AUTH_COOKIE = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
} as const;

export function rejectCrossOrigin(request: NextRequest): NextResponse | null {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return NextResponse.json({ error: "Request origin could not be verified." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  }
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite === "cross-site") {
    return NextResponse.json({ error: "Cross-site requests are not allowed." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  }
  const contentType = request.headers.get("content-type") || "";
  if (["POST", "PUT", "PATCH"].includes(request.method) && !contentType.toLowerCase().includes("application/json")) {
    return NextResponse.json({ error: "A JSON request is required." }, { status: 415, headers: { "Cache-Control": "no-store" } });
  }
  const length = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(length) && length > 8192) {
    return NextResponse.json({ error: "Request is too large." }, { status: 413, headers: { "Cache-Control": "no-store" } });
  }
  return null;
}

export function noStore(response: NextResponse): NextResponse {
  response.headers.set("Cache-Control", "no-store, max-age=0");
  response.headers.set("Pragma", "no-cache");
  return response;
}

export function setAuthCookies(response: NextResponse, data: { access_token: string; refresh_token: string; expires_in?: number }) {
  response.cookies.set("church_access_token", data.access_token, { ...AUTH_COOKIE, maxAge: Math.max(60, Math.min(3600, Number(data.expires_in) || 3600)) });
  response.cookies.set("church_refresh_token", data.refresh_token, { ...AUTH_COOKIE, maxAge: 60 * 60 * 24 * 14 });
}

export function clearAuthCookies(response: NextResponse) {
  response.cookies.set("church_access_token", "", { ...AUTH_COOKIE, maxAge: 0 });
  response.cookies.set("church_refresh_token", "", { ...AUTH_COOKIE, maxAge: 0 });
}
