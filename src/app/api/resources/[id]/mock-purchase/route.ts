import {NextRequest,NextResponse} from "next/server";

export const runtime="nodejs";

/**
 * Explicit MOCK purchase flow. This endpoint never contacts a payment provider,
 * creates no payment receipt and records no real transaction. It only simulates
 * the requested push experience and returns a short-lived PDF URL for testing.
 */
export async function POST(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 if(!/^[0-9a-f-]{36}$/i.test(id))return NextResponse.json({error:"Invalid publication."},{status:400});
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
 const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!url||!key)return NextResponse.json({error:"Publication service is not configured."},{status:503});
 try{
  const body=await request.json();
  const phone=typeof body.phone==="string"?body.phone.replace(/[\\s+]/g,""):"";
  const amount=Number(body.amount_kes);
  if(!/^(?:0[17]\\d{8}|254[17]\\d{8})$/.test(phone)||!Number.isInteger(amount)||amount<1||amount>1000000)
   return NextResponse.json({error:"Enter a valid Kenyan phone number and amount."},{status:400});
  const base=url.endsWith("/")?url.slice(0,-1):url;
  const resourceResponse=await fetch(base+"/rest/v1/faith_resources?select=id,title,storage_path,price_kes,requires_payment,published&id=eq."+id+"&limit=1",{headers:{apikey:key},cache:"no-store"});
  if(!resourceResponse.ok)return NextResponse.json({error:"Unable to verify this publication."},{status:502});
  const rows=await resourceResponse.json();
  const resource=rows[0];
  if(!resource||!resource.published||!resource.storage_path)return NextResponse.json({error:"This publication is not available."},{status:404});
  if(!resource.requires_payment||Number(resource.price_kes)!==amount)
   return NextResponse.json({error:"Enter the exact published price for this item."},{status:400});
  const signResponse=await fetch(base+"/storage/v1/object/sign/faith-resources/"+encodeURIComponent(resource.storage_path),{
   method:"POST",
   headers:{apikey:key,"Content-Type":"application/json"},
   body:JSON.stringify({expiresIn:300}),
   cache:"no-store"
  });
  if(!signResponse.ok)return NextResponse.json({error:"The PDF could not be prepared for printing."},{status:502});
  const signed=await signResponse.json();
  const signedPath=signed.signedURL||signed.signedUrl;
  if(typeof signedPath!=="string")return NextResponse.json({error:"The PDF link could not be created."},{status:502});
  const downloadUrl=signedPath.startsWith("http")?signedPath:base+"/storage/v1"+(signedPath.startsWith("/")?signedPath:"/"+signedPath);
  return NextResponse.json({
   mode:"mock",
   simulated:true,
   charged:false,
   receipt_issued:false,
   message:"MOCK PUSH ONLY. No payment provider was contacted and no money was charged.",
   phone,
   amount_kes:amount,
   title:resource.title,
   download_url:downloadUrl
  },{headers:{"Cache-Control":"no-store"},status:200});
 }catch{
  return NextResponse.json({error:"Unable to simulate this purchase."},{status:400});
 }
}
