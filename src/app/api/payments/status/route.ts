import {NextRequest,NextResponse} from "next/server";
import {supabaseAdminHeaders,supabaseUrl} from "@/lib/daraja";
export const runtime="nodejs";
export async function GET(request:NextRequest){
 const access=request.cookies.get("church_access_token")?.value;
 const id=request.nextUrl.searchParams.get("id");
 const base=process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,"");
 const anon=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!access||!base||!anon)return NextResponse.json({error:"Sign in to check payment status."},{status:401});
 if(!id||!/^[0-9a-f-]{36}$/i.test(id))return NextResponse.json({error:"Invalid payment reference."},{status:400});
 const user=await fetch(base+"/auth/v1/user",{headers:{apikey:anon,Authorization:"Bearer "+access},cache:"no-store"});
 if(!user.ok)return NextResponse.json({error:"Session expired."},{status:401});
 const profile=await user.json() as {id?:string};
 const result=await fetch(supabaseUrl("/rest/v1/mpesa_transactions?select=id,status,purpose,purpose_label,full_name_snapshot,login_id_snapshot,email_snapshot,amount_kes,phone,account_reference,mpesa_receipt,result_code,result_description,created_at,verified_at&id=eq."+id+"&user_id=eq."+profile.id+"&limit=1"),{headers:supabaseAdminHeaders(),cache:"no-store"});
 if(!result.ok)return NextResponse.json({error:"Unable to check payment."},{status:503});
 const rows=await result.json() as Array<Record<string,unknown>>;
 if(!rows[0])return NextResponse.json({error:"Payment not found."},{status:404});
 return NextResponse.json(rows[0],{headers:{"Cache-Control":"no-store"}});
}
