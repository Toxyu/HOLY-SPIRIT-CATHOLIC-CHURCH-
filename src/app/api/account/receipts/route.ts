import {NextRequest,NextResponse} from "next/server";
export async function GET(request:NextRequest){
 const access=request.cookies.get("church_access_token")?.value;const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!access||!url||!key)return NextResponse.json({error:"Sign in to view receipts."},{status:401});
 const base=url.endsWith("/")?url.slice(0,-1):url;
 const response=await fetch(base+"/rest/v1/giving_receipts?select=id,receipt_number,issued_at,giving_intents(id,giving_category,amount_kes,confirmed_at)&order=issued_at.desc&limit=100",{headers:{apikey:key,Authorization:"Bearer "+access},cache:"no-store"});
 if(!response.ok)return NextResponse.json({error:"Unable to load your receipts."},{status:502});
 return NextResponse.json(await response.json());
}
