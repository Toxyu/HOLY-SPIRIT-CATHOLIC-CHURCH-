import { NextRequest, NextResponse } from "next/server";

const cookieOptions = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", maxAge: 60 * 60 * 24 * 30 };

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const displayName = typeof body.displayName === "string" ? body.displayName.trim() : "";
    const phone = typeof body.phone === "string" ? body.phone.replace(/[\s+]/g, "") : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (displayName.length < 2 || displayName.length > 100 || !/^\S+@\S+\.\S+$/.test(email) || password.length < 12 || password.length > 128 || (phone && !/^(?:0[17]\d{8}|254[17]\d{8})$/.test(phone))) {
      return NextResponse.json({ error: "Check your name, email, phone number and password. Use at least 12 characters for the password." }, { status: 400 });
    }
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return NextResponse.json({ error: "Account service is not configured." }, { status: 503 });
    const response = await fetch(`${url}/auth/v1/signup`, {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, data: { display_name: displayName, phone } }),
      cache: "no-store",
    });
    const data = await response.json();
    if (!response.ok) return NextResponse.json({ error: "Account creation could not be completed. Check the details or try signing in if the account already exists." }, { status: 400 });
    const result = NextResponse.json({ confirmationRequired: !data.access_token, message: data.access_token ? "Account created." : "Check your email to confirm your account before signing in." }, { status: 201 });
    if (data.access_token && data.refresh_token) {
      result.cookies.set("church_access_token", data.access_token, { ...cookieOptions, maxAge: Math.max(60, Number(data.expires_in) || 3600) });
      result.cookies.set("church_refresh_token", data.refresh_token, cookieOptions);
    }
    return result;
  } catch {
    return NextResponse.json({ error: "Unable to create your account right now." }, { status: 503 });
  }
}
