import {NextRequest,NextResponse} from "next/server";
export const dynamic="force-dynamic";
export async function GET(request:NextRequest){
 const access=request.cookies.get("church_access_token")?.value;
 const base=process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,"");
 const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 const id=request.nextUrl.searchParams.get("id");
 if(!access||!base||!key)return NextResponse.json({error:"Sign in to view your receipt."},{status:401});
 if(!id||!/^[0-9a-f-]{36}$/i.test(id))return NextResponse.json({error:"Invalid receipt reference."},{status:400});
 const auth=await fetch(base+"/auth/v1/user",{headers:{apikey:key,Authorization:"Bearer "+access},cache:"no-store"});
 if(!auth.ok)return NextResponse.json({error:"Your session has expired."},{status:401});
 const user=await auth.json() as {id?:string};if(!user.id)return NextResponse.json({error:"Unable to verify your account."},{status:401});
 const response=await fetch(base+"/rest/v1/church_payment_receipts?select=receipt_number,transaction_id,payer_name,login_id,payment_purpose,payment_category,amount_kes,phone,mpesa_receipt,account_reference,jumuia_name,zone_name,family_name,jumuia_name_entered,zone_name_entered,issued_at&transaction_id=eq."+encodeURIComponent(id)+"&user_id=eq."+encodeURIComponent(user.id)+"&limit=1",{headers:{apikey:key,Authorization:"Bearer "+access},cache:"no-store"});
 if(!response.ok)return NextResponse.json({error:"Receipt is not available to this account."},{status:403});
 const rows=await response.json();if(!rows[0])return NextResponse.json({error:"No confirmed receipt exists for this payment yet."},{status:404});
 const evidence=await fetch(base+"/rest/v1/church_financial_ledger_entries?select=payer_name_entered,profile_name_snapshot,mpesa_account_name_entered,provider_payer_name,name_match_status&transaction_id=eq."+encodeURIComponent(id)+"&user_id=eq."+encodeURIComponent(user.id)+"&limit=1",{headers:{apikey:key,Authorization:"Bearer "+access},cache:"no-store"});
 const evidenceRows=evidence.ok?await evidence.json():[];
 return NextResponse.json({...rows[0],name_evidence:evidenceRows[0]||null},{headers:{"Cache-Control":"private, no-store"}});
}
