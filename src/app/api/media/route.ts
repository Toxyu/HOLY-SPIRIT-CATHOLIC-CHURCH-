import {NextRequest,NextResponse} from "next/server";
export async function GET(request:NextRequest){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!url||!key)return NextResponse.json({error:"Media service is not configured."},{status:503});
 const q=new URLSearchParams({select:"id,title,excerpt,body,post_type,group_slug,category,media,event_starts_at,event_ends_at,published_at,created_at,updated_at",published:"eq.true",archived_at:"is.null",or:"(expires_at.is.null,expires_at.gt."+new Date().toISOString()+")",order:"published_at.desc.nullslast",limit:"100"});
 const group=request.nextUrl.searchParams.get("group");if(group){if(!["cwa","cma","mym","ysc","pmc","youth"].includes(group))return NextResponse.json({error:"Invalid group."},{status:400});q.set("group_slug","eq."+group);}
 const category=request.nextUrl.searchParams.get("category");if(category){if(category.length>80||/[\\[\\](),]/.test(category))return NextResponse.json({error:"Invalid category."},{status:400});q.set("category","eq."+category);}
 const r=await fetch(url.replace(/\/$/,"")+"/rest/v1/church_media_posts?"+q,{headers:{apikey:key},cache:"no-store"});
 if(!r.ok)return NextResponse.json({error:"Unable to load church media."},{status:502});
 const rows=await r.json(),now=Date.now();
 const visible=rows.filter((x:{published_at:string|null})=>!x.published_at||Date.parse(x.published_at)<=now);
 const signedRows=await Promise.all(visible.map(async(post:{media?:{path:string;url?:string;mime_type:string;file_name:string;size:number}[]})=>{
  const media=await Promise.all((Array.isArray(post.media)?post.media:[]).map(async(item)=>{
   if(!item?.path||typeof item.path!=="string"||item.path.includes(".."))return null;
   const encoded=item.path.split("/").map(part=>encodeURIComponent(part)).join("/");
   const signed=await fetch(url.replace(/\/$/,"")+"/storage/v1/object/sign/church-media/"+encoded,{method:"POST",headers:{apikey:key,"Content-Type":"application/json"},body:JSON.stringify({expiresIn:3600}),cache:"no-store"});
   if(!signed.ok)return null;
   const data=await signed.json(),signedPath=data.signedURL||data.signedUrl;
   if(typeof signedPath!=="string")return null;
   const signedUrl=signedPath.startsWith("http")?signedPath:url.replace(/\/$/,"")+"/storage/v1"+(signedPath.startsWith("/")?signedPath:"/"+signedPath);
   return {...item,url:signedUrl};
  }));
  return {...post,media:media.filter(Boolean)};
 }));
 return NextResponse.json(signedRows,{headers:{"Cache-Control":"private, no-store"}});
}
