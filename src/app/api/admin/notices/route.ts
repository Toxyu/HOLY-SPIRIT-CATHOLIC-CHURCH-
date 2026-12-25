import { NextRequest,NextResponse } from "next/server";
export async function GET(request:NextRequest){
 const access=request.cookies.get("church_access_token")?.value,url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!access||!url||!key)return NextResponse.json({error:"Sign in is required."},{status:401});
 const base=url.endsWith("/")?url.slice(0,-1):url;
 const response=await fetch(base+"/rest/v1/church_notices?select=id,title,body,category,group_slug,published,published_at,created_at,updated_at,expires_at,archived_at&order=created_at.desc&limit=300",{headers:{apikey:key,Authorization:"Bearer "+access},cache:"no-store"});
 if(!response.ok)return NextResponse.json({error:"You do not have permission to view managed notices."},{status:403});
 return NextResponse.json(await response.json(),{headers:{"Cache-Control":"private, no-store"}});
}
export async function POST(request:NextRequest){
 const access=request.cookies.get("church_access_token")?.value;const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!access||!url||!key)return NextResponse.json({error:"Sign in is required."},{status:401});
 try{
  const body=await request.json();const title=typeof body.title==="string"?body.title.trim():"";const content=typeof body.body==="string"?body.body.trim():"";const expires=body.expires_at?new Date(body.expires_at):null;const publishAt=body.publish_at?new Date(body.publish_at):null;const category=typeof body.category==="string"?body.category:"General";const group=body.group_slug===null||body.group_slug===""?null:body.group_slug;const categories=["General","Holy Mass","Formation","Community","Youth","CWA","CMA","MYM","YSC","Outreach"];const groups=["cwa","cma","mym","ysc","youth"];
  if(title.length<3||title.length>160||content.length<3||content.length>8000||(expires&&(!Number.isFinite(expires.getTime())||expires.getTime()<=(publishAt?.getTime()??Date.now())))||(publishAt&&(!Number.isFinite(publishAt.getTime())||publishAt.getTime()<=Date.now()))||!categories.includes(category)||(group!==null&&!groups.includes(group)))return NextResponse.json({error:"Enter a title and notice text."},{status:400});
  const userResponse=await fetch(`${url}/auth/v1/user`,{headers:{apikey:key,Authorization:`Bearer ${access}`},cache:"no-store"});
  if(!userResponse.ok)return NextResponse.json({error:"Your session has expired."},{status:401});
  const user=await userResponse.json();
  const response=await fetch(`${url}/rest/v1/church_notices`,{method:"POST",headers:{apikey:key,Authorization:`Bearer ${access}`,"Content-Type":"application/json",Prefer:"return=representation"},body:JSON.stringify({title,body:content,category,group_slug:group,published:true,published_at:publishAt?.toISOString()??new Date().toISOString(),expires_at:expires?.toISOString()??null,created_by:user.id}),cache:"no-store"});
  if(!response.ok)return NextResponse.json({error:"Only authorised church administrators can publish notices."},{status:403});
  return NextResponse.json({notice:(await response.json())[0]},{status:201});
 }catch{return NextResponse.json({error:"Unable to publish notice."},{status:400})}
}
