import {NextRequest,NextResponse} from "next/server";
const groups=new Set(["cwa","cma","mym","ysc","pmc","youth"]);
async function identity(access:string,url:string,key:string){
 const r=await fetch(`${url.replace(/\/$/,"")}/auth/v1/user`,{headers:{apikey:key,Authorization:`Bearer ${access}`},cache:"no-store"});
 if(!r.ok)return null;return await r.json();
}
export async function GET(request:NextRequest){
 const access=request.cookies.get("church_access_token")?.value,url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!access||!url||!key)return NextResponse.json({error:"Sign in is required."},{status:401});
 const response=await fetch(`${url.replace(/\/$/,"")}/rest/v1/church_events?select=id,group_slug,title,description,category,starts_at,ends_at,venue,published,published_at,created_at,updated_at,archived_at&order=starts_at.desc&limit=300`,{headers:{apikey:key,Authorization:`Bearer ${access}`},cache:"no-store"});
 if(!response.ok)return NextResponse.json({error:"You do not have permission to view managed events."},{status:403});
 return NextResponse.json(await response.json());
}
export async function POST(request:NextRequest){
 const access=request.cookies.get("church_access_token")?.value,url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!access||!url||!key)return NextResponse.json({error:"Sign in is required."},{status:401});
 try{
  const body=await request.json(),title=typeof body.title==="string"?body.title.trim():"",description=typeof body.description==="string"?body.description.trim():"",venue=typeof body.venue==="string"?body.venue.trim():"",category=typeof body.category==="string"?body.category.trim():"Church",group=body.group_slug===""?null:body.group_slug,starts=new Date(body.starts_at),ends=body.ends_at?new Date(body.ends_at):null;
  if(title.length<3||title.length>160||description.length>5000||venue.length<1||venue.length>200||category.length<2||category.length>60||!Number.isFinite(starts.getTime())||(ends&&(!Number.isFinite(ends.getTime())||ends<=starts))||(group!==null&&!groups.has(group)))return NextResponse.json({error:"Check the event details and date range. End must be after start."},{status:400});
  const user=await identity(access,url,key);if(!user)return NextResponse.json({error:"Your session has expired."},{status:401});
  const response=await fetch(`${url.replace(/\/$/,"")}/rest/v1/church_events`,{method:"POST",headers:{apikey:key,Authorization:`Bearer ${access}`,"Content-Type":"application/json",Prefer:"return=representation"},body:JSON.stringify({group_slug:group,title,description,venue,category,starts_at:starts.toISOString(),ends_at:ends?.toISOString()??null,published:true,created_by:user.id}),cache:"no-store"});
  if(!response.ok)return NextResponse.json({error:"You do not have permission to publish this activity."},{status:403});
  return NextResponse.json({event:(await response.json())[0]},{status:201});
 }catch{return NextResponse.json({error:"Unable to publish this activity."},{status:400});}
}
