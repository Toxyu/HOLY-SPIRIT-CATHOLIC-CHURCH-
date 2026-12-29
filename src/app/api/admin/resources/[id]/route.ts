import {NextRequest,NextResponse} from "next/server";
import {randomUUID} from "node:crypto";
export const runtime="nodejs";

async function context(request:NextRequest){
 const token=request.cookies.get("church_access_token")?.value,url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!token||!url||!key)return null;
 const base=url.replace(/\/$/,""),headers={apikey:key,Authorization:"Bearer "+token};
 const user=await fetch(base+"/auth/v1/user",{headers,cache:"no-store"});if(!user.ok)return null;
 const role=await fetch(base+"/rest/v1/staff_roles?select=role&user_id=eq."+encodeURIComponent((await user.json()).id),{headers,cache:"no-store"});
 const roles=role.ok?await role.json():[];
 if(!roles.some((item:{role:string})=>item.role==="admin"))return null;
 return {base,key,token,headers};
}

export async function PATCH(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const ctx=await context(request);if(!ctx)return NextResponse.json({error:"Administrator access is required."},{status:403});
 const {id}=await params;if(!/^[0-9a-f-]{36}$/i.test(id))return NextResponse.json({error:"Invalid PDF resource."},{status:400});
 const read=await fetch(ctx.base+"/rest/v1/faith_resources?select=id,title,description,resource_type,price_kes,storage_path,requires_payment,published,published_at,expires_at,archived_at,audience_scope,audience_group_slug,audience_zone_id,audience_jumuia_id&id=eq."+id,{headers:ctx.headers,cache:"no-store"});
 if(!read.ok)return NextResponse.json({error:"Unable to load this PDF record."},{status:502});
 const current=(await read.json())[0];if(!current)return NextResponse.json({error:"PDF resource not found."},{status:404});
 let newPath:string|undefined;
 try{
  const form=await request.formData();
  const title=String(form.get("title")??current.title).trim();
  const description=String(form.get("description")??current.description??"").trim();
  const type=String(form.get("resource_type")??current.resource_type??"document").trim();
  const price=Number(form.get("price_kes")??current.price_kes);
  const file=form.get("file");
  const publishRaw=String(form.get("publish_at")??"");
  const expiresRaw=String(form.get("expires_at")??"");
  const audienceScope=String(form.get("audience_scope")??current.audience_scope??"parish");
  const audienceGroup=String(form.get("audience_group_slug")??current.audience_group_slug??"").trim().toLowerCase();
  const audienceZone=String(form.get("audience_zone_id")??current.audience_zone_id??"").trim();
  const audienceJumuia=String(form.get("audience_jumuia_id")??current.audience_jumuia_id??"").trim();
  const publishAt=publishRaw?new Date(publishRaw):null;
  const expires=expiresRaw?new Date(expiresRaw):null;
  const fixedPrice=["mass readings","pamphlets","mass songs"].includes(type.toLowerCase());
  if(title.length<3||title.length>160||description.length<10||description.length>2000||type.length<2||type.length>60||!Number.isInteger(price)||price<0||price>100000||(fixedPrice&&price!==0&&price!==20)||(publishAt&&!Number.isFinite(publishAt.getTime()))||(expires&&(!Number.isFinite(expires.getTime())||expires.getTime()<=(publishAt?.getTime()??Date.now())))){
   return NextResponse.json({error:fixedPrice?"Mass Readings, Pamphlets and Mass Songs must remain free or KES 20.":"Check the PDF title, description (at least 10 characters), price and publication dates."},{status:400});
  }
  const validGroups=["cwa","cma","mym","ysc","pmc","youth"];
  if(!["parish","group","zone","jumuia"].includes(audienceScope)||
    (audienceScope==="group"&&!validGroups.includes(audienceGroup))||
    (audienceScope==="zone"&&!/^[0-9a-f-]{36}$/i.test(audienceZone))||
    (audienceScope==="jumuia"&&!/^[0-9a-f-]{36}$/i.test(audienceJumuia))||
    (audienceScope!=="group"&&audienceGroup)||(audienceScope!=="zone"&&audienceZone)||(audienceScope!=="jumuia"&&audienceJumuia)){
    return NextResponse.json({error:"Choose one valid publication audience and its matching group, zone or Jumuiya."},{status:400});
  }
  if(audienceScope==="zone"){
   const target=await fetch(ctx.base+"/rest/v1/church_zones?select=id&id=eq."+audienceZone+"&status=eq.verified",{headers:ctx.headers,cache:"no-store"});
   if(!target.ok||(await target.json()).length!==1)return NextResponse.json({error:"Select a verified church zone."},{status:400});
  }
  if(audienceScope==="jumuia"){
   const target=await fetch(ctx.base+"/rest/v1/jumuia_communities?select=id&id=eq."+audienceJumuia+"&status=eq.verified",{headers:ctx.headers,cache:"no-store"});
   if(!target.ok||(await target.json()).length!==1)return NextResponse.json({error:"Select a verified Jumuiya."},{status:400});
  }
  const patch:Record<string,unknown>={title,description,resource_type:type,price_kes:price,requires_payment:price>0};
  patch.audience_scope=audienceScope;
  patch.audience_group_slug=audienceScope==="group"?audienceGroup:null;
  patch.audience_zone_id=audienceScope==="zone"?audienceZone:null;
  patch.audience_jumuia_id=audienceScope==="jumuia"?audienceJumuia:null;
  if(form.has("publish_at"))patch.published_at=publishAt?.toISOString()??null;
  if(form.has("expires_at"))patch.expires_at=expires?.toISOString()??null;
  if(file instanceof File&&file.size>0){
   if(file.type!=="application/pdf"||file.size>4*1024*1024)return NextResponse.json({error:"Replacement must be a PDF up to 4 MB."},{status:400});
   if(new TextDecoder().decode(await file.slice(0,5).arrayBuffer())!=="%PDF-")return NextResponse.json({error:"The replacement file is not a valid PDF."},{status:400});
   newPath=randomUUID()+".pdf";
   const upload=await fetch(ctx.base+"/storage/v1/object/faith-resources/"+newPath,{method:"POST",headers:{...ctx.headers,"Content-Type":"application/pdf","x-upsert":"false"},body:file,cache:"no-store"});
   if(!upload.ok)return NextResponse.json({error:"The replacement PDF could not be uploaded."},{status:403});
   patch.storage_path=newPath;
  }
  const updated=await fetch(ctx.base+"/rest/v1/faith_resources?id=eq."+id,{method:"PATCH",headers:{...ctx.headers,"Content-Type":"application/json",Prefer:"return=representation"},body:JSON.stringify(patch),cache:"no-store"});
  if(!updated.ok){if(newPath)await fetch(ctx.base+"/storage/v1/object/faith-resources/"+newPath,{method:"DELETE",headers:ctx.headers,cache:"no-store"}).catch(()=>undefined);return NextResponse.json({error:"PDF details could not be saved. Any replacement upload was rolled back."},{status:403});}
  const resource=(await updated.json())[0];
  if(newPath&&current.storage_path)await fetch(ctx.base+"/storage/v1/object/faith-resources/"+encodeURIComponent(current.storage_path),{method:"DELETE",headers:ctx.headers,cache:"no-store"}).catch(()=>undefined);
  return NextResponse.json({resource});
 }catch{return NextResponse.json({error:"Unable to update this PDF resource."},{status:400});}
}

