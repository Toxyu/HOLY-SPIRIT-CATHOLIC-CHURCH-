import {NextResponse} from "next/server";
export const dynamic="force-dynamic";
export async function GET(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,"");
 const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!url||!key)return NextResponse.json({error:"Community directory is not configured."},{status:503});
 const response=await fetch(url+"/rest/v1/jumuia_communities?select=id,name,code,meeting_place,meeting_schedule,church_zones!inner(id,name,code)&status=eq.verified&church_zones.status=eq.verified&order=name.asc",{headers:{apikey:key},cache:"no-store"});
 if(!response.ok)return NextResponse.json({error:"Unable to load verified Jumuiya records."},{status:502});
 return NextResponse.json(await response.json(),{headers:{"Cache-Control":"public, max-age=60, stale-while-revalidate=120"}});
}
