import {NextRequest,NextResponse} from "next/server";
export async function GET(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const access=request.cookies.get("church_access_token")?.value;const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!access||!url||!key)return NextResponse.json({error:"Sign in to view this receipt."},{status:401});
 const {id}=await params;if(!/^[0-9a-f-]{36}$/i.test(id))return NextResponse.json({error:"Invalid receipt."},{status:400});
 const base=url.endsWith("/")?url.slice(0,-1):url;
 const response=await fetch(base+"/rest/v1/giving_receipts?select=id,receipt_number,issued_at,giving_intents(id,giving_category,amount_kes,confirmed_at)&id=eq."+id+"&limit=1",{headers:{apikey:key,Authorization:"Bearer "+access},cache:"no-store"});
 if(!response.ok)return NextResponse.json({error:"Unable to load this receipt."},{status:502});
 const rows=await response.json();if(!rows.length)return NextResponse.json({error:"Receipt not found."},{status:404});
 return NextResponse.json(rows[0]);
}
