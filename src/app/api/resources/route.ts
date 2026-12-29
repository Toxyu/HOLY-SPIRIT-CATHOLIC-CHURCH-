import {NextRequest,NextResponse} from "next/server";
import {canAccessResourceAudience,getResourceAudienceAccess,type ResourceAudience} from "@/lib/resource-audience";
import {getTemporalStatus} from "@/lib/temporal";
export async function GET(request:NextRequest){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!url||!key)return NextResponse.json({error:"Church resources service is not configured."},{status:503});
 const query=new URLSearchParams({select:"id,title,description,resource_type,price_kes,requires_payment,published,published_at,created_at,updated_at,expires_at,archived_at,audience_scope,audience_group_slug,audience_zone_id,audience_jumuia_id,audience_zone:church_zones(name),audience_jumuia:jumuia_communities(name)",published:"eq.true",archived_at:"is.null",order:"created_at.desc",limit:"200"});
 try{
  const response=await fetch(`${url.replace(/\/$/,"")}/rest/v1/faith_resources?${query}`,{headers:{apikey:key},cache:"no-store"});
  if(!response.ok)return NextResponse.json({error:"Unable to load published faith resources."},{status:502});
  const access=await getResourceAudienceAccess(url.replace(/\/$/,""),key,request.cookies.get("church_access_token")?.value);
  const now=Date.now(),sourceRows=await response.json() as Array<Record<string,unknown>&ResourceAudience>;
  const rows=sourceRows.map(row=>({...row,lifecycle_status:getTemporalStatus({...row,content_type:"resource"},now)})).filter(row=>row.lifecycle_status==="current"&&canAccessResourceAudience(row,access));
  return NextResponse.json(rows,{headers:{"Cache-Control":"private, no-store, max-age=0"}});
 }catch{return NextResponse.json({error:"Faith resources are temporarily unavailable."},{status:503});}
}