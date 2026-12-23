import { NextRequest,NextResponse } from "next/server";
const groups=new Set(["cwa","cma","mym","ysc","youth"]);
export async function POST(request:NextRequest){
 const access=request.cookies.get("church_access_token")?.value;const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!access||!url||!key)return NextResponse.json({error:"Sign in is required."},{status:401});
 try{
  const body=await request.json();const title=typeof body.title==="string"?body.title.trim():"";const description=typeof body.description==="string"?body.description.trim():"";const venue=typeof body.venue==="string"?body.venue.trim():"";const category=typeof body.category==="string"?body.category.trim():"Church";const group=body.group_slug===""?null:body.group_slug;
  const starts=typeof body.starts_at==="string"?new Date(body.starts_at):new Date(NaN);const ends=body.ends_at?new Date(body.ends_at):null;
  if(title.length<3||title.length>160||description.length>5000||venue.length>200||category.length>60||!Number.isFinite(starts.getTime())||(ends&&(!Number.isFinite(ends.getTime())||ends<starts))||(group!==null&&!groups.has(group)))return NextResponse.json({error:"Check the event title, date, venue and group."},{status:400});
  const userResponse=await fetch(`${url}/auth/v1/user`,{headers:{apikey:key,Authorization:`Bearer ${access}`},cache:"no-store"});
  if(!userResponse.ok)return NextResponse.json({error:"Your session has expired. Sign in again."},{status:401});
  const user=await userResponse.json();
  const response=await fetch(`${url}/rest/v1/church_events`,{method:"POST",headers:{apikey:key,Authorization:`Bearer ${access}`,"Content-Type":"application/json",Prefer:"return=representation"},body:JSON.stringify({group_slug:group,title,description,category,starts_at:starts.toISOString(),ends_at:ends?ends.toISOString():null,venue,published:true,created_by:user.id}),cache:"no-store"});
  if(!response.ok)return NextResponse.json({error:"You do not have permission to publish this event, or the event details were rejected."},{status:403});
  return NextResponse.json({event:(await response.json())[0]},{status:201});
 }catch{return NextResponse.json({error:"Unable to publish this event."},{status:400})}
}
