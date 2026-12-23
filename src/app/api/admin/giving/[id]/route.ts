import {NextRequest,NextResponse} from "next/server";
export async function PATCH(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const access=request.cookies.get("church_access_token")?.value;const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!access||!url||!key)return NextResponse.json({error:"Sign in is required."},{status:401});
 const {id}=await params;if(!/^[0-9a-f-]{36}$/i.test(id))return NextResponse.json({error:"Invalid giving record."},{status:400});
 try{const body=await request.json();const status=body.status;const reference=typeof body.provider_reference==="string"?body.provider_reference.trim():"";
  if(!["confirmed","failed","cancelled"].includes(status)||(status==="confirmed"&&(reference.length<4||reference.length>120)))return NextResponse.json({error:"A valid verified payment reference is required to confirm a contribution."},{status:400});
  const base=url.endsWith("/")?url.slice(0,-1):url;const payload=status==="confirmed"?{status,provider_reference:reference,confirmed_at:new Date().toISOString()}:{status,provider_reference:null,confirmed_at:null};
  const response=await fetch(base+"/rest/v1/giving_intents?id=eq."+id,{method:"PATCH",headers:{apikey:key,Authorization:"Bearer "+access,"Content-Type":"application/json",Prefer:"return=representation"},body:JSON.stringify(payload),cache:"no-store"});
  if(!response.ok)return NextResponse.json({error:"Only authorised finance staff can reconcile this contribution."},{status:403});
  const rows=await response.json();if(!rows.length)return NextResponse.json({error:"Giving record not found."},{status:404});
  return NextResponse.json({intent:rows[0]});
 }catch{return NextResponse.json({error:"Unable to reconcile this contribution."},{status:400})}
}
