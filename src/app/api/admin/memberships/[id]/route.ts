import {NextRequest,NextResponse} from "next/server";
export async function PATCH(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const access=request.cookies.get("church_access_token")?.value;const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!access||!url||!key)return NextResponse.json({error:"Sign in is required."},{status:401});
 const {id}=await params;if(!/^[0-9a-f-]{36}$/i.test(id))return NextResponse.json({error:"Invalid membership request."},{status:400});
 try{const body=await request.json();const status=body.status;const role=body.membership_role;
  if(!["active","suspended","pending"].includes(status)||!["member","coordinator"].includes(role))return NextResponse.json({error:"Invalid membership status."},{status:400});
  const response=await fetch(`${url}/rest/v1/group_memberships?id=eq.${id}`,{method:"PATCH",headers:{apikey:key,Authorization:`Bearer ${access}`,"Content-Type":"application/json",Prefer:"return=representation"},body:JSON.stringify({status,membership_role:role}),cache:"no-store"});
  if(!response.ok)return NextResponse.json({error:"You do not have permission to update this membership."},{status:403});
  const rows=await response.json();if(!rows.length)return NextResponse.json({error:"Membership not found or not accessible."},{status:404});
  return NextResponse.json({membership:rows[0]});
 }catch{return NextResponse.json({error:"Unable to update membership."},{status:400})}
}
