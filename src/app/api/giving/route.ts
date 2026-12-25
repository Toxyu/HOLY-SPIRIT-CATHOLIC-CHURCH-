import {NextRequest,NextResponse} from "next/server";
const categories=new Set(["Tithe","Offering","Thanksgiving","Building fund","Pastoral care","Community outreach"]);
export async function POST(request:NextRequest){
 const access=request.cookies.get("church_access_token")?.value;const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!access||!url||!key)return NextResponse.json({error:"Sign in to save a giving intention."},{status:401});
 try{const body=await request.json();const category=typeof body.giving_category==="string"?body.giving_category:"";const amount=Number(body.amount_kes);const phone=typeof body.phone==="string"?body.phone.replace(/[\s+]/g,""):"";
  if(!categories.has(category)||!Number.isInteger(amount)||amount<1||amount>1000000||! /^(?:0[17]\d{8}|254[17]\d{8})$/.test(phone))return NextResponse.json({error:"Check the giving category, amount and Kenyan mobile number."},{status:400});
  const base=url.endsWith("/")?url.slice(0,-1):url;const userResponse=await fetch(base+"/auth/v1/user",{headers:{apikey:key,Authorization:"Bearer "+access},cache:"no-store"});
  if(!userResponse.ok)return NextResponse.json({error:"Your session has expired. Sign in again."},{status:401});const user=await userResponse.json();
  const response=await fetch(base+"/rest/v1/giving_intents",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+access,"Content-Type":"application/json",Prefer:"return=representation"},body:JSON.stringify({user_id:user.id,giving_category:category,amount_kes:amount,phone,status:"pending"}),cache:"no-store"});
  if(!response.ok)return NextResponse.json({error:"Your giving intention could not be saved."},{status:403});
  const rows=await response.json();return NextResponse.json({mode:"mock",push_status:"SIMULATED",charged:false,receipt_issued:false,message:"Mock push simulated. No payment provider was contacted and no money was charged. Your giving intention remains pending until a real payment integration is connected.",intent:rows[0]},{status:201,headers:{"Cache-Control":"no-store"}});
 }catch{return NextResponse.json({error:"Unable to save the giving intention."},{status:400})}
}
