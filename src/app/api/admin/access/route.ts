import {NextRequest,NextResponse} from "next/server";
export async function GET(request:NextRequest){
 const access=request.cookies.get("church_access_token")?.value;const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!access||!url||!key)return NextResponse.json({allowed:false},{status:401});
 const base=url.endsWith("/")?url.slice(0,-1):url;const headers={apikey:key,Authorization:"Bearer "+access};
 const userResponse=await fetch(base+"/auth/v1/user",{headers,cache:"no-store"});
 if(!userResponse.ok)return NextResponse.json({allowed:false},{status:401});
 const user=await userResponse.json();
 if(user.id==="981ec737-0851-48fa-89c6-f26a9792af1f"){
  return NextResponse.json({allowed:true,role:"admin",is_super_admin:true,user:{id:user.id,email:user.email,display_name:user.user_metadata?.display_name||""}},{headers:{"Cache-Control":"private, no-store"}});
 }
 const roleResponse=await fetch(base+"/rest/v1/staff_roles?select=role&user_id=eq."+encodeURIComponent(user.id),{headers,cache:"no-store"});
 if(roleResponse.ok){const rows=await roleResponse.json();const role=rows[0]?.role;if(role==="admin"||role==="finance")return NextResponse.json({allowed:true,role,is_super_admin:false,user:{id:user.id,email:user.email,display_name:user.user_metadata?.display_name||""}},{headers:{"Cache-Control":"private, no-store"}});}
 const membershipResponse=await fetch(base+"/rest/v1/group_memberships?select=group_slug,membership_role&membership_role=in.(coordinator,moderator,leader)&status=eq.active&user_id=eq."+encodeURIComponent(user.id),{headers,cache:"no-store"});
 if(membershipResponse.ok){const rows=await membershipResponse.json() as Array<{group_slug:string;membership_role:string}>;if(rows.length)return NextResponse.json({allowed:true,role:"group_leader",managed_groups:[...new Set(rows.map(row=>row.group_slug).filter(Boolean))],is_super_admin:false,user:{id:user.id,email:user.email,display_name:user.user_metadata?.display_name||""}},{headers:{"Cache-Control":"private, no-store"}});}
 return NextResponse.json({allowed:false},{status:403});
}
