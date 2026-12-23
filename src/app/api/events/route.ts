import { NextRequest, NextResponse } from "next/server";

const allowedGroups = new Set(["cwa", "cma", "mym", "ysc", "youth"]);

export async function GET(request: NextRequest) {
  const from = request.nextUrl.searchParams.get("from");
  const to = request.nextUrl.searchParams.get("to");
  const group = request.nextUrl.searchParams.get("group");
  if (!from || !to || Number.isNaN(Date.parse(from)) || Number.isNaN(Date.parse(to)) || Date.parse(from) >= Date.parse(to)) {
    return NextResponse.json({ error: "A valid date range is required." }, { status: 400 });
  }
  if (group && !allowedGroups.has(group)) return NextResponse.json({ error: "Invalid group." }, { status: 400 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.json({ error: "Church events service is not configured." }, { status: 503 });
  const query = new URLSearchParams({
    select: "id,group_slug,title,description,category,starts_at,ends_at,venue",
    published: "eq.true",
    and: `(starts_at.gte.${from},starts_at.lt.${to})`,
    order: "starts_at.asc",
    limit: "200",
  });
  if (group) query.set("group_slug", `eq.${group}`);
  try {
    const response = await fetch(`${url.endsWith("/") ? url.slice(0, -1) : url}/rest/v1/church_events?${query}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      next: { revalidate: 60 },
    });
    if (!response.ok) return NextResponse.json({ error: "Unable to load published church activities." }, { status: 502 });
    return NextResponse.json(await response.json(), { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" } });
  } catch {
    return NextResponse.json({ error: "Church activities are temporarily unavailable." }, { status: 503 });
  }
}
