import {NextRequest,NextResponse} from "next/server";
export async function GET(request:NextRequest){
 const access=request.cookies.get("church_access_token")?.value;const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!access||!url||!key)return NextResponse.json({error:"Sign in is required."},{status:401});
 const response=await fetch(url.replace(/\/$/,"")+"/rest/v1/group_memberships?select=id,group_slug,user_id,membership_role,status,requested_at,jumuia_id,zone_id&status=eq.pending&order=requested_at.desc&limit=100",{headers:{apikey:key,Authorization:"Bearer "+access},cache:"no-store"});
 if(!response.ok)return NextResponse.json({error:"Membership requests are not accessible to this account."},{status:403});
 return NextResponse.json(await response.json());
}
