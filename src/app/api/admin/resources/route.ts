import {NextRequest,NextResponse} from "next/server";
import {randomUUID} from "node:crypto";
export const runtime="nodejs";

export async function GET(request:NextRequest){
 const access=request.cookies.get("church_access_token")?.value,url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!access||!url||!key)return NextResponse.json({error:"Sign in is required."},{status:401});
 const base=url.endsWith("/")?url.slice(0,-1):url;
 const response=await fetch(base+"/rest/v1/faith_resources?select=id,title,description,resource_type,price_kes,requires_payment,published,published_at,created_at,updated_at,expires_at,archived_at,audience_scope,audience_group_slug,audience_zone_id,audience_jumuia_id&order=created_at.desc&limit=300",{headers:{apikey:key,Authorization:"Bearer "+access},cache:"no-store"});
 if(!response.ok)return NextResponse.json({error:"You do not have permission to view managed resources."},{status:403});
 return NextResponse.json(await response.json(),{headers:{"Cache-Control":"private, no-store"}});
}

export async function POST(request:NextRequest){
 const access=request.cookies.get("church_access_token")?.value;
 const configuredUrl=process.env.NEXT_PUBLIC_SUPABASE_URL;
 const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!access||!configuredUrl||!key)return NextResponse.json({error:"Sign in is required."},{status:401});
 const base=configuredUrl.endsWith("/")?configuredUrl.slice(0,-1):configuredUrl;
 let storagePath="";
 try{
  const form=await request.formData();
  const file=form.get("file");
  const title=String(form.get("title")||"").trim();
  const description=String(form.get("description")||"").trim();
  const type=String(form.get("resource_type")||"document").trim();
  const price=Number(form.get("price_kes")||0);
  const expiresRaw=String(form.get("expires_at")||"");
  const publishRaw=String(form.get("publish_at")||"");
  const audienceScope=String(form.get("audience_scope")||"parish");
  const audienceGroup=String(form.get("audience_group_slug")||"").trim().toLowerCase();
  const audienceZone=String(form.get("audience_zone_id")||"").trim();
  const audienceJumuia=String(form.get("audience_jumuia_id")||"").trim();
  const expires=expiresRaw?new Date(expiresRaw):null;
  const publishAt=publishRaw?new Date(publishRaw):null;
  const fixedPrice=["mass readings","pamphlets","mass songs"].includes(type.toLowerCase());
  if(!(file instanceof File)||file.type!=="application/pdf"||file.size<1||file.size>4*1024*1024||title.length<3||title.length>160||description.length<10||description.length>2000||type.length<2||type.length>60||!Number.isInteger(price)||price<0||price>100000||(fixedPrice&&price!==0&&price!==20)||(publishAt&&(!Number.isFinite(publishAt.getTime())||publishAt.getTime()<=Date.now()))||(expires&&(!Number.isFinite(expires.getTime())||expires.getTime()<=(publishAt?.getTime()??Date.now())))){
   return NextResponse.json({error:fixedPrice?"Mass Readings, Pamphlets and Mass Songs must be free or priced at KES 20.":"Upload a valid PDF up to 4 MB and provide a title, a description of at least 10 characters, a valid price and optional future expiry."},{status:400});
  }
  const validGroups=["cwa","cma","mym","ysc","pmc","youth"];
  if(!["parish","group","zone","jumuia"].includes(audienceScope)||
    (audienceScope==="group"&&!validGroups.includes(audienceGroup))||
    (audienceScope==="zone"&&!/^[0-9a-f-]{36}$/i.test(audienceZone))||
    (audienceScope==="jumuia"&&!/^[0-9a-f-]{36}$/i.test(audienceJumuia))||
    (audienceScope!=="group"&&audienceGroup)||(audienceScope!=="zone"&&audienceZone)||(audienceScope!=="jumuia"&&audienceJumuia)){
    return NextResponse.json({error:"Choose one valid publication audience and its matching group, zone or Jumuiya."},{status:400});
  }
  const signature=new TextDecoder().decode(await file.slice(0,5).arrayBuffer());
  if(signature!=="%PDF-")return NextResponse.json({error:"The uploaded file is not a valid PDF document."},{status:400});
  const userResponse=await fetch(base+"/auth/v1/user",{headers:{apikey:key,Authorization:"Bearer "+access},cache:"no-store"});
  if(!userResponse.ok)return NextResponse.json({error:"Your session has expired."},{status:401});
  const user=await userResponse.json();
  if(audienceScope==="zone"){
   const target=await fetch(base+"/rest/v1/church_zones?select=id&id=eq."+audienceZone+"&status=eq.verified",{headers:{apikey:key,Authorization:"Bearer "+access},cache:"no-store"});
   if(!target.ok||(await target.json()).length!==1)return NextResponse.json({error:"Select a verified church zone."},{status:400});
  }
  if(audienceScope==="jumuia"){
   const target=await fetch(base+"/rest/v1/jumuia_communities?select=id&id=eq."+audienceJumuia+"&status=eq.verified",{headers:{apikey:key,Authorization:"Bearer "+access},cache:"no-store"});
   if(!target.ok||(await target.json()).length!==1)return NextResponse.json({error:"Select a verified Jumuiya."},{status:400});
  }
  storagePath=randomUUID()+".pdf";
  const uploadResponse=await fetch(base+"/storage/v1/object/faith-resources/"+storagePath,{method:"POST",headers:{apikey:key,Authorization:"Bearer "+access,"Content-Type":"application/pdf","x-upsert":"false"},body:file,cache:"no-store"});
  if(!uploadResponse.ok)return NextResponse.json({error:"The PDF could not be uploaded. Check administrator access and try again."},{status:403});
  const metadataResponse=await fetch(base+"/rest/v1/faith_resources",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+access,"Content-Type":"application/json",Prefer:"return=representation"},body:JSON.stringify({title,description,resource_type:type,price_kes:price,storage_path:storagePath,requires_payment:price>0,published:true,published_at:publishAt?.toISOString()??new Date().toISOString(),created_by:user.id,expires_at:expires?.toISOString()??null,audience_scope:audienceScope,audience_group_slug:audienceScope==="group"?audienceGroup:null,audience_zone_id:audienceScope==="zone"?audienceZone:null,audience_jumuia_id:audienceScope==="jumuia"?audienceJumuia:null}),cache:"no-store"});
  if(!metadataResponse.ok){
   await fetch(base+"/storage/v1/object/faith-resources/"+storagePath,{method:"DELETE",headers:{apikey:key,Authorization:"Bearer "+access},cache:"no-store"}).catch(()=>undefined);
   return NextResponse.json({error:"PDF uploaded but its publication record could not be saved. The file upload was rolled back."},{status:403});
  }
  return NextResponse.json({resource:(await metadataResponse.json())[0]},{status:201});
 }catch{return NextResponse.json({error:"Unable to publish this PDF resource."},{status:400});}
}
