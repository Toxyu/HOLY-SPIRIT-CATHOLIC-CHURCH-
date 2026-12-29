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
 const communityResponse=await fetch(base+"/rest/v1/member_community_assignments?select=id,jumuia_id,membership_role&membership_role=in.(jumuia_leader,zone_leader)&status=eq.active&user_id=eq."+encodeURIComponent(user.id)+"&or=(effective_until.is.null,effective_until.gt."+encodeURIComponent(new Date().toISOString())+")",{headers,cache:"no-store"});
 if(communityResponse.ok){const assignments=await communityResponse.json() as Array<{jumuia_id:string;membership_role:string}>;const jumuiaIds=[...new Set(assignments.filter(a=>a.membership_role==="jumuia_leader").map(a=>a.jumuia_id))];const zoneSourceIds=[...new Set(assignments.filter(a=>a.membership_role==="zone_leader").map(a=>a.jumuia_id))];if(jumuiaIds.length||zoneSourceIds.length){let zoneIds:string[]=[];let managedJumuias:Array<{id:string;name:string;zone_id:string;zone_name:string}>=[];let managedZones:Array<{id:string;name:string}>=[];
 if(jumuiaIds.length){const jr=await fetch(base+"/rest/v1/jumuia_communities?select=id,name,zone_id,church_zones(name)&id=in.("+jumuiaIds.join(",")+")",{headers,cache:"no-store"});if(jr.ok){const rows=await jr.json() as Array<{id:string;name:string;zone_id:string;church_zones:{name:string}|null}>;managedJumuias=rows.map(x=>({id:x.id,name:x.name,zone_id:x.zone_id,zone_name:x.church_zones?.name||"Zone"}));}}
 if(zoneSourceIds.length){const zones=await fetch(base+"/rest/v1/jumuia_communities?select=zone_id&id=in.("+zoneSourceIds.join(",")+")",{headers,cache:"no-store"});if(zones.ok){const rows=await zones.json() as Array<{zone_id:string}>;zoneIds=[...new Set(rows.map(x=>x.zone_id))];}}
 if(zoneIds.length){const zr=await fetch(base+"/rest/v1/church_zones?select=id,name&id=in.("+zoneIds.join(",")+")",{headers,cache:"no-store"});if(zr.ok)managedZones=await zr.json();}
 return NextResponse.json({allowed:true,role:"community_leader",managed_jumuia_ids:jumuiaIds,managed_zone_ids:zoneIds,managed_jumuias:managedJumuias,managed_zones:managedZones,is_super_admin:false,user:{id:user.id,email:user.email,display_name:user.user_metadata?.display_name||""}},{headers:{"Cache-Control":"private, no-store"}});}}
 return NextResponse.json({allowed:false},{status:403});
}
