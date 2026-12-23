import {NextRequest,NextResponse} from "next/server";
export async function GET(request:NextRequest){
 const access=request.cookies.get("church_access_token")?.value;const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!access||!url||!key)return NextResponse.json({allowed:false},{status:401});
 const base=url.endsWith("/")?url.slice(0,-1):url;const headers={apikey:key,Authorization:"Bearer "+access};
 const userResponse=await fetch(base+"/auth/v1/user",{headers,cache:"no-store"});if(!userResponse.ok)return NextResponse.json({allowed:false},{status:401});
 const user=await userResponse.json();
 const adminResponse=await fetch(base+"/rest/v1/staff_roles?select=role&user_id=eq."+user.id,{headers,cache:"no-store"});
 if(adminResponse.ok){const rows=await adminResponse.json();if(rows.some((r:{role:string})=>r.role==="admin"))return NextResponse.json({allowed:true,role:"admin",user:{id:user.id,email:user.email,display_name:user.user_metadata?.display_name||""}});}
 const financeResponse=await fetch(base+"/rest/v1/rpc/has_finance_access",{method:"POST",headers:{...headers,"Content-Type":"application/json"},body:"{}",cache:"no-store"});if(financeResponse.ok&&await financeResponse.json())return NextResponse.json({allowed:true,role:"finance",user:{id:user.id,email:user.email,display_name:user.user_metadata?.display_name||""}});
 const membershipResponse=await fetch(base+"/rest/v1/group_memberships?select=group_slug&membership_role=eq.coordinator&status=eq.active&user_id=eq."+user.id,{headers,cache:"no-store"});
 if(membershipResponse.ok){const rows=await membershipResponse.json();if(rows.length)return NextResponse.json({allowed:true,role:"coordinator",user:{id:user.id,email:user.email,display_name:user.user_metadata?.display_name||""}});}
 return NextResponse.json({allowed:false},{status:403});
}
