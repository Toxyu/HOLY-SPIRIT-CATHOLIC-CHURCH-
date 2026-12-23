import {NextRequest,NextResponse} from "next/server";
const allowed=new Set(["admin","pastor","editor","finance"]);
export async function GET(request:NextRequest){
 const access=request.cookies.get("church_access_token")?.value;const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!access||!url||!key)return NextResponse.json({error:"Sign in is required."},{status:401});
 const base=url.endsWith("/")?url.slice(0,-1):url;
 const response=await fetch(base+"/rest/v1/staff_roles?select=user_id,role,created_at&order=created_at.desc",{headers:{apikey:key,Authorization:"Bearer "+access},cache:"no-store"});
 if(!response.ok)return NextResponse.json({error:"Only an administrator can view staff roles."},{status:403});
 return NextResponse.json(await response.json());
}

export async function POST(request:NextRequest){
 const access=request.cookies.get("church_access_token")?.value;const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!access||!url||!key)return NextResponse.json({error:"Sign in is required."},{status:401});
 try{const body=await request.json();const userId=typeof body.user_id==="string"?body.user_id:"";const role=typeof body.role==="string"?body.role:"";
 if(!/^[0-9a-f-]{36}$/i.test(userId)||!allowed.has(role))return NextResponse.json({error:"Choose a valid member and staff role."},{status:400});
 const base=url.endsWith("/")?url.slice(0,-1):url;
 const currentResponse=await fetch(base+"/rest/v1/staff_roles?select=role&user_id=eq."+userId,{headers:{apikey:key,Authorization:"Bearer "+access},cache:"no-store"});
 if(currentResponse.ok){const current=await currentResponse.json();if(current[0]?.role==="admin"&&role!=="admin"){const adminsResponse=await fetch(base+"/rest/v1/staff_roles?select=user_id&role=eq.admin",{headers:{apikey:key,Authorization:"Bearer "+access},cache:"no-store"});const admins=adminsResponse.ok?await adminsResponse.json():[];if(admins.length<=1)return NextResponse.json({error:"The last administrator cannot be demoted."},{status:409});}}
 const response=await fetch(base+"/rest/v1/staff_roles?on_conflict=user_id",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+access,"Content-Type":"application/json",Prefer:"resolution=merge-duplicates,return=representation"},body:JSON.stringify({user_id:userId,role}),cache:"no-store"});
 if(!response.ok)return NextResponse.json({error:"Only an authorised church administrator can assign staff roles."},{status:403});
 return NextResponse.json({role:(await response.json())[0]},{status:201});
 }catch{return NextResponse.json({error:"Unable to assign staff role."},{status:400})}
}
