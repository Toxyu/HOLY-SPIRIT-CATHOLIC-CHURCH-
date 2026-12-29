import {NextRequest,NextResponse} from "next/server";
export const runtime="nodejs";
const groups=["cwa","cma","mym","ysc","pmc","youth"];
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
 const isRoot=user.id==="981ec737-0851-48fa-89c6-f26a9792af1f",isAdmin=isRoot||roles.some((r:{role:string})=>r.role==="admin");
 const membership=await fetch(base+"/rest/v1/group_memberships?select=group_slug,membership_role&membership_role=in.(coordinator,moderator,leader)&status=eq.active&user_id=eq."+encodeURIComponent(user.id),{headers,cache:"no-store"});
 const assigned=membership.ok?await membership.json() as Array<{group_slug:string}>:[];
 const managedGroups=[...new Set(assigned.map(row=>row.group_slug).filter(Boolean))];
 if(!isAdmin&&!managedGroups.length)return null;
 return {base,key,token,user,isAdmin,managedGroups};
}
export async function GET(request:NextRequest){
 const ctx=await context(request);if(!ctx)return NextResponse.json({error:"Master administrator access is required."},{status:403});
 const filter=!ctx.isAdmin?(ctx.managedGroups.length?"&group_slug=in.("+ctx.managedGroups.join(",")+")":"&id=eq.00000000-0000-0000-0000-000000000000"):"";
 const r=await fetch(ctx.base+"/rest/v1/church_media_posts?select=*&order=created_at.desc&limit=300"+filter,{headers:{apikey:ctx.key,Authorization:"Bearer "+ctx.token},cache:"no-store"});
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
  const body=await request.json(),title=typeof body.title==="string"?body.title.trim():"",excerpt=typeof body.excerpt==="string"?body.excerpt.trim():"",content=typeof body.body==="string"?body.body.trim():"",postType=String(body.post_type||"story"),category=String(body.category||"Community").trim(),group=body.group_slug||null;
  const starts=body.event_starts_at?new Date(body.event_starts_at):null,ends=body.event_ends_at?new Date(body.event_ends_at):null,pubDate=body.publish_at?new Date(body.publish_at):null,expiry=body.expires_at?new Date(body.expires_at):null;
  const published=body.published!==false,files=Array.isArray(body.media)?body.media:[];
  const maxVideo=100*1024*1024,maxImage=15*1024*1024,maxPdf=20*1024*1024;
  const validFiles=files.every((file:{path?:unknown;mime_type?:unknown;file_name?:unknown;size?:unknown})=>{
   if(typeof file.path!=="string"||!file.path.startsWith(ctx.user.id+"/")||file.path.includes("..")||file.path.length>300||typeof file.file_name!=="string"||file.file_name.length>180||typeof file.mime_type!=="string"||!allowed.has(file.mime_type)||!Number.isSafeInteger(file.size)||Number(file.size)<1)return false;
   const max=file.mime_type.startsWith("video/")?maxVideo:file.mime_type==="application/pdf"?maxPdf:maxImage;
   return Number(file.size)<=max;
  });
  if(title.length<3||title.length>180||excerpt.length>1200||content.length>30000||!types.includes(postType)||(group&&!groups.includes(group))||(!ctx.isAdmin&&(!group||!ctx.managedGroups.includes(group)))||category.length<2||category.length>80||files.length>8||!validFiles||(postType==="video"&&!files.some((f:{mime_type:string})=>f.mime_type.startsWith("video/")))||(postType==="document"&&!files.some((f:{mime_type:string})=>f.mime_type==="application/pdf")))return NextResponse.json({error:"Check the post details and media. Upload up to 8 supported files: images up to 15 MB, videos up to 100 MB and PDFs up to 20 MB."},{status:400});
  if((starts&&!Number.isFinite(starts.getTime()))||(ends&&(!Number.isFinite(ends.getTime())||(starts&&ends<=starts)))||(pubDate&&!Number.isFinite(pubDate.getTime()))||(expiry&&(!Number.isFinite(expiry.getTime())||expiry.getTime()<=(pubDate?.getTime()??Date.now()))))return NextResponse.json({error:"One or more dates are invalid. Activity end must follow its start and expiry must follow publication."},{status:400});
  const media=files.map((file:{path:string;mime_type:string;file_name:string;size:number})=>{uploaded.push(file.path);return {path:file.path,mime_type:file.mime_type,file_name:file.file_name,size:file.size};});
  const payload={title,excerpt,body:content,post_type:postType,category,group_slug:group,media,event_starts_at:starts?.toISOString()??null,event_ends_at:ends?.toISOString()??null,published,published_at:published?(pubDate?.toISOString()??new Date().toISOString()):null,expires_at:expiry?.toISOString()??null,created_by:ctx.user.id};
  const saved=await fetch(ctx.base+"/rest/v1/church_media_posts",{method:"POST",headers:{apikey:ctx.key,Authorization:"Bearer "+ctx.token,"Content-Type":"application/json",Prefer:"return=representation"},body:JSON.stringify(payload),cache:"no-store"});
  if(!saved.ok)throw new Error("Uploaded media could not be attached to the post. Uploaded files are being rolled back.");
  return NextResponse.json({post:(await saved.json())[0]},{status:201});
 }catch(e){
  if(uploaded.length)await fetch(ctx.base+"/storage/v1/object/church-media",{method:"DELETE",headers:{apikey:ctx.key,Authorization:"Bearer "+ctx.token,"Content-Type":"application/json"},body:JSON.stringify({prefixes:uploaded}),cache:"no-store"}).catch(()=>undefined);
  return NextResponse.json({error:e instanceof Error?e.message:"Unable to publish this post."},{status:400});
 }
}
