import {NextRequest,NextResponse} from "next/server";
export async function GET(request:NextRequest){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!url||!key)return NextResponse.json({error:"Media service is not configured."},{status:503});
 const q=new URLSearchParams({select:"id,title,excerpt,body,post_type,group_slug,category,media,event_starts_at,event_ends_at,published_at,created_at,updated_at",published:"eq.true",archived_at:"is.null",or:"(expires_at.is.null,expires_at.gt."+new Date().toISOString()+")",order:"coalesce(event_starts_at,published_at).desc",limit:"100"});
 const group=request.nextUrl.searchParams.get("group");if(group){if(!["cwa","cma","mym","ysc","youth"].includes(group))return NextResponse.json({error:"Invalid group."},{status:400});q.set("group_slug","eq."+group);}
 const r=await fetch(url.replace(/\/$/,"")+"/rest/v1/church_media_posts?"+q,{headers:{apikey:key},cache:"no-store"});
 if(!r.ok)return NextResponse.json({error:"Unable to load church media."},{status:502});
 const rows=await r.json(),now=Date.now();return NextResponse.json(rows.filter((x:{published_at:string|null})=>!x.published_at||Date.parse(x.published_at)<=now),{headers:{"Cache-Control":"public, max-age=60, stale-while-revalidate=300"}});
}
