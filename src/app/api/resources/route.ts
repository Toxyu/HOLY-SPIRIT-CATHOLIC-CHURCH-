import { NextResponse } from "next/server";

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.json({ error: "Church resources service is not configured." }, { status: 503 });
  const query = new URLSearchParams({
    select: "id,title,description,resource_type,price_kes,requires_payment",
    published: "eq.true",
    order: "created_at.desc",
    limit: "100",
  });
  try {
    const response = await fetch(`${url.endsWith("/") ? url.slice(0, -1) : url}/rest/v1/faith_resources?${query}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      next: { revalidate: 60 },
    });
    if (!response.ok) return NextResponse.json({ error: "Unable to load published faith resources." }, { status: 502 });
    return NextResponse.json(await response.json(), { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" } });
  } catch {
    return NextResponse.json({ error: "Faith resources are temporarily unavailable." }, { status: 503 });
  }
}
