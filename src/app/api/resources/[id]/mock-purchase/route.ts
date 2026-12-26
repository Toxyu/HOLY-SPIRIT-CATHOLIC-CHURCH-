import {NextRequest,NextResponse} from "next/server";

export const runtime="nodejs";

/**
 * A deliberately non-financial mock purchase:
 * - requires an authenticated member
 * - validates the published price and Kenyan phone number
 * - grants only a short-lived, user-bound preview entitlement
 * - never contacts a payment provider or creates a payment receipt
 */
export async function POST(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 if(process.env.NODE_ENV==="production")return NextResponse.json({error:"Paid PDF checkout is temporarily unavailable until live payment verification is enabled. No payment has been taken."},{status:503,headers:{"Cache-Control":"no-store"}});
 const {id}=await params;
 if(!/^[0-9a-f-]{36}$/i.test(id))return NextResponse.json({error:"Invalid publication."},{status:400});
 const access=request.cookies.get("church_access_token")?.value;
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
 const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!access)return NextResponse.json({error:"Sign in before using the mock purchase preview."},{status:401});
 if(!url||!key)return NextResponse.json({error:"Publication service is not configured."},{status:503});
 try{
  const body=await request.json();
  const phone=typeof body.phone==="string"?body.phone.replace(/[\s+]/g,""):"";
  const amount=Number(body.amount_kes);
  if(!/^(?:0[17]\d{8}|254[17]\d{8})$/.test(phone)||!Number.isSafeInteger(amount)||amount<1||amount>1000000)
   return NextResponse.json({error:"Enter a valid Kenyan phone number and amount."},{status:400});
  const base=url.endsWith("/")?url.slice(0,-1):url;
  const headers={apikey:key,Authorization:"Bearer "+access};
  const userResponse=await fetch(base+"/auth/v1/user",{headers,cache:"no-store"});
  if(!userResponse.ok)return NextResponse.json({error:"Your session has expired. Sign in again."},{status:401});
  const user=await userResponse.json();
  if(typeof user.id!=="string")return NextResponse.json({error:"Unable to verify your member account."},{status:401});
  const resourceResponse=await fetch(base+"/rest/v1/faith_resources?select=id,title,description,resource_type,storage_path,price_kes,requires_payment,published,expires_at,archived_at&id=eq."+id+"&limit=1",{headers,cache:"no-store"});
  if(!resourceResponse.ok)return NextResponse.json({error:"Unable to verify this publication."},{status:502});
  const rows=await resourceResponse.json();
  const resource=rows[0];
  if(!resource||!resource.published||resource.archived_at||(resource.expires_at&&Date.parse(resource.expires_at)<=Date.now())||!resource.storage_path)return NextResponse.json({error:"This publication is not available."},{status:404});
  const fixedPriceCategories=["mass readings","pamphlets","mass songs"];
  const fixedPrice=fixedPriceCategories.includes(String(resource.resource_type||"").trim().toLowerCase());
  if(!resource.requires_payment||Number(resource.price_kes)!==amount||(fixedPrice&&amount!==20))
   return NextResponse.json({error:fixedPrice?"Mass Readings, Pamphlets and Mass Songs are priced at KES 20. Enter 20 to continue.":"Enter the exact published price for this item."},{status:400});
  const expiresAt=new Date(Date.now()+5*60*1000).toISOString();
  const accessResponse=await fetch(base+"/rest/v1/mock_resource_access",{
   method:"POST",
   headers:{...headers,"Content-Type":"application/json",Prefer:"return=minimal"},
   body:JSON.stringify({user_id:user.id,resource_id:id,amount_kes:amount,expires_at:expiresAt}),
   cache:"no-store"
  });
  if(!accessResponse.ok)return NextResponse.json({error:"The temporary mock access could not be created. Sign in again and retry."},{status:403});
  const encodedPath=resource.storage_path.split("/").map((part:string)=>encodeURIComponent(part)).join("/");
  const signResponse=await fetch(base+"/storage/v1/object/sign/faith-resources/"+encodedPath,{
   method:"POST",
   headers:{...headers,"Content-Type":"application/json"},
   body:JSON.stringify({expiresIn:300,download:true}),
   cache:"no-store"
  });
  if(!signResponse.ok)return NextResponse.json({error:"The PDF could not be prepared. Check the temporary access policy and try again."},{status:403});
  const signed=await signResponse.json();
  const signedPath=signed.signedURL||signed.signedUrl;
  if(typeof signedPath!=="string")return NextResponse.json({error:"The PDF link could not be created."},{status:502});
  const downloadUrl=signedPath.startsWith("http")?signedPath:base+"/storage/v1"+(signedPath.startsWith("/")?signedPath:"/"+signedPath);
  return NextResponse.json({
   mode:"mock",push_status:"SIMULATED",charged:false,receipt_issued:false,
   access_expires_at:expiresAt,title:resource.title,download_url:downloadUrl,
   message:"MOCK PAYMENT CONFIRMED. No provider was contacted and no money was charged. Temporary PDF access expires in five minutes."
  },{headers:{"Cache-Control":"no-store"},status:200});
 }catch{
  return NextResponse.json({error:"Unable to simulate this purchase."},{status:400});
 }
}
