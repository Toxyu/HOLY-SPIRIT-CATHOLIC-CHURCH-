import {NextRequest,NextResponse} from "next/server";
import {randomUUID} from "node:crypto";
export const runtime="nodejs";
const allowed=new Set(["image/jpeg","image/png","image/webp","image/gif","video/mp4","video/webm","video/quicktime","application/pdf"]);
export async function POST(request:NextRequest){
 const token=request.cookies.get("church_access_token")?.value,url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!token||!url||!key)return NextResponse.json({error:"Sign in is required."},{status:401});
 const base=url.replace(/\/$/,""),headers={apikey:key,Authorization:"Bearer "+token};
 const userResponse=await fetch(base+"/auth/v1/user",{headers,cache:"no-store"});if(!userResponse.ok)return NextResponse.json({error:"Your session has expired."},{status:401});
 const user=await userResponse.json();
 const roleResponse=await fetch(base+"/rest/v1/staff_roles?select=role&user_id=eq."+encodeURIComponent(user.id),{headers,cache:"no-store"});
 const roles=roleResponse.ok?await roleResponse.json():[];
 const isAdmin=user.id==="981ec737-0851-48fa-89c6-f26a9792af1f"||roles.some((r:{role:string})=>r.role==="admin");
 const membership=await fetch(base+"/rest/v1/group_memberships?select=group_slug,membership_role&membership_role=in.(coordinator,moderator,leader)&status=eq.active&user_id=eq."+encodeURIComponent(user.id),{headers,cache:"no-store"});
 const managed=membership.ok?await membership.json() as Array<{group_slug:string}>:[];
 if(!isAdmin&&!managed.length)return NextResponse.json({error:"An active group leader or administrator role is required."},{status:403});
 try{
  const body=await request.json(),name=typeof body.file_name==="string"?body.file_name:"",mime=typeof body.mime_type==="string"?body.mime_type:"",size=Number(body.size);
  const max=mime.startsWith("video/")?100*1024*1024:mime==="application/pdf"?20*1024*1024:15*1024*1024;
  if(!allowed.has(mime)||!name||name.length>180||!Number.isSafeInteger(size)||size<1||size>max)return NextResponse.json({error:"Unsupported file or file size."},{status:400});
  const safe=name.replace(/[^a-zA-Z0-9._-]/g,"-").slice(-90),path=user.id+"/"+randomUUID()+"-"+safe,encoded=path.split("/").map((part:string)=>encodeURIComponent(part)).join("/");
  const signed=await fetch(base+"/storage/v1/object/upload/sign/church-media/"+encoded,{method:"POST",headers:{...headers,"x-upsert":"false"},cache:"no-store"});
  if(!signed.ok)return NextResponse.json({error:"Could not authorise a secure media upload."},{status:502});
  const data=await signed.json();if(typeof data.token!=="string")return NextResponse.json({error:"Storage did not return an upload token."},{status:502});
  return NextResponse.json({path,token:data.token,upload_url:base+"/storage/v1/object/upload/sign/church-media/"+encoded+"?token="+encodeURIComponent(data.token)},{headers:{"Cache-Control":"no-store"}});
 }catch{return NextResponse.json({error:"Unable to prepare this upload."},{status:400});}
}
