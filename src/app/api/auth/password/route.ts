import { NextRequest, NextResponse } from "next/server";
import { clearAuthCookies, noStore, rejectCrossOrigin } from "@/lib/auth-security";

export async function POST(request: NextRequest) {
  const rejected = rejectCrossOrigin(request);
  if (rejected) return rejected;
  const accessToken = request.cookies.get("church_access_token")?.value;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!accessToken || !url || !key) return noStore(NextResponse.json({ error: "Your recovery session is missing or expired. Request a new recovery link." }, { status: 401 }));
  try {
    const body = await request.json();
    const newPassword = typeof body.password === "string" ? body.password : "";
    if (newPassword.length < 12 || newPassword.length > 128) return noStore(NextResponse.json({ error: "Use a password between 12 and 128 characters." }, { status: 400 }));
    const update = await fetch(`${url}/auth/v1/user`, {
      method: "PUT",
      headers: { apikey: key, Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ password: newPassword }),
      cache: "no-store",
    });
    if (!update.ok) return noStore(NextResponse.json({ error: "Password could not be updated. The recovery link may have expired; request a new one." }, { status: update.status === 401 ? 401 : 400 }));
    await fetch(`${url}/auth/v1/logout`, { method: "POST", headers: { apikey: key, Authorization: `Bearer ${accessToken}` }, cache: "no-store" }).catch(() => undefined);
    const result = noStore(NextResponse.json({ success: true, message: "Password updated. Sign in using your new password." }));
    clearAuthCookies(result);
    return result;
  } catch {
    return noStore(NextResponse.json({ error: "Unable to update your password right now." }, { status: 503 }));
  }
}
