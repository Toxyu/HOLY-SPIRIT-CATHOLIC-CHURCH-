import {NextRequest,NextResponse} from "next/server";
export async function POST(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const access=request.cookies.get("church_access_token")?.value;const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!access||!url||!key)return NextResponse.json({error:"Sign in is required."},{status:401});
 const {id}=await params;if(!/^[0-9a-f-]{36}$/i.test(id))return NextResponse.json({error:"Invalid resource."},{status:400});
 try{const body=await request.json();const userId=typeof body.user_id==="string"?body.user_id:"";const reference=typeof body.payment_reference==="string"?body.payment_reference.trim():"";
  if(!/^[0-9a-f-]{36}$/i.test(userId)||reference.length<4||reference.length>120)return NextResponse.json({error:"Enter a valid member ID and verified payment reference."},{status:400});
  const base=url.endsWith("/")?url.slice(0,-1):url;const userResponse=await fetch(base+"/auth/v1/user",{headers:{apikey:key,Authorization:"Bearer "+access},cache:"no-store"});
  if(!userResponse.ok)return NextResponse.json({error:"Your session has expired."},{status:401});const user=await userResponse.json();
  const resourceCheck=await fetch(base+"/rest/v1/faith_resources?select=id,published,expires_at,archived_at&id=eq."+id+"&limit=1",{headers:{apikey:key,Authorization:"Bearer "+access},cache:"no-store"});if(!resourceCheck.ok)return NextResponse.json({error:"Unable to verify resource."},{status:502});const resourceRows=await resourceCheck.json();const resource=resourceRows[0];if(!resource||!resource.published||resource.archived_at||(resource.expires_at&&Date.parse(resource.expires_at)<=Date.now()))return NextResponse.json({error:"This resource is no longer available for new access grants."},{status:410});
  const response=await fetch(base+"/rest/v1/resource_entitlements",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+access,"Content-Type":"application/json",Prefer:"return=representation"},body:JSON.stringify({resource_id:id,user_id:userId,payment_reference:reference,granted_by:user.id}),cache:"no-store"});
  if(!response.ok)return NextResponse.json({error:"Access was not granted. Confirm the resource, member and unique verified payment reference."},{status:403});
  return NextResponse.json({entitlement:(await response.json())[0]},{status:201});
 }catch{return NextResponse.json({error:"Unable to grant resource access."},{status:400})}
}
