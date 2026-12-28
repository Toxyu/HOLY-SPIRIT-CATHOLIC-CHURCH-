import {NextRequest,NextResponse} from "next/server";
import {randomUUID} from "node:crypto";
export const runtime="nodejs";
const groups=["cwa","cma","mym","ysc","youth"];
const types=["blog","gallery","video","story","activity","document"];
const allowed=new Set(["image/jpeg","image/png","image/webp","image/gif","video/mp4","video/webm","video/quicktime","application/pdf"]);
async function context(request:NextRequest){
 const token=request.cookies.get("church_access_token")?.value,url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!token||!url||!key)return null;
 const base=url.replace(/\/$/,""),headers={apikey:key,Authorization:"Bearer "+token};
 const userResponse=await fetch(base+"/auth/v1/user",{headers,cache:"no-store"});if(!userResponse.ok)return null;
 const user=await userResponse.json();
 const roleResponse=await fetch(base+"/rest/v1/staff_roles?select=role&user_id=eq."+user.id,{headers,cache:"no-store"});
 const roles=roleResponse.ok?await roleResponse.json():[];
 if(!roles.some((r:{role:string})=>r.role==="admin"))return null;
 return {base,key,token,user};
}
export async function GET(request:NextRequest){
 const ctx=await context(request);if(!ctx)return NextResponse.json({error:"Master administrator access is required."},{status:403});
 const r=await fetch(ctx.base+"/rest/v1/church_media_posts?select=*&order=created_at.desc&limit=300",{headers:{apikey:ctx.key,Authorization:"Bearer "+ctx.token},cache:"no-store"});
 if(!r.ok)return NextResponse.json({error:"Unable to load the media library."},{status:502});
 const rows=await r.json();
 const signedRows=await Promise.all(rows.map(async(post:{media?:{path:string;url?:string;mime_type:string;file_name:string;size:number}[]})=>{
  const media=await Promise.all((Array.isArray(post.media)?post.media:[]).map(async(item)=>{
   if(!item?.path||typeof item.path!=="string"||item.path.includes(".."))return null;
   const encoded=item.path.split("/").map(part=>encodeURIComponent(part)).join("/");
   const signed=await fetch(ctx.base+"/storage/v1/object/sign/church-media/"+encoded,{method:"POST",headers:{apikey:ctx.key,Authorization:"Bearer "+ctx.token,"Content-Type":"application/json"},body:JSON.stringify({expiresIn:3600}),cache:"no-store"});
   if(!signed.ok)return null;
   const data=await signed.json(),signedPath=data.signedURL||data.signedUrl;
   if(typeof signedPath!=="string")return null;
   const signedUrl=signedPath.startsWith("http")?signedPath:ctx.base+"/storage/v1"+(signedPath.startsWith("/")?signedPath:"/"+signedPath);
   return {...item,url:signedUrl};
  }));
  return {...post,media:media.filter(Boolean)};
 }));
 return NextResponse.json(signedRows,{headers:{"Cache-Control":"private, no-store"}});
}
export async function POST(request:NextRequest){
 const ctx=await context(request);if(!ctx)return NextResponse.json({error:"Master administrator access is required."},{status:403});
 const uploaded:string[]=[];
 try{
  const form=await request.formData(),title=String(form.get("title")||"").trim(),excerpt=String(form.get("excerpt")||"").trim(),body=String(form.get("body")||"").trim(),postType=String(form.get("post_type")||"story"),category=String(form.get("category")||"Community"),group=String(form.get("group_slug")||"")||null;
  const starts=String(form.get("event_starts_at")||""),ends=String(form.get("event_ends_at")||""),publishAt=String(form.get("publish_at")||""),expires=String(form.get("expires_at")||""),published=String(form.get("published")||"true")==="true";
  const files=form.getAll("files").filter((f):f is File=>f instanceof File&&f.size>0);
  const maxVideo=100*1024*1024,maxImage=15*1024*1024,maxPdf=20*1024*1024;
  if(title.length<3||title.length>180||excerpt.length>1200||body.length>30000||!types.includes(postType)||(group&&!groups.includes(group))||!category||files.length>8||(postType==="video"&&!files.some(f=>f.type.startsWith("video/")))||(postType==="document"&&!files.some(f=>f.type==="application/pdf"))||(files.some(f=>!allowed.has(f.type)||f.size>(f.type.startsWith("video/")?maxVideo:f.type==="application/pdf"?maxPdf:maxImage))))return NextResponse.json({error:"Check the post details and media. Add up to 8 supported images/videos; videos max 100 MB and images max 15 MB each."},{status:400});
  const startDate=starts?new Date(starts):null,endDate=ends?new Date(ends):null,pubDate=publishAt?new Date(publishAt):null,expiry=expires?new Date(expires):null;
  if((startDate&&!Number.isFinite(startDate.getTime()))||(endDate&&(!Number.isFinite(endDate.getTime())||(startDate&&endDate<=startDate)))||(pubDate&&!Number.isFinite(pubDate.getTime()))||(expiry&&(!Number.isFinite(expiry.getTime())||expiry.getTime()<=(pubDate?.getTime()??Date.now()))))return NextResponse.json({error:"One or more dates are invalid. Activity end must follow its start and expiry must follow publication."},{status:400});
  const media=[];
  for(const file of files){
   if(file.type==="application/pdf"){const signature=new TextDecoder().decode(await file.slice(0,5).arrayBuffer());if(signature!=="%PDF-")throw new Error("A selected document is not a valid PDF.");}
   const path= randomUUID()+"-"+file.name.replace(/[^a-zA-Z0-9._-]/g,"-").slice(-90);
   const upload=await fetch(ctx.base+"/storage/v1/object/church-media/"+path,{method:"POST",headers:{apikey:ctx.key,Authorization:"Bearer "+ctx.token,"Content-Type":file.type,"x-upsert":"false"},body:file,cache:"no-store"});
   if(!upload.ok)throw new Error("A media file could not be uploaded. Check file format and administrator storage access.");
   uploaded.push(path);
   media.push({path,url:ctx.base+"/storage/v1/object/public/church-media/"+path,mime_type:file.type,file_name:file.name,size:file.size});
  }
  const payload={title,excerpt,body,post_type:postType,category,group_slug:group,media,event_starts_at:startDate?.toISOString()??null,event_ends_at:endDate?.toISOString()??null,published,published_at:published?(pubDate?.toISOString()??new Date().toISOString()):null,expires_at:expiry?.toISOString()??null,created_by:ctx.user.id};
  const saved=await fetch(ctx.base+"/rest/v1/church_media_posts",{method:"POST",headers:{apikey:ctx.key,Authorization:"Bearer "+ctx.token,"Content-Type":"application/json",Prefer:"return=representation"},body:JSON.stringify(payload),cache:"no-store"});
  if(!saved.ok)throw new Error("Media uploaded but the post could not be saved. Uploaded files are being rolled back.");
  return NextResponse.json({post:(await saved.json())[0]},{status:201});
 }catch(e){
  if(uploaded.length)await fetch(ctx.base+"/storage/v1/object/church-media",{method:"DELETE",headers:{apikey:ctx.key,Authorization:"Bearer "+ctx.token,"Content-Type":"application/json"},body:JSON.stringify({prefixes:uploaded}),cache:"no-store"}).catch(()=>undefined);
  return NextResponse.json({error:e instanceof Error?e.message:"Unable to publish this post."},{status:400});
 }
}
