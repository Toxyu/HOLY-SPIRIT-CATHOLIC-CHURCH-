import { NextRequest, NextResponse } from "next/server";

const cookieOptions = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", maxAge: 60 * 60 * 24 * 30 };

export async function GET(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.json({ user: null }, { status: 503 });
  let access = request.cookies.get("church_access_token")?.value;
  const refresh = request.cookies.get("church_refresh_token")?.value;
  if (access) {
    const check = await fetch(`${url}/auth/v1/user`, { headers: { apikey: key, Authorization: `Bearer ${access}` }, cache: "no-store" });
    if (check.ok) {
      const user = await check.json();
      return NextResponse.json({ user: { id: user.id, email: user.email, display_name: user.user_metadata?.display_name ?? "" } });
    }
  }
  if (!refresh) {
    const response = NextResponse.json({ user: null }, { status: 401 });
    response.cookies.delete("church_access_token"); response.cookies.delete("church_refresh_token");
    return response;
  }
  try {
    const response = await fetch(`${url}/auth/v1/token?grant_type=refresh_token`, {
      method: "POST", headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refresh }), cache: "no-store",
    });
    const data = await response.json();
    if (!response.ok || !data.access_token || !data.refresh_token) throw new Error("refresh failed");
    const result = NextResponse.json({ user: { id: data.user.id, email: data.user.email, display_name: data.user.user_metadata?.display_name ?? "" } });
    result.cookies.set("church_access_token", data.access_token, { ...cookieOptions, maxAge: Math.max(60, Number(data.expires_in) || 3600) });
    result.cookies.set("church_refresh_token", data.refresh_token, cookieOptions);
    return result;
  } catch {
    const result = NextResponse.json({ user: null }, { status: 401 });
    result.cookies.delete("church_access_token"); result.cookies.delete("church_refresh_token");
    return result;
  }
}

export async function DELETE(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const access = request.cookies.get("church_access_token")?.value;
  if (url && key && access) {
    await fetch(`${url}/auth/v1/logout`, { method: "POST", headers: { apikey: key, Authorization: `Bearer ${access}` }, cache: "no-store" }).catch(() => undefined);
  }
  const result = NextResponse.json({ success: true });
  result.cookies.delete("church_access_token"); result.cookies.delete("church_refresh_token");
  return result;
}
