import {NextRequest,NextResponse} from "next/server";
export const dynamic="force-dynamic";
export async function GET(request:NextRequest){
 const access=request.cookies.get("church_access_token")?.value;const url=process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,"");const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!access||!url||!key)return NextResponse.json({error:"Sign in to view receipts."},{status:401});
 const response=await fetch(url+"/rest/v1/church_payment_receipts?select=id,receipt_number,transaction_id,issued_at,payment_purpose,payment_category,amount_kes,mpesa_receipt,account_reference&order=issued_at.desc&limit=100",{headers:{apikey:key,Authorization:"Bearer "+access},cache:"no-store"});
 if(!response.ok)return NextResponse.json({error:"Unable to load your payment receipts."},{status:502});
 return NextResponse.json(await response.json(),{headers:{"Cache-Control":"private, no-store"}});
}