export async function DELETE(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const ctx=await context(request);if(!ctx)return NextResponse.json({error:"Administrator access is required."},{status:403});
 const {id}=await params;if(!/^[0-9a-f-]{36}$/i.test(id))return NextResponse.json({error:"Invalid PDF resource."},{status:400});
 const read=await fetch(ctx.base+"/rest/v1/faith_resources?select=id,storage_path&id=eq."+id,{headers:ctx.headers,cache:"no-store"});
 if(!read.ok)return NextResponse.json({error:"Unable to load the PDF record."},{status:502});
 const rows=await read.json();if(!rows.length)return NextResponse.json({error:"PDF resource not found."},{status:404});
 const archived=await fetch(ctx.base+"/rest/v1/faith_resources?id=eq."+id,{method:"PATCH",headers:{...ctx.headers,"Content-Type":"application/json",Prefer:"return=representation"},body:JSON.stringify({published:false,archived_at:new Date().toISOString(),storage_path:null}),cache:"no-store"});
 if(!archived.ok)return NextResponse.json({error:"PDF could not be removed from publication."},{status:403});
 const path=rows[0].storage_path;
 if(path){const storage=await fetch(ctx.base+"/storage/v1/object/faith-resources/"+encodeURIComponent(path),{method:"DELETE",headers:ctx.headers,cache:"no-store"});if(!storage.ok)return NextResponse.json({success:true,warning:"The PDF is unpublished and archived, but its stored file needs administrator cleanup."});}
 return NextResponse.json({success:true,archived:true});
}
