import {NextRequest,NextResponse} from "next/server";
export const dynamic="force-dynamic";
export async function GET(request:NextRequest){
 const access=request.cookies.get("church_access_token")?.value,url=process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,""),key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!access||!url||!key)return NextResponse.json({error:"Sign in is required."},{status:401});
 const response=await fetch(url+"/rest/v1/church_transaction_audit?select=id,transaction_id,event_type,before_data,after_data,occurred_at&order=occurred_at.desc&limit=1000",{headers:{apikey:key,Authorization:"Bearer "+access},cache:"no-store"});
 if(!response.ok)return NextResponse.json({error:"Transaction audit access is restricted to authorised finance and parish administrators."},{status:403});
 return NextResponse.json(await response.json(),{headers:{"Cache-Control":"private, no-store"}});
}
