import {NextRequest,NextResponse} from "next/server";
export const dynamic="force-dynamic";
async function context(request:NextRequest){
 const access=request.cookies.get("church_access_token")?.value;
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,"");
 const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!access||!url||!key)return null;
 const headers={apikey:key,Authorization:"Bearer "+access};
 const auth=await fetch(url+"/auth/v1/user",{headers,cache:"no-store"});
 if(!auth.ok)return null;
 const user=await auth.json() as {id?:string};
 if(!user.id)return null;
 return {url,key,access,userId:user.id,headers};
}
export async function GET(request:NextRequest){
 const ctx=await context(request);if(!ctx)return NextResponse.json({error:"Sign in with an authorised administrator account."},{status:401});
 const requests=[
  ["zones","/rest/v1/church_zones?select=*&order=name.asc"],
  ["jumuia","/rest/v1/jumuia_communities?select=*,church_zones(name,code)&order=name.asc"],
  ["families","/rest/v1/church_families?select=id,jumuia_id,family_name,status&order=family_name.asc"],
  ["members","/rest/v1/profiles?select=user_id,display_name,login_id,phone&order=display_name.asc&limit=1000"],
  ["assignments","/rest/v1/member_community_assignments?select=id,user_id,jumuia_id,family_id,membership_role,status,effective_from,effective_until,created_at&order=created_at.desc&limit=500"],
  ["audit","/rest/v1/church_community_audit?select=id,entity_type,entity_id,action,actor_id,occurred_at&order=occurred_at.desc&limit=100"]
 ] as const;
 const data:Record<string,unknown[]>={};
 for(const [key,path] of requests){
  const r=await fetch(ctx.url+path,{headers:ctx.headers,cache:"no-store"});
  if(!r.ok)return NextResponse.json({error:"Community administration data is not accessible. Confirm administrator permissions."},{status:403});
  data[key]=await r.json();
 }
 return NextResponse.json(data,{headers:{"Cache-Control":"no-store"}});
}
export async function POST(request:NextRequest){
 const ctx=await context(request);if(!ctx)return NextResponse.json({error:"Sign in with an authorised administrator account."},{status:401});
 try{
  const body=await request.json() as Record<string,unknown>;
  const action=String(body.action||"");
  const headers={...ctx.headers,"Content-Type":"application/json",Prefer:"return=representation"};
  let url=ctx.url+"/rest/v1/";
  let method="POST",payload:Record<string,unknown>={};
  if(action==="create_zone"){
   const name=String(body.name||"").trim(),code=String(body.code||"").trim().toUpperCase();
   if(name.length<2||name.length>100||!/^[A-Z0-9-]{2,24}$/.test(code))return NextResponse.json({error:"Enter a zone name and a unique code (2–24 letters/numbers)."}, {status:400});
   url+="church_zones";payload={name,code,notes:String(body.notes||"").slice(0,1000),created_by:ctx.userId,status:"pending"};
  }else if(action==="create_jumuia"){
   const name=String(body.name||"").trim(),code=String(body.code||"").trim().toUpperCase(),zoneId=String(body.zone_id||"");
   if(!zoneId||name.length<2||name.length>120||!/^[A-Z0-9-]{2,32}$/.test(code))return NextResponse.json({error:"Select a zone and enter a Jumuiya name and unique code."},{status:400});
   const zoneCheck=await fetch(ctx.url+"/rest/v1/church_zones?select=id,status&id=eq."+encodeURIComponent(zoneId)+"&limit=1",{headers:ctx.headers,cache:"no-store"});
   const zoneRows=zoneCheck.ok?await zoneCheck.json() as Array<{id:string;status:string}>:[];
   if(zoneRows[0]?.status!=="verified")return NextResponse.json({error:"A Jumuiya can only be registered under a verified zone."},{status:409});
   url+="jumuia_communities";payload={zone_id:zoneId,name,code,meeting_place:String(body.meeting_place||"").slice(0,180),meeting_schedule:String(body.meeting_schedule||"").slice(0,180),notes:String(body.notes||"").slice(0,1000),created_by:ctx.userId,status:"pending"};
  }else if(action==="update_zone"){
   const id=String(body.id||""),name=String(body.name||"").trim(),code=String(body.code||"").trim().toUpperCase();
   if(!/^[0-9a-f-]{36}$/i.test(id)||name.length<2||name.length>100||!/^[A-Z0-9-]{2,24}$/.test(code))return NextResponse.json({error:"Enter a valid zone name and code."},{status:400});
   url+="church_zones?id=eq."+encodeURIComponent(id);method="PATCH";payload={name,code,updated_at:new Date().toISOString()};
  }else if(action==="update_jumuia"){
   const id=String(body.id||""),name=String(body.name||"").trim(),code=String(body.code||"").trim().toUpperCase();
   const meetingPlace=String(body.meeting_place||"").trim(),meetingSchedule=String(body.meeting_schedule||"").trim();
   if(!/^[0-9a-f-]{36}$/i.test(id)||name.length<2||name.length>120||!/^[A-Z0-9-]{2,32}$/.test(code)||meetingPlace.length>180||meetingSchedule.length>180)return NextResponse.json({error:"Enter valid Jumuiya details."},{status:400});
   url+="jumuia_communities?id=eq."+encodeURIComponent(id);method="PATCH";payload={name,code,meeting_place:meetingPlace,meeting_schedule:meetingSchedule,updated_at:new Date().toISOString()};
  }else if(action==="verify_zone"||action==="verify_jumuia"){
   const id=String(body.id||"");if(!/^[0-9a-f-]{36}$/i.test(id))return NextResponse.json({error:"Invalid record."},{status:400});
   if(action==="verify_jumuia"){
    const check=await fetch(ctx.url+"/rest/v1/jumuia_communities?select=zone_id&id=eq."+encodeURIComponent(id)+"&limit=1",{headers:ctx.headers,cache:"no-store"});
    const rows=check.ok?await check.json() as Array<{zone_id:string}>:[];
    if(!rows[0])return NextResponse.json({error:"Jumuiya not found."},{status:404});
    const zone=await fetch(ctx.url+"/rest/v1/church_zones?select=id,status&id=eq."+encodeURIComponent(rows[0].zone_id)+"&limit=1",{headers:ctx.headers,cache:"no-store"});
    const zones=zone.ok?await zone.json() as Array<{id:string;status:string}>:[];
    if(zones[0]?.status!=="verified")return NextResponse.json({error:"Verify the parent zone before verifying this Jumuiya."},{status:409});
   }
   url+=(action==="verify_zone"?"church_zones":"jumuia_communities")+"?id=eq."+encodeURIComponent(id);
   method="PATCH";payload={status:"verified",verified_at:new Date().toISOString(),verified_by:ctx.userId,updated_at:new Date().toISOString()};
  }else if(action==="create_family"){
   const jumuiaId=String(body.jumuia_id||""),familyName=String(body.family_name||"").trim();
   if(!/^[0-9a-f-]{36}$/i.test(jumuiaId)||familyName.length<2||familyName.length>120)return NextResponse.json({error:"Select a verified Jumuiya and enter a family name."},{status:400});
   const j=await fetch(ctx.url+"/rest/v1/jumuia_communities?select=id,status,zone_id&id=eq."+encodeURIComponent(jumuiaId)+"&limit=1",{headers:ctx.headers,cache:"no-store"});
   const js=j.ok?await j.json() as Array<{id:string;status:string;zone_id:string}>:[];
   if(js[0]?.status!=="verified")return NextResponse.json({error:"Families can only be created inside a verified Jumuiya."},{status:409});
   const zone=await fetch(ctx.url+"/rest/v1/church_zones?select=id,status&id=eq."+encodeURIComponent(js[0].zone_id)+"&limit=1",{headers:ctx.headers,cache:"no-store"});
   const zoneRows=zone.ok?await zone.json() as Array<{id:string;status:string}>:[];
   if(zoneRows[0]?.status!=="verified")return NextResponse.json({error:"The parent zone must remain verified before adding families."},{status:409});
   url+="church_families";payload={jumuia_id:jumuiaId,family_name:familyName,created_by:ctx.userId,status:"active"};
  }else if(action==="assign_member"){
   const userId=String(body.user_id||""),jumuiaId=String(body.jumuia_id||""),familyId=body.family_id?String(body.family_id):null,role=String(body.role||"member");
   if(!/^[0-9a-f-]{36}$/i.test(userId)||!/^[0-9a-f-]{36}$/i.test(jumuiaId)|| (familyId&&!/^[0-9a-f-]{36}$/i.test(familyId)))return NextResponse.json({error:"Select a valid member and community."},{status:400});
   const r=await fetch(ctx.url+"/rest/v1/rpc/admin_assign_community_member",{method:"POST",headers:{...ctx.headers,"Content-Type":"application/json"},body:JSON.stringify({p_user_id:userId,p_jumuia_id:jumuiaId,p_family_id:familyId,p_role:role}),cache:"no-store"});
   if(!r.ok)return NextResponse.json({error:"Assignment failed. Verify the Jumuiya, family and administrator permissions."},{status:403});
   return NextResponse.json({success:true,assignment_id:await r.json()},{status:201});
  }else return NextResponse.json({error:"Unsupported community administration action."},{status:400});
  const response=await fetch(url,{method,headers,body:JSON.stringify(payload),cache:"no-store"});
  if(!response.ok){const detail=await response.text();return NextResponse.json({error:detail.slice(0,300)||"Unable to save this community record."},{status:response.status===409?409:403});}
  return NextResponse.json({success:true,record:await response.json()},{status:201});
 }catch{return NextResponse.json({error:"Unable to process community administration request."},{status:400});}
}
