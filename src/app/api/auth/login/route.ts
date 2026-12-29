import { NextRequest, NextResponse } from "next/server";
import { noStore, rejectCrossOrigin, setAuthCookies } from "@/lib/auth-security";

export async function POST(request: NextRequest) {
  const rejected = rejectCrossOrigin(request);
  if (rejected) return rejected;
  try {
    const body = await request.json();
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!/^\S+@\S+\.\S+$/.test(email) || password.length < 1 || password.length > 128) {
      return noStore(NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 }));
    }
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return noStore(NextResponse.json({ error: "Account service is not configured." }, { status: 503 }));
    const response = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
      cache: "no-store",
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.access_token || !data.refresh_token || !data.user?.id) {
      return noStore(NextResponse.json({ error: "Sign-in failed. Check your details or verify your email address." }, { status: 401 }));
    }
    const result = noStore(NextResponse.json({ user: { id: data.user.id, email: data.user.email, display_name: data.user.user_metadata?.display_name ?? "" } }));
    setAuthCookies(result, data);
    return result;
  } catch {
    return noStore(NextResponse.json({ error: "Unable to sign in right now." }, { status: 503 }));
  }
}
