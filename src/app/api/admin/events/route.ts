import {NextRequest,NextResponse} from "next/server";
export async function GET(request:NextRequest){
 const access=request.cookies.get("church_access_token")?.value;const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!access||!url||!key)return NextResponse.json({error:"Sign in is required."},{status:401});
 const base=url.endsWith("/")?url.slice(0,-1):url;
 const response=await fetch(base+"/rest/v1/church_events?select=id,group_slug,title,description,category,starts_at,ends_at,venue,published,created_at&order=starts_at.desc&limit=100",{headers:{apikey:key,Authorization:"Bearer "+access},cache:"no-store"});
 if(!response.ok)return NextResponse.json({error:"You do not have permission to view managed events."},{status:403});
 return NextResponse.json(await response.json());
}
