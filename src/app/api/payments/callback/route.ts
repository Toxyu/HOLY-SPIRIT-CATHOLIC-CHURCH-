import {NextRequest,NextResponse} from "next/server";
import {queryStk,supabaseAdminHeaders,supabaseUrl} from "@/lib/daraja";
export const runtime="nodejs";
export async function POST(request:NextRequest){
 try{
  const body=await request.json() as {Body?:{stkCallback?:{MerchantRequestID?:string;CheckoutRequestID?:string;ResultCode?:number;ResultDesc?:string;CallbackMetadata?:{Item?:Array<{Name?:string;Value?:string|number}>}}}};
  const cb=body?.Body?.stkCallback;
  const checkout=cb?.CheckoutRequestID;
  if(!checkout)return NextResponse.json({ResultCode:0,ResultDesc:"Accepted"});
  const headers=supabaseAdminHeaders();
  const found=await fetch(supabaseUrl("/rest/v1/mpesa_transactions?select=id,user_id,purpose,giving_intent_id,resource_id,amount_kes,checkout_request_id,status&id=not.is.null&checkout_request_id=eq."+encodeURIComponent(checkout)+"&limit=1"),{headers,cache:"no-store"});
  if(!found.ok)return NextResponse.json({ResultCode:0,ResultDesc:"Accepted"});
  const rows=await found.json() as Array<{id:string;purpose:string;giving_intent_id:string|null;amount_kes:number;status:string}>;
  const tx=rows[0];if(!tx||["confirmed","failed","cancelled"].includes(tx.status))return NextResponse.json({ResultCode:0,ResultDesc:"Accepted"});
  let verified:Record<string,unknown>;
  try{verified=await queryStk(checkout);}catch{return NextResponse.json({ResultCode:0,ResultDesc:"Accepted"});}
  const resultCode=String(verified.ResultCode??"");
  const success=resultCode==="0";
  const meta=cb?.CallbackMetadata?.Item||[];
  const value=(name:string)=>meta.find(x=>x.Name===name)?.Value;
  const receipt=value("MpesaReceiptNumber");
  const callbackAmount=Number(value("Amount"));
  const providerVerified=String(verified.ResultCode??"") === "0";
  const matches=success&&providerVerified&&callbackAmount===Number(tx.amount_kes)&&typeof receipt==="string"&&receipt.length>=8&&receipt.length<=20;
  if(matches){
   const updated=await fetch(supabaseUrl("/rest/v1/mpesa_transactions?id=eq."+tx.id+"&status=neq.confirmed"),{method:"PATCH",headers:{...headers,"Content-Type":"application/json",Prefer:"return=minimal"},body:JSON.stringify({status:"confirmed",mpesa_receipt:receipt,result_code:resultCode,result_description:"Verified by Daraja STK Query",callback_payload:body,verified_at:new Date().toISOString()}),cache:"no-store"});
   if(updated.ok&&tx.purpose==="resource"){
    const lookup=await fetch(supabaseUrl("/rest/v1/mpesa_transactions?select=id,user_id,resource_id&id=eq."+tx.id+"&status=eq.confirmed&limit=1"),{headers,cache:"no-store"});
    const confirmed=lookup.ok?await lookup.json() as Array<{id:string;user_id:string;resource_id:string|null}>:[];
    const item=confirmed[0];
    if(item?.resource_id) await fetch(supabaseUrl("/rest/v1/resource_entitlements"),{method:"POST",headers:{...headers,"Content-Type":"application/json",Prefer:"resolution=ignore-duplicates,return=minimal"},body:JSON.stringify({user_id:item.user_id,resource_id:item.resource_id,transaction_id:item.id,payment_reference:receipt,granted_by:null}),cache:"no-store"});
   }
   if(updated.ok&&tx.purpose==="giving"&&tx.giving_intent_id){
    await fetch(supabaseUrl("/rest/v1/giving_intents?id=eq."+tx.giving_intent_id+"&status=eq.pending"),{method:"PATCH",headers:{...headers,"Content-Type":"application/json",Prefer:"return=minimal"},body:JSON.stringify({status:"confirmed",provider_reference:receipt,confirmed_at:new Date().toISOString()}),cache:"no-store"});
   }
  }else if(!success){
   await fetch(supabaseUrl("/rest/v1/mpesa_transactions?id=eq."+tx.id+"&status=neq.confirmed"),{method:"PATCH",headers:{...headers,"Content-Type":"application/json",Prefer:"return=minimal"},body:JSON.stringify({status:"failed",result_code:resultCode,result_description:String(verified.ResultDesc||cb?.ResultDesc||"Payment not completed").slice(0,250),callback_payload:body}),cache:"no-store"});
   if(tx.purpose==="giving"&&tx.giving_intent_id) await fetch(supabaseUrl("/rest/v1/giving_intents?id=eq."+tx.giving_intent_id+"&status=eq.pending"),{method:"PATCH",headers:{...headers,"Content-Type":"application/json",Prefer:"return=minimal"},body:JSON.stringify({status:"failed"}),cache:"no-store"});
  }
  return NextResponse.json({ResultCode:0,ResultDesc:"Accepted"});
 }catch{return NextResponse.json({ResultCode:0,ResultDesc:"Accepted"});}
}
