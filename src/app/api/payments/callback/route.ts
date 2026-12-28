import {NextRequest,NextResponse} from "next/server";
import {queryStk,supabaseAdminHeaders,supabaseUrl} from "@/lib/daraja";
export const runtime="nodejs";
type CallbackItem={Name?:string;Value?:string|number};
type StkCallback={MerchantRequestID?:string;CheckoutRequestID?:string;ResultCode?:number|string;ResultDesc?:string;CallbackMetadata?:{Item?:CallbackItem[]}};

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
  if(!tx||["failed","cancelled"].includes(tx.status))return NextResponse.json({ResultCode:0,ResultDesc:"Accepted"});

  // Never trust the public callback alone: query Daraja and match both provider IDs.
  let verified:Record<string,unknown>|null=null;
  // Safaricom can make the callback visible slightly before the query endpoint
  // has the final result. Retry briefly rather than silently losing the callback.
  for(let attempt=0;attempt<3;attempt++){
   try{
    const result=await queryStk(checkout);
    if(result.CheckoutRequestID===checkout&&result.ResultCode!==undefined){verified=result;break;}
   }catch{}
   if(attempt<2)await new Promise(resolve=>setTimeout(resolve,500*(attempt+1)));
  }
  if(!verified)return NextResponse.json({ResultCode:0,ResultDesc:"Accepted"});
  const verifiedCode=String(verified.ResultCode??"");
  const callbackCode=String(cb?.ResultCode??"");
  const identityMatches=Boolean(tx.merchant_request_id)
   && verified.CheckoutRequestID===tx.checkout_request_id
   && verified.MerchantRequestID===tx.merchant_request_id
   && merchant===tx.merchant_request_id;
  if(!identityMatches)return NextResponse.json({ResultCode:0,ResultDesc:"Accepted"});

  const meta=cb?.CallbackMetadata?.Item||[];
  const value=(name:string)=>meta.find(item=>item.Name===name)?.Value;
  // Standard Daraja STK callbacks usually omit the account-holder name. Preserve it only if the provider actually supplies it.
  const providerNameValue=value("MpesaName")??value("PayerName")??value("CustomerName");
  const providerPayerName=typeof providerNameValue==="string"?providerNameValue.trim().slice(0,120):"";
  const receipt=value("MpesaReceiptNumber");
  const amount=Number(value("Amount"));
  const phone=String(value("PhoneNumber")??"");
  if(verifiedCode==="0"&&callbackCode==="0"){
   const matches=Number.isFinite(amount)&&amount===Number(tx.amount_kes)&&phone===tx.phone&&typeof receipt==="string"&&/^[A-Z0-9]{8,20}$/i.test(receipt);
   if(!matches)return NextResponse.json({ResultCode:0,ResultDesc:"Accepted"});
   if(providerPayerName.length>=3){
    await fetch(supabaseUrl("/rest/v1/mpesa_transactions?id=eq."+tx.id),{
     method:"PATCH",headers:{...headers,"Content-Type":"application/json",Prefer:"return=minimal"},
     body:JSON.stringify({provider_payer_name:providerPayerName}),cache:"no-store"
    });
   }
   await fetch(supabaseUrl("/rest/v1/rpc/finalize_mpesa_payment"),{
    method:"POST",headers:{...headers,"Content-Type":"application/json"},
    body:JSON.stringify({p_transaction_id:tx.id,p_receipt:receipt,p_callback_payload:body}),
    cache:"no-store"
   });
  }else if(verifiedCode!==""&&verifiedCode!=="0"&&callbackCode===verifiedCode){
   await fetch(supabaseUrl("/rest/v1/rpc/fail_mpesa_payment"),{
    method:"POST",headers:{...headers,"Content-Type":"application/json"},
    body:JSON.stringify({p_transaction_id:tx.id,p_result_code:verifiedCode,p_result_description:String(verified.ResultDesc||cb?.ResultDesc||"Payment not completed").slice(0,250),p_callback_payload:body}),
    cache:"no-store"
   });
  }
  return NextResponse.json({ResultCode:0,ResultDesc:"Accepted"});
 }catch{return NextResponse.json({ResultCode:0,ResultDesc:"Accepted"});}
}
