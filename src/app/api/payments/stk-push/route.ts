import {NextRequest,NextResponse} from "next/server";
import {darajaConfigured,initiateStk,normalizeKenyanPhone,newReference,supabaseAdminHeaders,supabaseUrl} from "@/lib/daraja";
import {canAccessResourceAudience,getResourceAudienceAccess} from "@/lib/resource-audience";
export const runtime="nodejs";
const categories=new Set(["Tithe","Offering","Thanksgiving","Building fund","Pastoral care","Community outreach"]);
export async function POST(request:NextRequest){
 const access=request.cookies.get("church_access_token")?.value;
 const base=process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,"");
 const anon=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!access||!base||!anon)return NextResponse.json({error:"Sign in before making a payment."},{status:401});
 if(!["sandbox","production"].includes(process.env.MPESA_ENVIRONMENT||""))return NextResponse.json({error:"M-Pesa environment is not configured correctly."},{status:503,headers:{"Cache-Control":"no-store"}});
 if(!darajaConfigured())return NextResponse.json({error:"M-Pesa checkout is not configured. No payment has been initiated."},{status:503});
 try{
  const body=await request.json() as Record<string,unknown>;
  const userRes=await fetch(base+"/auth/v1/user",{headers:{apikey:anon,Authorization:"Bearer "+access},cache:"no-store"});
  if(!userRes.ok)return NextResponse.json({error:"Your session has expired."},{status:401});
  const user=await userRes.json() as {id?:string;email?:string;user_metadata?:{display_name?:string}};
  if(!user.id)return NextResponse.json({error:"Unable to verify your account."},{status:401});
  const profileRes=await fetch(base+"/rest/v1/profiles?select=display_name,login_id&user_id=eq."+encodeURIComponent(user.id)+"&limit=1",{headers:{apikey:anon,Authorization:"Bearer "+access},cache:"no-store"});
  const profileRows=profileRes.ok?await profileRes.json() as Array<{display_name?:string;login_id?:string}>:[];
  const profile=profileRows[0];
  const profileName=(profile?.display_name||user.user_metadata?.display_name||user.email?.split("@")[0]||"Church member").trim().slice(0,120);
  const payerName=typeof body.full_name==="string"?body.full_name.trim().replace(/\s+/g," ").slice(0,120):"";
  const mpesaAccountName=typeof body.mpesa_account_name==="string"?body.mpesa_account_name.trim().replace(/\s+/g," ").slice(0,120):"";
  const jumuiaNameEntered=typeof body.jumuia_name_entered==="string"?body.jumuia_name_entered.trim().replace(/\s+/g," ").slice(0,120):"";
  const zoneNameEntered=typeof body.zone_name_entered==="string"?body.zone_name_entered.trim().replace(/\s+/g," ").slice(0,120):"";
  if(payerName.length<3)return NextResponse.json({error:"Enter the full name of the person making this payment."},{status:400});
  if(mpesaAccountName.length>0&&mpesaAccountName.length<3)return NextResponse.json({error:"Enter the complete M-Pesa account name or leave it blank."},{status:400});
  const loginId=profile?.login_id||("HSC-"+user.id.replace(/-/g,"").slice(0,10).toUpperCase());
  // Resolve community identity from the member's approved assignment, never from client-submitted IDs.
  let community:{jumuia_id:string|null;jumuia_name_snapshot:string|null;zone_id:string|null;zone_name_snapshot:string|null;family_id:string|null;family_name_snapshot:string|null}={
   jumuia_id:null,jumuia_name_snapshot:null,zone_id:null,zone_name_snapshot:null,family_id:null,family_name_snapshot:null
  };
  const assignmentRes=await fetch(base+"/rest/v1/member_community_assignments?select=jumuia_id,family_id&user_id=eq."+encodeURIComponent(user.id)+"&status=eq.active&limit=1",{headers:{apikey:anon,Authorization:"Bearer "+access},cache:"no-store"});
  if(assignmentRes.ok){
   const assignments=await assignmentRes.json() as Array<{jumuia_id:string;family_id:string|null}>;
   const assignment=assignments[0];
   if(assignment?.jumuia_id){
    const jRes=await fetch(base+"/rest/v1/jumuia_communities?select=id,name,zone_id&id=eq."+encodeURIComponent(assignment.jumuia_id)+"&status=eq.verified&limit=1",{headers:{apikey:anon,Authorization:"Bearer "+access},cache:"no-store"});
    const jRows=jRes.ok?await jRes.json() as Array<{id:string;name:string;zone_id:string}>:[];
    const j=jRows[0];
    if(j){
     const zRes=await fetch(base+"/rest/v1/church_zones?select=id,name&id=eq."+encodeURIComponent(j.zone_id)+"&status=eq.verified&limit=1",{headers:{apikey:anon,Authorization:"Bearer "+access},cache:"no-store"});
     const zRows=zRes.ok?await zRes.json() as Array<{id:string;name:string}>:[];
     const z=zRows[0];
     let family:{id:string;family_name:string}|null=null;
     if(assignment.family_id){
      const fRes=await fetch(base+"/rest/v1/church_families?select=id,family_name&id=eq."+encodeURIComponent(assignment.family_id)+"&jumuia_id=eq."+encodeURIComponent(j.id)+"&status=eq.active&limit=1",{headers:{apikey:anon,Authorization:"Bearer "+access},cache:"no-store"});
      const fRows=fRes.ok?await fRes.json() as Array<{id:string;family_name:string}>:[];
      family=fRows[0]||null;
     }
     if(z)community={jumuia_id:j.id,jumuia_name_snapshot:j.name,zone_id:z.id,zone_name_snapshot:z.name,family_id:family?.id||null,family_name_snapshot:family?.family_name||null};
    }
   }
  }
  const phone=normalizeKenyanPhone(body.phone);
  if(!phone)return NextResponse.json({error:"Enter a valid Safaricom or supported Kenyan mobile number."},{status:400});
  const purpose=body.purpose==="resource"?"resource":body.purpose==="giving"?"giving":null;
  if(!purpose)return NextResponse.json({error:"Select a valid payment option."},{status:400});
  let amount=0,givingIntentId:string|null=null,resourceId:string|null=null,description="",purposeLabel="";
  const headers={apikey:anon,Authorization:"Bearer "+access};
  if(purpose==="giving"){
   const category=typeof body.category==="string"?body.category:"";
   amount=Number(body.amount_kes);
   if(!categories.has(category)||!Number.isSafeInteger(amount)||amount<1||amount>1000000)
    return NextResponse.json({error:"Check the giving category and amount."},{status:400});
   if(category==="Tithe"&&(jumuiaNameEntered.length<2||zoneNameEntered.length<2))
    return NextResponse.json({error:"Select both a verified zone and Jumuiya for this tithe record."},{status:400});
   if(category==="Tithe"){
    const directoryUrl=base+"/rest/v1/jumuia_communities?select=id,name,church_zones!inner(name)&name=eq."+encodeURIComponent(jumuiaNameEntered)+"&status=eq.verified&church_zones.name=eq."+encodeURIComponent(zoneNameEntered)+"&church_zones.status=eq.verified&limit=1";
    const directoryRes=await fetch(directoryUrl,{headers,cache:"no-store"});
    const directoryRows=directoryRes.ok?await directoryRes.json() as Array<{id:string;name:string}>:[];
    if(!directoryRows[0])return NextResponse.json({error:"Select a Jumuiya listed under the selected verified zone."},{status:400});
   }
   const saved=await fetch(base+"/rest/v1/giving_intents",{method:"POST",headers:{...headers,"Content-Type":"application/json",Prefer:"return=representation"},body:JSON.stringify({user_id:user.id,full_name_snapshot:profileName,payer_name_entered:payerName,mpesa_account_name_entered:mpesaAccountName||null,login_id_snapshot:loginId,jumuia_id:community.jumuia_id,jumuia_name_snapshot:community.jumuia_name_snapshot,zone_id:community.zone_id,zone_name_snapshot:community.zone_name_snapshot,family_id:community.family_id,family_name_snapshot:community.family_name_snapshot,jumuia_name_entered:category==="Tithe"?jumuiaNameEntered:null,zone_name_entered:category==="Tithe"?(zoneNameEntered||null):null,giving_category:category,amount_kes:amount,phone,status:"pending"}),cache:"no-store"});
   if(!saved.ok)return NextResponse.json({error:"Unable to create your giving record."},{status:403});
   const rows=await saved.json() as Array<{id:string}>;
   givingIntentId=rows[0]?.id;if(!givingIntentId)return NextResponse.json({error:"Giving record was not created."},{status:502});
   description="Church "+category;purposeLabel=category;
  }else{
   resourceId=typeof body.resource_id==="string"?body.resource_id:"";
   if(!/^[0-9a-f-]{36}$/i.test(resourceId))return NextResponse.json({error:"Select a valid resource."},{status:400});
   const res=await fetch(base+"/rest/v1/faith_resources?select=id,title,resource_type,price_kes,requires_payment,published,expires_at,archived_at,audience_scope,audience_group_slug,audience_zone_id,audience_jumuia_id&id=eq."+resourceId+"&limit=1",{headers,cache:"no-store"});
   if(!res.ok)return NextResponse.json({error:"Unable to verify this resource."},{status:502});
   const rows=await res.json() as Array<{id:string;title:string;resource_type:string;price_kes:number;requires_payment:boolean;published:boolean;expires_at:string|null;archived_at:string|null;audience_scope?:string;audience_group_slug?:string|null;audience_zone_id?:string|null;audience_jumuia_id?:string|null}>;
   const item=rows[0];
   const audience=await getResourceAudienceAccess(base,anon,access);
   if(item&&!canAccessResourceAudience(item,audience))return NextResponse.json({error:"This PDF is reserved for its assigned church group, zone or Jumuiya."},{status:403});
   if(!item||!item.published||item.archived_at||(item.expires_at&&Date.parse(item.expires_at)<=Date.now())||!item.requires_payment)
    return NextResponse.json({error:"This resource is unavailable for purchase."},{status:404});
   amount=Number(item.price_kes);
   const fixed=["mass readings","pamphlets","mass songs"].includes((item.resource_type||"").trim().toLowerCase());
   if(!Number.isSafeInteger(amount)||amount<1||(fixed&&amount!==20))return NextResponse.json({error:"The published resource price is invalid. Contact the church office."},{status:409});
   description=item.title.slice(0,120);purposeLabel=item.title.slice(0,120);
  }
  const reference=newReference();
  const created=await fetch(supabaseUrl("/rest/v1/mpesa_transactions"),{method:"POST",headers:supabaseAdminHeaders({"Content-Type":"application/json",Prefer:"return=representation"}),body:JSON.stringify({user_id:user.id,full_name_snapshot:profileName,payer_name_entered:payerName,profile_name_snapshot:profileName,mpesa_account_name_entered:mpesaAccountName||null,login_id_snapshot:loginId,email_snapshot:user.email||null,jumuia_id:community.jumuia_id,jumuia_name_snapshot:community.jumuia_name_snapshot,zone_id:community.zone_id,zone_name_snapshot:community.zone_name_snapshot,family_id:community.family_id,family_name_snapshot:community.family_name_snapshot,jumuia_name_entered:purpose==="giving"&&purposeLabel==="Tithe"?jumuiaNameEntered:null,zone_name_entered:purpose==="giving"&&purposeLabel==="Tithe"?(zoneNameEntered||null):null,purpose,purpose_label:purposeLabel,giving_intent_id:givingIntentId,resource_id:resourceId,amount_kes:amount,phone,account_reference:reference,status:"initiated"}),cache:"no-store"});
  if(!created.ok)return NextResponse.json({error:"Unable to securely create the payment record."},{status:503});
  const transactionRows=await created.json() as Array<{id:string}>;
  const transaction=transactionRows[0];if(!transaction?.id)return NextResponse.json({error:"Payment record was not created."},{status:503});
  try{
   const stk=await initiateStk({phone,amount,accountReference:reference,transactionDesc:description});
   await fetch(supabaseUrl("/rest/v1/mpesa_transactions?id=eq."+transaction.id),{method:"PATCH",headers:supabaseAdminHeaders({"Content-Type":"application/json",Prefer:"return=minimal"}),body:JSON.stringify({merchant_request_id:stk.MerchantRequestID,checkout_request_id:stk.CheckoutRequestID,status:"pending"}),cache:"no-store"});
   return NextResponse.json({status:"pending",message:stk.CustomerMessage||"STK Push sent. Enter your M-Pesa PIN on your phone to complete payment.",transaction_id:transaction.id,purpose_label:purposeLabel,amount_kes:amount},{status:202,headers:{"Cache-Control":"no-store"}});
  }catch(error){
   const reason=error instanceof Error?error.message:"Safaricom could not initiate the STK request";
   await fetch(supabaseUrl("/rest/v1/rpc/fail_mpesa_payment"),{method:"POST",headers:supabaseAdminHeaders({"Content-Type":"application/json"}),body:JSON.stringify({p_transaction_id:transaction.id,p_result_code:"STK_INIT_FAILED",p_result_description:reason.slice(0,250),p_callback_payload:null}),cache:"no-store"}).catch(()=>undefined);
   return NextResponse.json({error:"Safaricom did not accept the STK request: "+reason.slice(0,180)+". No payment was confirmed; you may retry."},{status:502,headers:{"Cache-Control":"no-store"}});
  }
 }catch{return NextResponse.json({error:"Unable to start the payment. Please try again."},{status:400});}
}
