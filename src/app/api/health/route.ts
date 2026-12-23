import {NextResponse} from "next/server";
export const dynamic="force-dynamic";
export async function GET(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!url||!key)return NextResponse.json({status:"degraded",database:"not_configured"},{status:503,headers:{"Cache-Control":"no-store"}});
 try{
  const base=url.endsWith("/")?url.slice(0,-1):url;
  const response=await fetch(base+"/rest/v1/church_groups?select=slug&limit=1",{headers:{apikey:key,Authorization:"Bearer "+key},cache:"no-store"});
  if(!response.ok)return NextResponse.json({status:"degraded",database:"unavailable"},{status:503,headers:{"Cache-Control":"no-store"}});
  return NextResponse.json({status:"ok",database:"connected"},{headers:{"Cache-Control":"no-store"}});
 }catch{return NextResponse.json({status:"degraded",database:"unavailable"},{status:503,headers:{"Cache-Control":"no-store"}})}
}
