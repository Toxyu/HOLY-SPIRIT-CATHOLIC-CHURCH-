import { NextRequest, NextResponse } from "next/server";

const cookieOptions = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", maxAge: 60 * 60 * 24 * 30 };

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!/^\S+@\S+\.\S+$/.test(email) || password.length < 1 || password.length > 256) {
      return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });
    }
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return NextResponse.json({ error: "Account service is not configured." }, { status: 503 });
    const response = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
      cache: "no-store",
    });
    const data = await response.json();
    if (!response.ok || !data.access_token || !data.refresh_token) {
      return NextResponse.json({ error: "Sign-in failed. Check your details or verify your email address." }, { status: 401 });
    }
    const result = NextResponse.json({ user: { id: data.user.id, email: data.user.email, display_name: data.user.user_metadata?.display_name ?? "" } });
    result.cookies.set("church_access_token", data.access_token, { ...cookieOptions, maxAge: Math.max(60, Number(data.expires_in) || 3600) });
    result.cookies.set("church_refresh_token", data.refresh_token, cookieOptions);
    return result;
  } catch {
    return NextResponse.json({ error: "Unable to sign in right now." }, { status: 503 });
  }
}
