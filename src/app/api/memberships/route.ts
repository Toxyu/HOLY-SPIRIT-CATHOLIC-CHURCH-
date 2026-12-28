import { NextRequest, NextResponse } from "next/server";

const allowed = new Set(["cwa","cma","mym","ysc","pmc","youth"]);
async function context(request:NextRequest) {
  const access=request.cookies.get("church_access_token")?.value;
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL; const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if(!access||!url||!key)return null;
  const userResponse=await fetch(`${url}/auth/v1/user`,{headers:{apikey:key,Authorization:`Bearer ${access}`},cache:"no-store"});
  if(!userResponse.ok)return null;
  const user=await userResponse.json();
  return {access,url,key,user};
}
export async function GET(request:NextRequest) {
  const ctx=await context(request);
  if(!ctx)return NextResponse.json({error:"Sign in to view your group memberships."},{status:401});
  const response=await fetch(`${ctx.url}/rest/v1/group_memberships?select=id,group_slug,membership_role,status,requested_at&order=requested_at.desc`,{headers:{apikey:ctx.key,Authorization:`Bearer ${ctx.access}`},cache:"no-store"});
  if(!response.ok)return NextResponse.json({error:"Unable to load memberships."},{status:502});
  return NextResponse.json(await response.json());
}
export async function POST(request:NextRequest) {
  const ctx=await context(request);
  if(!ctx)return NextResponse.json({error:"Sign in before requesting group membership."},{status:401});
  try {
    const body=await request.json(); const group=typeof body.group_slug==="string"?body.group_slug:"";
    if(!allowed.has(group))return NextResponse.json({error:"Choose a valid church group."},{status:400});
    // PostgreSQL enforces one active group, one pending transfer request, and a verified Jumuiya/zone binding.
    const response=await fetch(`${ctx.url}/rest/v1/group_memberships`,{
      method:"POST",headers:{apikey:ctx.key,Authorization:`Bearer ${ctx.access}`,"Content-Type":"application/json",Prefer:"return=representation"},
      body:JSON.stringify({group_slug:group,user_id:ctx.user.id,membership_role:"member",status:"pending"}),cache:"no-store"
    });
    if(!response.ok) {
      const failure=await response.json().catch(()=>({message:""})) as {message?:string;details?:string};
      const detail=(failure.message||failure.details||"").toLowerCase();
      if(detail.includes("approved jumuia")||detail.includes("verified"))return NextResponse.json({error:"Your member account needs an approved Jumuiya and verified zone before joining a church group. Open Community to request your Jumuiya first."},{status:409});
      if(detail.includes("already belong"))return NextResponse.json({error:"You are already an active member of this group."},{status:409});
      if(response.status===409)return NextResponse.json({error:"You already have a pending group request. Complete or cancel that request before requesting another."},{status:409});
      return NextResponse.json({error:"Membership request could not be submitted."},{status:400});
    }
    return NextResponse.json({membership:(await response.json())[0]},{status:201});
  } catch { return NextResponse.json({error:"Membership request could not be submitted."},{status:400}); }
}
