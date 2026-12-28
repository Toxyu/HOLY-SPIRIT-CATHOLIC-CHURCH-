import {NextRequest,NextResponse} from "next/server";
const groups=new Set(["cwa","cma","mym","ysc","youth"]);
export async function PATCH(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const access=request.cookies.get("church_access_token")?.value;const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!access||!url||!key)return NextResponse.json({error:"Sign in is required."},{status:401});
 const {id}=await params;if(!/^[0-9a-f-]{36}$/i.test(id))return NextResponse.json({error:"Invalid event."},{status:400});
 try{const body=await request.json();const title=typeof body.title==="string"?body.title.trim():"";const description=typeof body.description==="string"?body.description.trim():"";const venue=typeof body.venue==="string"?body.venue.trim():"";const category=typeof body.category==="string"?body.category.trim():"Church";const group=body.group_slug===""?null:body.group_slug;const starts=new Date(body.starts_at);const ends=body.ends_at?new Date(body.ends_at):null;
 if(title.length<3||title.length>160||description.length>5000||venue.length>200||category.length<2||category.length>60||!Number.isFinite(starts.getTime())||(ends&&(!Number.isFinite(ends.getTime())||ends<starts))||(group!==null&&!groups.has(group)))return NextResponse.json({error:"Check the event details and date range."},{status:400});
 const base=url.endsWith("/")?url.slice(0,-1):url;
 const response=await fetch(base+"/rest/v1/church_events?id=eq."+id,{method:"PATCH",headers:{apikey:key,Authorization:"Bearer "+access,"Content-Type":"application/json",Prefer:"return=representation"},body:JSON.stringify({group_slug:group,title,description,category,starts_at:starts.toISOString(),ends_at:ends?ends.toISOString():null,venue}),cache:"no-store"});
 if(!response.ok)return NextResponse.json({error:"You do not have permission to edit this event."},{status:403});
 const rows=await response.json();if(!rows.length)return NextResponse.json({error:"Event not found or not accessible."},{status:404});
 return NextResponse.json({event:rows[0]});
 }catch{return NextResponse.json({error:"Unable to update this event."},{status:400})}
}
export async function DELETE(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const access=request.cookies.get("church_access_token")?.value;const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!access||!url||!key)return NextResponse.json({error:"Sign in is required."},{status:401});
 const {id}=await params;if(!/^[0-9a-f-]{36}$/i.test(id))return NextResponse.json({error:"Invalid event."},{status:400});
 const base=url.endsWith("/")?url.slice(0,-1):url;
 const response=await fetch(base+"/rest/v1/church_events?id=eq."+id,{method:"DELETE",headers:{apikey:key,Authorization:"Bearer "+access,Prefer:"return=representation"},cache:"no-store"});
 if(!response.ok)return NextResponse.json({error:"Only an authorised administrator can delete events."},{status:403});
 const rows=await response.json();if(!rows.length)return NextResponse.json({error:"Event not found or not accessible."},{status:404});
 return NextResponse.json({success:true});
}
