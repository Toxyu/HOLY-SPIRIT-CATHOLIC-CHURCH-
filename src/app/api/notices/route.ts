import {NextResponse} from "next/server";
export async function GET(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!url||!key)return NextResponse.json({error:"Church notices service is not configured."},{status:503});
 const query=new URLSearchParams({select:"id,title,body,published_at",published:"eq.true",order:"published_at.desc.nullslast",limit:"30"});
 try{const response=await fetch((url.endsWith("/")?url.slice(0,-1):url)+"/rest/v1/church_notices?"+query,{headers:{apikey:key,Authorization:"Bearer "+key},next:{revalidate:60}});
 if(!response.ok)return NextResponse.json({error:"Unable to load published notices."},{status:502});
 return NextResponse.json(await response.json(),{headers:{"Cache-Control":"public, s-maxage=60, stale-while-revalidate=120"}});
 }catch{return NextResponse.json({error:"Church notices are temporarily unavailable."},{status:503})}
}
