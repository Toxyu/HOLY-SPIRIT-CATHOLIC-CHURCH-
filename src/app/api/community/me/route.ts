import {NextRequest,NextResponse} from "next/server";
export const dynamic="force-dynamic";
export async function GET(request:NextRequest){
 const access=request.cookies.get("church_access_token")?.value;
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,"");
 const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!access||!url||!key)return NextResponse.json({error:"Sign in to view your community assignment."},{status:401});
 const headers={apikey:key,Authorization:"Bearer "+access};
 const auth=await fetch(url+"/auth/v1/user",{headers,cache:"no-store"});
 if(!auth.ok)return NextResponse.json({error:"Your session has expired."},{status:401});
 const user=await auth.json() as {id?:string};
 if(!user.id)return NextResponse.json({error:"Unable to verify your account."},{status:401});
 const groupsRes=await fetch(url+"/rest/v1/group_memberships?select=group_slug,membership_role,status&user_id=eq."+encodeURIComponent(user.id)+"&status=eq.active",{headers,cache:"no-store"});
 const groups=groupsRes.ok?await groupsRes.json():[];
 const aRes=await fetch(url+"/rest/v1/member_community_assignments?select=id,jumuia_id,family_id,membership_role,status,effective_from&user_id=eq."+encodeURIComponent(user.id)+"&status=eq.active&limit=1",{headers,cache:"no-store"});
 if(!aRes.ok)return NextResponse.json({error:"Unable to load your community assignment."},{status:502});
 const assignments=await aRes.json() as Array<{id:string;jumuia_id:string;family_id:string|null;membership_role:string;status:string;effective_from:string}>;
 const a=assignments[0];if(!a)return NextResponse.json({assignment:null,groups});
 const [jRes]=await Promise.all([fetch(url+"/rest/v1/jumuia_communities?select=id,name,code,zone_id&id=eq."+encodeURIComponent(a.jumuia_id)+"&limit=1",{headers,cache:"no-store"})]);
 const jRows=jRes.ok?await jRes.json() as Array<{id:string;name:string;code:string;zone_id:string}>:[];
 const j=jRows[0];if(!j)return NextResponse.json({assignment:{...a,jumuia:null,family:null},groups});
 const [zRes,fRes]=await Promise.all([
  fetch(url+"/rest/v1/church_zones?select=id,name,code&id=eq."+encodeURIComponent(j.zone_id)+"&limit=1",{headers,cache:"no-store"}),
  a.family_id?fetch(url+"/rest/v1/church_families?select=id,family_name&id=eq."+encodeURIComponent(a.family_id)+"&limit=1",{headers,cache:"no-store"}):Promise.resolve(null)
 ]);
 const zones=zRes.ok?await zRes.json() as Array<{id:string;name:string;code:string}>:[];
 const families=fRes&&fRes.ok?await fRes.json() as Array<{id:string;family_name:string}>:[];
 return NextResponse.json({assignment:{...a,jumuia:j,zone:zones[0]||null,family:families[0]||null},groups});
}
