import { NextRequest, NextResponse } from "next/server";
import { noStore, rejectCrossOrigin } from "@/lib/auth-security";

export async function POST(request: NextRequest) {
  const rejected = rejectCrossOrigin(request);
  if (rejected) return rejected;
  try {
    const body = await request.json();
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!/^\S+@\S+\.\S+$/.test(email)) return noStore(NextResponse.json({ error: "Enter a valid email address." }, { status: 400 }));
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return noStore(NextResponse.json({ error: "Password recovery is temporarily unavailable." }, { status: 503 }));
    const redirectTo = new URL("/auth/reset", request.nextUrl.origin).toString();
    const response = await fetch(`${url}/auth/v1/recover?redirect_to=${encodeURIComponent(redirectTo)}`, {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
      cache: "no-store",
    });
    if (!response.ok && response.status !== 429) return noStore(NextResponse.json({ error: "Password recovery is temporarily unavailable. Please try again later." }, { status: 503 }));
    return noStore(NextResponse.json({ message: "If an account exists for that email, password recovery instructions have been sent. Check your inbox and spam folder." }));
  } catch {
    return noStore(NextResponse.json({ error: "Password recovery is temporarily unavailable." }, { status: 503 }));
  }
}
