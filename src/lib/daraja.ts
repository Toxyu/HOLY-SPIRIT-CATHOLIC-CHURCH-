import { createHash, randomUUID } from "node:crypto";

const env = (key: string) => process.env[key]?.trim() || "";
export const darajaConfigured = () =>
  ["MPESA_CONSUMER_KEY","MPESA_CONSUMER_SECRET","MPESA_SHORTCODE","MPESA_PASSKEY","MPESA_CALLBACK_URL","SUPABASE_SERVICE_ROLE_KEY","NEXT_PUBLIC_SUPABASE_URL"].every(env) &&
  ["sandbox","production"].includes(env("MPESA_ENVIRONMENT"));

const apiBase = () => env("MPESA_ENVIRONMENT")==="production"
  ? "https://api.safaricom.co.ke" : "https://sandbox.safaricom.co.ke";

export function normalizeKenyanPhone(input: unknown): string | null {
 const raw=typeof input==="string"?input.replace(/[\s()+-]/g,""):"";
 const normalized=raw.startsWith("0")?"254"+raw.slice(1):raw;
 return /^254[17]\d{8}$/.test(normalized)?normalized:null;
}
export function supabaseAdminHeaders(extra:Record<string,string>={}) {
 const key=env("SUPABASE_SERVICE_ROLE_KEY");
 return {apikey:key,Authorization:"Bearer "+key,...extra};
}
export function supabaseUrl(path:string) {
 return env("NEXT_PUBLIC_SUPABASE_URL").replace(/\/$/,"")+path;
}
let cachedAccessToken="";\nlet accessTokenExpiresAt=0;\nasync function accessToken() {\n if(cachedAccessToken&&Date.now()<accessTokenExpiresAt-60_000)return cachedAccessToken;
 const credentials=Buffer.from(env("MPESA_CONSUMER_KEY")+":"+env("MPESA_CONSUMER_SECRET")).toString("base64");
 const response=await fetch(apiBase()+"/oauth/v1/generate?grant_type=client_credentials",{
  headers:{Authorization:"Basic "+credentials},cache:"no-store"
 });
 if(!response.ok) throw new Error("Daraja authentication failed");
 const data=await response.json() as {access_token?:string;expires_in?:string|number};
 if(!data.access_token) throw new Error("Daraja did not return an access token");
 cachedAccessToken=data.access_token;
 const lifetime=Number(data.expires_in)||3600;
 accessTokenExpiresAt=Date.now()+Math.max(60,lifetime)*1000;
 return cachedAccessToken;
}
function darajaTimestamp(date=new Date()) {
 // Daraja expects the timestamp in East Africa Time (UTC+03:00), not the
 // Vercel runtime's host timezone (normally UTC).
 const parts=new Intl.DateTimeFormat("en-GB",{
  timeZone:"Africa/Nairobi",year:"numeric",month:"2-digit",day:"2-digit",
  hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"
 }).formatToParts(date);
 const value=(type:Intl.DateTimeFormatPartTypes)=>parts.find(part=>part.type===type)?.value||"";
 return value("year")+value("month")+value("day")+value("hour")+value("minute")+value("second");
}
function password(timestamp:string) {
 return Buffer.from(env("MPESA_SHORTCODE")+env("MPESA_PASSKEY")+timestamp).toString("base64");
}
export async function initiateStk(input:{
 phone:string;amount:number;accountReference:string;transactionDesc:string;
}) {
 const token=await accessToken();
 const timestamp=darajaTimestamp();
 const payload={
  BusinessShortCode:env("MPESA_SHORTCODE"),Password:password(timestamp),Timestamp:timestamp,
  TransactionType:env("MPESA_TRANSACTION_TYPE")||"CustomerPayBillOnline",
  Amount:input.amount,PartyA:input.phone,PartyB:env("MPESA_SHORTCODE"),
  PhoneNumber:input.phone,CallBackURL:env("MPESA_CALLBACK_URL"),
  AccountReference:input.accountReference.slice(0,12),
  TransactionDesc:input.transactionDesc.slice(0,13)
 };
 const response=await fetch(apiBase()+"/mpesa/stkpush/v1/processrequest",{
  method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
  body:JSON.stringify(payload),cache:"no-store",signal:AbortSignal.timeout(15000)
 });
 const result=await response.json() as Record<string,unknown>;
 if(!response.ok||result.ResponseCode!=="0") {
  const reason=typeof result.errorMessage==="string"?result.errorMessage:
   typeof result.ResponseDescription==="string"?result.ResponseDescription:
   "Safaricom rejected the STK request";
  throw new Error(reason.slice(0,180));
 }
 if(typeof result.MerchantRequestID!=="string"||typeof result.CheckoutRequestID!=="string")
  throw new Error("Safaricom accepted the request without returning its checkout identifiers");
 return result as {MerchantRequestID:string;CheckoutRequestID:string;ResponseCode:string;ResponseDescription:string;CustomerMessage?:string};
}
export async function queryStk(checkoutRequestId:string) {
 const token=await accessToken();
 const timestamp=darajaTimestamp();
 const response=await fetch(apiBase()+"/mpesa/stkpushquery/v1/query",{
  method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
  body:JSON.stringify({BusinessShortCode:env("MPESA_SHORTCODE"),Password:password(timestamp),Timestamp:timestamp,CheckoutRequestID:checkoutRequestId}),
  cache:"no-store"
 });
 const data=await response.json() as Record<string,unknown>;
 if(!response.ok) throw new Error("Daraja transaction verification is temporarily unavailable");
 return data;
}
export const newReference=()=> "HSC"+randomUUID().replace(/-/g,"").slice(0,9).toUpperCase();
export const safeCallbackHash=(value:unknown)=>createHash("sha256").update(JSON.stringify(value??{})).digest("hex");
