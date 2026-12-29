import {NextRequest,NextResponse} from "next/server";
import {canAccessResourceAudience,getResourceAudienceAccess} from "@/lib/resource-audience";
export async function GET(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;if(!/^[0-9a-f-]{36}$/i.test(id))return NextResponse.json({error:"Invalid resource."},{status:400});
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;const access=request.cookies.get("church_access_token")?.value;
 if(!url||!key)return NextResponse.json({error:"Resource service is not configured."},{status:503});
 const base=url.endsWith("/")?url.slice(0,-1):url;const headers:Record<string,string>={apikey:key};if(access)headers.Authorization="Bearer "+access;
 try{
  const resourceResponse=await fetch(base+"/rest/v1/faith_resources?select=id,title,storage_path,requires_payment,published,expires_at,archived_at,audience_scope,audience_group_slug,audience_zone_id,audience_jumuia_id&id=eq."+id+"&limit=1",{headers,cache:"no-store"});
  if(!resourceResponse.ok)return NextResponse.json({error:"Unable to retrieve this resource."},{status:502});
  const rows=await resourceResponse.json();const resource=rows[0];
  if(!resource||!resource.published||resource.archived_at||(resource.expires_at&&Date.parse(resource.expires_at)<=Date.now())||!resource.storage_path)return NextResponse.json({error:"This resource is not currently available."},{status:404});
  const audience=await getResourceAudienceAccess(base,key,access);
  if(!canAccessResourceAudience(resource,audience))return NextResponse.json({error:"This PDF is reserved for its assigned church group, zone or Jumuiya."},{status:403});
  if(resource.requires_payment){
   if(!access)return NextResponse.json({error:"Sign in and complete the required payment before downloading."},{status:401});
   const entitlementResponse=await fetch(base+"/rest/v1/resource_entitlements?select=id&resource_id=eq."+id+"&limit=1",{headers:{apikey:key,Authorization:"Bearer "+access},cache:"no-store"});
   if(!entitlementResponse.ok)return NextResponse.json({error:"Unable to verify resource access."},{status:502});
   const entitlements=await entitlementResponse.json();if(!entitlements.length)return NextResponse.json({error:"Payment has not been verified for this resource."},{status:403});
  }
  const signResponse=await fetch(base+"/storage/v1/object/sign/faith-resources/"+encodeURIComponent(resource.storage_path),{method:"POST",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify({expiresIn:60}),cache:"no-store"});
  if(!signResponse.ok)return NextResponse.json({error:"A secure download link could not be created."},{status:403});
  const signed=await signResponse.json();const signedPath=signed.signedURL||signed.signedUrl;
  if(typeof signedPath!=="string")return NextResponse.json({error:"A secure download link could not be created."},{status:502});
  const downloadUrl=signedPath.startsWith("http")?signedPath:base+"/storage/v1"+(signedPath.startsWith("/")?signedPath:"/"+signedPath);
  return NextResponse.redirect(downloadUrl,302);
 }catch{return NextResponse.json({error:"The download service is temporarily unavailable."},{status:503})}
}
