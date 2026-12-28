import {NextRequest,NextResponse} from "next/server";
export async function PATCH(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const access=request.cookies.get("church_access_token")?.value;const url=process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,"");const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!access||!url||!key)return NextResponse.json({error:"Sign in is required."},{status:401});
 const {id}=await params;if(!/^[0-9a-f-]{36}$/i.test(id))return NextResponse.json({error:"Invalid membership request."},{status:400});
 try{
  const body=await request.json();const status=body.status;const role=body.membership_role;const reason=typeof body.reason==="string"?body.reason.trim().slice(0,500):"";
  if(!["active","suspended","pending"].includes(status)||!["member","coordinator"].includes(role))return NextResponse.json({error:"Invalid membership status or role."},{status:400});
  const response=await fetch(url+"/rest/v1/rpc/admin_transition_group_membership",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+access,"Content-Type":"application/json"},body:JSON.stringify({p_membership_id:id,p_target_status:status,p_membership_role:role,p_reason:reason||null}),cache:"no-store"});
  if(!response.ok){const detail=await response.text();return NextResponse.json({error:detail.includes("official transfer")?"An official transfer/graduation reason is required when moving a member from an existing group.":detail.includes("Jumuiya")?"Approve the member's Jumuiya and zone before approving this group.":"The group membership transition was rejected by the church's membership rules."},{status:403});}
  const result=await fetch(url+"/rest/v1/group_memberships?id=eq."+id+"&select=id,group_slug,user_id,membership_role,status,requested_at,effective_from,effective_until,ended_reason,transition_reason,jumuia_id,zone_id",{headers:{apikey:key,Authorization:"Bearer "+access},cache:"no-store"});
  if(!result.ok)return NextResponse.json({error:"Membership changed but could not be reloaded."},{status:502});
  const rows=await result.json();return NextResponse.json({membership:rows[0]||{id,status,membership_role:role}});
 }catch{return NextResponse.json({error:"Unable to update membership."},{status:400});}
}
