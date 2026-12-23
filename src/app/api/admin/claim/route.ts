import {NextRequest,NextResponse} from "next/server";
export async function POST(request:NextRequest){
 const access=request.cookies.get("church_access_token")?.value;const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!access||!url||!key)return NextResponse.json({error:"Sign in before claiming the first administrator account."},{status:401});
 try{const body=await request.json();const token=typeof body.token==="string"?body.token.trim():"";if(token.length<30||token.length>120)return NextResponse.json({error:"Enter the one-time setup code."},{status:400});
 const base=url.endsWith("/")?url.slice(0,-1):url;
 const response=await fetch(base+"/rest/v1/rpc/claim_initial_church_admin",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+access,"Content-Type":"application/json"},body:JSON.stringify({p_token:token}),cache:"no-store"});
 if(!response.ok)return NextResponse.json({error:"Administrator setup code is invalid, already used, or an administrator is already configured."},{status:403});
 return NextResponse.json({success:true});
 }catch{return NextResponse.json({error:"Unable to complete administrator setup."},{status:400})}
}
