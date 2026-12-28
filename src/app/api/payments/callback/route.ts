import {NextRequest,NextResponse} from "next/server";
import {queryStk,supabaseAdminHeaders,supabaseUrl} from "@/lib/daraja";
export const runtime="nodejs";

type CallbackItem={Name?:string;Value?:string|number};
type StkCallback={
 MerchantRequestID?:string;
 CheckoutRequestID?:string;
 ResultCode?:number|string;
 ResultDesc?:string;
 CallbackMetadata?:{Item?:CallbackItem[]};
};

export async function POST(request:NextRequest){
 try{
  const body=await request.json() as {Body?:{stkCallback?:StkCallback}};
  const cb=body?.Body?.stkCallback;
  const checkout=typeof cb?.CheckoutRequestID==="string"?cb.CheckoutRequestID:"";
  const merchant=typeof cb?.MerchantRequestID==="string"?cb.MerchantRequestID:"";
  if(!checkout||!merchant)return NextResponse.json({ResultCode:0,ResultDesc:"Accepted"});
  const headers=supabaseAdminHeaders();
  const found=await fetch(supabaseUrl("/rest/v1/mpesa_transactions?select=id,user_id,purpose,giving_intent_id,resource_id,amount_kes,phone,merchant_request_id,checkout_request_id,status&checkout_request_id=eq."+encodeURIComponent(checkout)+"&limit=1"),{headers,cache:"no-store"});
  if(!found.ok)return NextResponse.json({ResultCode:0,ResultDesc:"Accepted"});
  const rows=await found.json() as Array<{id:string;user_id:string;purpose:string;giving_intent_id:string|null;resource_id:string|null;amount_kes:number;phone:string;merchant_request_id:string|null;checkout_request_id:string;status:string}>;
  const tx=rows[0];
  if(!tx||["confirmed","failed","cancelled"].includes(tx.status))return NextResponse.json({ResultCode:0,ResultDesc:"Accepted"});

  // A public callback is not trusted by itself. Ask Daraja to confirm the same
  // CheckoutRequestID and MerchantRequestID before changing any financial state.
  let verified:Record<string,unknown>;
  try{verified=await queryStk(checkout);}catch{return NextResponse.json({ResultCode:0,ResultDesc:"Accepted"});}
  const verifiedCode=String(verified.ResultCode??"");
  const callbackCode=String(cb?.ResultCode??"");
  const identityMatches=Boolean(tx.merchant_request_id)
   && verified.CheckoutRequestID===tx.checkout_request_id
   && verified.MerchantRequestID===tx.merchant_request_id
   && merchant===tx.merchant_request_id;
  if(!identityMatches)return NextResponse.json({ResultCode:0,ResultDesc:"Accepted"});

  const meta=cb?.CallbackMetadata?.Item||[];
  const value=(name:string)=>meta.find(item=>item.Name===name)?.Value;
  const receipt=value("MpesaReceiptNumber");
  const callbackAmount=Number(value("Amount"));
  const callbackPhone=String(value("PhoneNumber")??"");
  const success=verifiedCode==="0"&&callbackCode==="0";
  const metadataMatches=Number.isFinite(callbackAmount)
   && callbackAmount===Number(tx.amount_kes)
   && callbackPhone===tx.phone
   && typeof receipt==="string"
   && /^[A-Z0-9]{8,20}$/i.test(receipt);

  if(success&&!metadataMatches){
   // Do not issue an entitlement or receipt from an incomplete or inconsistent callback.
   return NextResponse.json({ResultCode:0,ResultDesc:"Accepted"});
  }

  if(success){
   const updated=await fetch(supabaseUrl("/rest/v1/mpesa_transactions?id=eq."+tx.id+"&status=in.(initiated,pending,processing,unknown)"),{
    method:"PATCH",
    headers:{...headers,"Content-Type":"application/json",Prefer:"return=representation"},
    body:JSON.stringify({status:"confirmed",mpesa_receipt:receipt,result_code:"0",result_description:"Verified by Daraja STK Query; callback identifiers, amount and phone matched",callback_payload:body,verified_at:new Date().toISOString()}),
    cache:"no-store"
   });
   if(!updated.ok)return NextResponse.json({ResultCode:0,ResultDesc:"Accepted"});
   const changed=await updated.json() as Array<{id:string}>;
   if(!changed.length)return NextResponse.json({ResultCode:0,ResultDesc:"Accepted"});
   if(tx.purpose==="resource"&&tx.resource_id){
    await fetch(supabaseUrl("/rest/v1/resource_entitlements"),{
     method:"POST",
     headers:{...headers,"Content-Type":"application/json",Prefer:"resolution=ignore-duplicates,return=minimal"},
     body:JSON.stringify({user_id:tx.user_id,resource_id:tx.resource_id,transaction_id:tx.id,payment_reference:receipt,granted_by:null}),
     cache:"no-store"
    });
   }
   if(tx.purpose==="giving"&&tx.giving_intent_id){
    await fetch(supabaseUrl("/rest/v1/giving_intents?id=eq."+tx.giving_intent_id+"&status=eq.pending"),{
     method:"PATCH",
     headers:{...headers,"Content-Type":"application/json",Prefer:"return=minimal"},
     body:JSON.stringify({status:"confirmed",provider_reference:receipt,confirmed_at:new Date().toISOString()}),
     cache:"no-store"
    });
   }
  }else if(verifiedCode!==""&&verifiedCode!=="0"&&callbackCode===verifiedCode){
   await fetch(supabaseUrl("/rest/v1/mpesa_transactions?id=eq."+tx.id+"&status=in.(initiated,pending,processing,unknown)"),{
    method:"PATCH",
    headers:{...headers,"Content-Type":"application/json",Prefer:"return=minimal"},
    body:JSON.stringify({status:"failed",result_code:verifiedCode,result_description:String(verified.ResultDesc||cb?.ResultDesc||"Payment not completed").slice(0,250),callback_payload:body}),
    cache:"no-store"
   });
   if(tx.purpose==="giving"&&tx.giving_intent_id){
    await fetch(supabaseUrl("/rest/v1/giving_intents?id=eq."+tx.giving_intent_id+"&status=eq.pending"),{
     method:"PATCH",
     headers:{...headers,"Content-Type":"application/json",Prefer:"return=minimal"},
     body:JSON.stringify({status:"failed"}),
     cache:"no-store"
    });
   }
  }
  return NextResponse.json({ResultCode:0,ResultDesc:"Accepted"});
 }catch{return NextResponse.json({ResultCode:0,ResultDesc:"Accepted"});}
}
