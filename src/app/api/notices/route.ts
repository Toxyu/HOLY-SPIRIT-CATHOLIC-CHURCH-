import {NextRequest,NextResponse} from "next/server";
import {getTemporalStatus} from "@/lib/temporal";
export async function GET(request:NextRequest){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!url||!key)return NextResponse.json({error:"Church notices service is not configured."},{status:503});
 const query=new URLSearchParams({select:"id,title,body,category,group_slug,jumuia_id,zone_id,published,published_at,created_at,updated_at,expires_at,archived_at",published:"eq.true",archived_at:"is.null",order:"published_at.desc.nullslast",limit:"100"});
 const group=request.nextUrl.searchParams.get("group");
 if(group){
  if(!["cwa","cma","mym","ysc","pmc","youth"].includes(group))return NextResponse.json({error:"Invalid notice group."},{status:400});
  query.set("group_slug",`eq.${group}`);
 }
 const category=request.nextUrl.searchParams.get("category");
 if(category){if(category.length>80||/[\\[\\](),]/.test(category))return NextResponse.json({error:"Invalid notice category."},{status:400});query.set("category",`eq.${category}`);}
 try{
  const response=await fetch(`${url.replace(/\/$/,"")}/rest/v1/church_notices?${query}`,{headers:{apikey:key},cache:"no-store"});
  if(!response.ok)return NextResponse.json({error:"Unable to load published notices."},{status:502});
  const now=Date.now();
  const rows=(await response.json()).map((row:Record<string,unknown>)=>({...row,lifecycle_status:getTemporalStatus({...row,content_type:"notice"},now)})).filter((row:{lifecycle_status:string})=>row.lifecycle_status==="current");
  return NextResponse.json(rows,{headers:{"Cache-Control":"private, no-store, max-age=0"}});
 }catch{return NextResponse.json({error:"Church notices are temporarily unavailable."},{status:503});}
}
