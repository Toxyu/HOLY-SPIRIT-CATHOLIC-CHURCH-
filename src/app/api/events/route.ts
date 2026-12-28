import { NextRequest, NextResponse } from "next/server";
import { getTemporalStatus } from "@/lib/temporal";
const allowedGroups = new Set(["cwa", "cma", "mym", "ysc", "pmc", "youth"]);
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const from=params.get("from"), to=params.get("to"), group=params.get("group"), status=params.get("status");
  if ((from && Number.isNaN(Date.parse(from))) || (to && Number.isNaN(Date.parse(to))) || (from && to && Date.parse(from)>=Date.parse(to))) return NextResponse.json({error:"A valid date range is required."},{status:400});
  if(group&&!allowedGroups.has(group)) return NextResponse.json({error:"Invalid group."},{status:400});
  const category=params.get("category");if(category&&(category.length>80||/[\\[\\](),]/.test(category)))return NextResponse.json({error:"Invalid category."},{status:400});
  if(status&&!["upcoming","current","past","all"].includes(status)) return NextResponse.json({error:"Invalid lifecycle filter."},{status:400});
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if(!url||!key)return NextResponse.json({error:"Church events service is not configured."},{status:503});
  const query=new URLSearchParams({select:"id,group_slug,title,description,category,starts_at,ends_at,venue,created_at,published_at,updated_at",published:"eq.true",archived_at:"is.null",order:"starts_at.asc",limit:"500"});
  if(group)query.set("or",`(group_slug.eq.${group},group_slug.is.null)`);
  if(category)query.set("category",`eq.${category}`);
  if(from&&to)query.set("and",`(starts_at.gte.${from},starts_at.lt.${to})`);
  else if(from)query.set("starts_at",`gte.${from}`);
  else if(to)query.set("starts_at",`lt.${to}`);
  try{
    const response=await fetch(`${url.replace(/\/$/,"")}/rest/v1/church_events?${query}`,{headers:{apikey:key},cache:"no-store"});
    if(!response.ok)return NextResponse.json({error:"Unable to load published church activities."},{status:502});
    const now=Date.now();
    const rows=(await response.json()).map((row:Record<string,unknown>)=>({...row,lifecycle_status:getTemporalStatus({...row,content_type:"event"},now)}))
      .filter((row:{lifecycle_status:string})=>row.lifecycle_status!=="scheduled"&&(!status||status==="all"||row.lifecycle_status===status));
    return NextResponse.json(rows,{headers:{"Cache-Control":"private, no-store, max-age=0"}});
  }catch{return NextResponse.json({error:"Church activities are temporarily unavailable."},{status:503});}
}