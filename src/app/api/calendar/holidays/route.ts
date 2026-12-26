import { NextRequest, NextResponse } from "next/server";

export const revalidate = 86400;
export async function GET(request: NextRequest) {
  const year = Number(request.nextUrl.searchParams.get("year"));
  if (!Number.isInteger(year) || year < 2020 || year > 2035) return NextResponse.json({ error: "Choose a year between 2020 and 2035." }, { status: 400 });
  try {
    const response = await fetch(`https://date.nager.at/api/v3/PublicHolidays/${year}/KE`, { next: { revalidate: 86400 } });
    if (!response.ok) throw new Error("Holiday provider unavailable");
    const holidays = await response.json();
    return NextResponse.json(holidays.map((h: {date:string;localName:string;name:string;types?:string[]}) => ({date:h.date,title:h.localName||h.name,description:h.name,category:"Kenya public holiday",scope:"Kenya",types:h.types||[]})), { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } });
  } catch {
    return NextResponse.json({ error: "Kenya public holidays are temporarily unavailable." }, { status: 503 });
  }
}
