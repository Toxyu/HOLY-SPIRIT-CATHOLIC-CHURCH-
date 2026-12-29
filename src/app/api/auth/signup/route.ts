import { NextRequest, NextResponse } from "next/server";
import { noStore, rejectCrossOrigin, setAuthCookies } from "@/lib/auth-security";

export async function POST(request: NextRequest) {
  const rejected = rejectCrossOrigin(request);
  if (rejected) return rejected;
  try {
    const body = await request.json();
    const displayName = typeof body.displayName === "string" ? body.displayName.trim() : "";
    const phone = typeof body.phone === "string" ? body.phone.replace(/[\s+]/g, "") : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (displayName.length < 2 || displayName.length > 100 || !/^\S+@\S+\.\S+$/.test(email) || password.length < 12 || password.length > 128 || (phone && !/^(?:0[17]\d{8}|254[17]\d{8})$/.test(phone))) {
      return noStore(NextResponse.json({ error: "Check your name, email, phone number and password. Use at least 12 characters for the password." }, { status: 400 }));
    }
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return noStore(NextResponse.json({ error: "Account service is not configured." }, { status: 503 }));
    const response = await fetch(`${url}/auth/v1/signup`, {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, data: { display_name: displayName, phone } }),
      cache: "no-store",
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return noStore(NextResponse.json({ error: "Account creation could not be completed. Check the details or try signing in if the account already exists." }, { status: 400 }));
    const result = noStore(NextResponse.json({ confirmationRequired: !data.access_token, message: data.access_token ? "Account created." : "Check your email to confirm your account before signing in." }, { status: 201 }));
    if (data.access_token && data.refresh_token && data.user?.id) setAuthCookies(result, data);
    return result;
  } catch {
    return noStore(NextResponse.json({ error: "Unable to create your account right now." }, { status: 503 }));
  }
}
