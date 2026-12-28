import {NextRequest} from "next/server";
import {timingSafeEqual} from "node:crypto";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const revalidate=0;
function secureEqual(received:string,expected:string){const a=Buffer.from(received);const b=Buffer.from(expected);return a.length===b.length&&timingSafeEqual(a,b);}
function reply(text:string){return new Response(text,{status:200,headers:{"Content-Type":"text/plain; charset=utf-8","Cache-Control":"no-store, no-cache, must-revalidate, max-age=0","X-Content-Type-Options":"nosniff"}});}
function clean(value:string,max:number){return value.replace(/[\u0000-\u001f\u007f]/g," ").replace(/\s+/g," ").trim().slice(0,max);}
async function latestAnnouncement(){
 const base=process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,"");const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;if(!base||!key)return null;
 const now=new Date();const query=new URLSearchParams({select:"title,body,category,published_at",published:"eq.true",archived_at:"is.null",published_at:"lte."+now.toISOString(),order:"published_at.desc.nullslast",limit:"1"});
 query.set("or","(expires_at.is.null,expires_at.gt."+now.toISOString()+")");
 try{const r=await fetch(base+"/rest/v1/church_notices?"+query,{headers:{apikey:key},cache:"no-store",signal:AbortSignal.timeout(4500)});if(!r.ok)return null;const rows=await r.json() as Array<{title:string;body:string;category:string;published_at:string|null}>;return rows[0]||null;}catch{return null;}
}
export async function POST(request:NextRequest){
 const expected=process.env.USSD_CALLBACK_SECRET?.trim()||"";if(expected.length<32)return reply("END Service temporarily unavailable. Please use the church website.");
 const raw=await request.text();if(raw.length>4096)return reply("END Invalid request.");
 const contentType=request.headers.get("content-type")||"";let fields:Record<string,unknown>={};
 try{if(contentType.includes("application/json")){const parsed=JSON.parse(raw) as unknown;if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))return reply("END Invalid request format.");fields=parsed as Record<string,unknown>;}else for(const [key,value] of new URLSearchParams(raw))fields[key]=value;}catch{return reply("END Invalid request format.");}
 const headerToken=request.headers.get("x-ussd-secret")||request.headers.get("x-callback-secret")||"";const bearer=(request.headers.get("authorization")||"").replace(/^Bearer\s+/i,"");const bodyToken=typeof fields.token==="string"?fields.token:typeof fields.secret==="string"?fields.secret:"";
 if(![headerToken,bearer,bodyToken].some(value=>value&&secureEqual(value,expected)))return reply("END Not authorised.");
 const sessionId=typeof fields.sessionId==="string"?fields.sessionId:typeof fields.session_id==="string"?fields.session_id:"";
 const serviceCode=typeof fields.serviceCode==="string"?fields.serviceCode:typeof fields.service_code==="string"?fields.service_code:"";
 const phone=typeof fields.phoneNumber==="string"?fields.phoneNumber:typeof fields.phone_number==="string"?fields.phone_number:"";
 const text=typeof fields.text==="string"?fields.text:"";
 if(!sessionId||sessionId.length>160||!serviceCode||serviceCode.length>32||!/^(\+?254|0)?[17]\d{8}$/.test(phone.replace(/[\s()-]/g,""))||text.length>500)return reply("END We could not validate this session. Please dial again.");
 const parts=text===""?[]:text.split("*");
 if(parts.length===0)return reply("CON HOLY SPIRIT CATHOLIC CHURCH\n1. Giving\n2. Today's announcement\n0. Exit");
 if(parts[0]==="0")return reply("END Thank you for connecting with Holy Spirit Catholic Church.");
 if(parts[0]==="2"){
  const item=await latestAnnouncement();if(!item)return reply("END TODAY'S UPDATE\nNo current published announcement is available. Please check the church website.");
  const stamp=item.published_at?new Intl.DateTimeFormat("en-KE",{dateStyle:"medium",timeZone:"Africa/Nairobi"}).format(new Date(item.published_at)):"";
  return reply("END TODAY'S CHURCH UPDATE"+(stamp?" · "+stamp:"")+"\n"+clean(item.title,100)+"\n"+clean(item.body,650)+"\nHoly Spirit Catholic Church");
 }
 if(parts[0]==="1"){
  if(parts.length===1)return reply("CON GIVING\n1. Tithe\n2. Offering\n3. Contribute\n0. Back");
  if(parts[1]==="0")return reply("CON HOLY SPIRIT CATHOLIC CHURCH\n1. Giving\n2. Today's announcement\n0. Exit");
  if(parts[1]==="1")return reply("END TITHE\nTithe requires a signed-in member account with an approved Jumuiya and verified zone. Complete securely at holy-spirit-church.vercel.app/giving");
  if(parts[1]==="2")return reply("END OFFERING\nMake your offering through the secure church giving page: holy-spirit-church.vercel.app/giving. Sign in to receive your official receipt.");
  if(parts[1]==="3"){
   if(parts.length===2)return reply("CON CONTRIBUTION\n1. Thanksgiving\n2. Building fund\n3. Pastoral care\n4. Community outreach\n0. Back");
   const options:Record<string,string>={"1":"Thanksgiving","2":"Building fund","3":"Pastoral care","4":"Community outreach"};
   if(parts[2]==="0")return reply("CON GIVING\n1. Tithe\n2. Offering\n3. Contribute\n0. Back");
   const category=options[parts[2]];if(category)return reply("END "+category.toUpperCase()+"\nContinue securely at holy-spirit-church.vercel.app/giving. Sign in before payment to receive your official receipt.");
  }
 }
 return reply("END Invalid selection. Please dial again.");
}
