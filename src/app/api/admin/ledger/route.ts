import {NextRequest,NextResponse} from "next/server";
export const dynamic="force-dynamic";
export async function GET(request:NextRequest){
 const access=request.cookies.get("church_access_token")?.value,url=process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,""),key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!access||!url||!key)return NextResponse.json({error:"Sign in is required."},{status:401});
 const response=await fetch(url+"/rest/v1/church_financial_ledger_entries?select=id,transaction_id,user_id,full_name_snapshot,payer_name_entered,profile_name_snapshot,mpesa_account_name_entered,provider_payer_name,name_match_status,login_id_snapshot,email_snapshot,payment_purpose,payment_category,resource_title_snapshot,amount_kes,phone_snapshot,account_reference,mpesa_receipt,jumuia_name_snapshot,zone_name_snapshot,jumuia_name_entered,zone_name_entered,family_name_snapshot,confirmed_at,recorded_at&order=confirmed_at.desc&limit=1000",{headers:{apikey:key,Authorization:"Bearer "+access},cache:"no-store"});
 if(!response.ok)return NextResponse.json({error:"Financial ledger access is restricted to the member and authorised finance team."},{status:403});
 return NextResponse.json(await response.json(),{headers:{"Cache-Control":"no-store"}});
}
