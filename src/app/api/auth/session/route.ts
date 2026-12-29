import { NextRequest, NextResponse } from "next/server";
import { clearAuthCookies, noStore, setAuthCookies } from "@/lib/auth-security";

export async function GET(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return noStore(NextResponse.json({ user: null }, { status: 503 }));
  const access = request.cookies.get("church_access_token")?.value;
  const refresh = request.cookies.get("church_refresh_token")?.value;
  if (access) {
    const check = await fetch(`${url}/auth/v1/user`, { headers: { apikey: key, Authorization: `Bearer ${access}` }, cache: "no-store" });
    if (check.ok) {
      const user = await check.json();
      return noStore(NextResponse.json({ user: { id: user.id, email: user.email, display_name: user.user_metadata?.display_name ?? "" } }));
    }
  }
  if (!refresh) {
    const result = noStore(NextResponse.json({ user: null }, { status: 401 }));
    clearAuthCookies(result);
    return result;
  }
  try {
    const response = await fetch(`${url}/auth/v1/token?grant_type=refresh_token`, {
      method: "POST", headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refresh }), cache: "no-store",
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.access_token || !data.refresh_token || !data.user?.id) throw new Error("refresh failed");
    const result = noStore(NextResponse.json({ user: { id: data.user.id, email: data.user.email, display_name: data.user.user_metadata?.display_name ?? "" } }));
    setAuthCookies(result, data);
    return result;
  } catch {
    const result = noStore(NextResponse.json({ user: null }, { status: 401 }));
    clearAuthCookies(result);
    return result;
  }
}

export async function DELETE(request: NextRequest) {
  const origin = request.headers.get("origin");
  if ((origin && origin !== request.nextUrl.origin) || request.headers.get("sec-fetch-site") === "cross-site") {
    return noStore(NextResponse.json({ error: "Request origin could not be verified." }, { status: 403 }));
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const access = request.cookies.get("church_access_token")?.value;
  if (url && key && access) {
    await fetch(`${url}/auth/v1/logout`, { method: "POST", headers: { apikey: key, Authorization: `Bearer ${access}` }, cache: "no-store" }).catch(() => undefined);
  }
  const result = noStore(NextResponse.json({ success: true }));
  clearAuthCookies(result);
  return result;
}
