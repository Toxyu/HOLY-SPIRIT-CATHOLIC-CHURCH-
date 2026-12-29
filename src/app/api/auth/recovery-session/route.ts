import { NextRequest, NextResponse } from "next/server";
import { noStore, rejectCrossOrigin, setAuthCookies } from "@/lib/auth-security";

export async function POST(request: NextRequest) {
  const rejected = rejectCrossOrigin(request);
  if (rejected) return rejected;
  try {
    const body = await request.json();
    const accessToken = typeof body.access_token === "string" ? body.access_token : "";
    const refreshToken = typeof body.refresh_token === "string" ? body.refresh_token : "";
    if (accessToken.length < 20 || accessToken.length > 8192 || refreshToken.length < 20 || refreshToken.length > 8192) {
      return noStore(NextResponse.json({ error: "The recovery link is invalid or expired. Request a new one." }, { status: 400 }));
    }
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return noStore(NextResponse.json({ error: "Password recovery is temporarily unavailable." }, { status: 503 }));
    const verify = await fetch(`${url}/auth/v1/user`, { headers: { apikey: key, Authorization: `Bearer ${accessToken}` }, cache: "no-store" });
    if (!verify.ok) return noStore(NextResponse.json({ error: "The recovery link is invalid or expired. Request a new one." }, { status: 401 }));
    const user = await verify.json();
    const result = noStore(NextResponse.json({ user: { id: user.id, email: user.email } }));
    setAuthCookies(result, { access_token: accessToken, refresh_token: refreshToken, expires_in: 900 });
    return result;
  } catch {
    return noStore(NextResponse.json({ error: "Unable to verify the recovery link." }, { status: 400 }));
  }
}
