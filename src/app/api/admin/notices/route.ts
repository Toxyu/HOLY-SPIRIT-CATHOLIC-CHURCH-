import {NextRequest,NextResponse} from "next/server";
type Scope={isAdmin:boolean;isFinance:boolean;userId:string;base:string;headers:Record<string,string>;jumuiaIds:string[];zoneIds:string[]};
async function context(request:NextRequest):Promise<Scope|null>{
 const token=request.cookies.get("church_access_token")?.value,url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!token||!url||!key)return null;const base=url.replace(/\\/$/,""),headers={apikey:key,Authorization:"Bearer "+token};
 const auth=await fetch(base+"/auth/v1/user",{headers,cache:"no-store"});if(!auth.ok)return null;const user=await auth.json() as {id:string};
 const roles=await fetch(base+"/rest/v1/staff_roles?select=role&user_id=eq."+encodeURIComponent(user.id),{headers,cache:"no-store"});
 const staff=roles.ok?await roles.json() as Array<{role:string}>:[];
 const isRoot=user.id==="981ec737-0851-48fa-89c6-f26a9792af1f",isAdmin=isRoot||staff.some(r=>r.role==="admin"),isFinance=staff.some(r=>r.role==="finance");
 const assignments=await fetch(base+"/rest/v1/member_community_assignments?select=jumuia_id,membership_role&membership_role=in.(jumuia_leader,zone_leader)&status=eq.active&user_id=eq."+encodeURIComponent(user.id)+"&or=(effective_until.is.null,effective_until.gt."+encodeURIComponent(new Date().toISOString())+")",{headers,cache:"no-store"});
 const rows=assignments.ok?await assignments.json() as Array<{jumuia_id:string;membership_role:string}>:[];
 const jumuiaIds=[...new Set(rows.filter(x=>x.membership_role==="jumuia_leader").map(x=>x.jumuia_id))];
 const zoneSource=[...new Set(rows.filter(x=>x.membership_role==="zone_leader").map(x=>x.jumuia_id))];let zoneIds:string[]=[];
 if(zoneSource.length){const r=await fetch(base+"/rest/v1/jumuia_communities?select=zone_id&id=in.("+zoneSource.join(",")+")",{headers,cache:"no-store"});if(r.ok){const z=await r.json() as Array<{zone_id:string}>;zoneIds=[...new Set(z.map(x=>x.zone_id))];}}
 if(!isAdmin&&!isFinance&&!jumuiaIds.length&&!zoneIds.length)return null;
 return {isAdmin,isFinance,userId:user.id,base,headers,jumuiaIds,zoneIds};
}
export async function GET(request:NextRequest){
 const ctx=await context(request);if(!ctx)return NextResponse.json({error:"Authorised staff or community leadership access is required."},{status:403});
 const query=new URLSearchParams({select:"id,title,body,category,group_slug,jumuia_id,zone_id,published,published_at,created_at,updated_at,expires_at,archived_at",order:"created_at.desc",limit:"300"});
 if(!ctx.isAdmin&&!ctx.isFinance){const scopes:string[]=[];if(ctx.jumuiaIds.length)scopes.push("jumuia_id.in.("+ctx.jumuiaIds.join(",")+")");if(ctx.zoneIds.length)scopes.push("zone_id.in.("+ctx.zoneIds.join(",")+")");query.set("or","("+scopes.join(",")+")");}
 const response=await fetch(ctx.base+"/rest/v1/church_notices?"+query,{headers:ctx.headers,cache:"no-store"});
 if(!response.ok)return NextResponse.json({error:"Unable to load authorised announcements."},{status:403});
 return NextResponse.json(await response.json(),{headers:{"Cache-Control":"private, no-store"}});
}
export async function POST(request:NextRequest){
 const ctx=await context(request);if(!ctx)return NextResponse.json({error:"Authorised access is required."},{status:403});
 if(ctx.isFinance)return NextResponse.json({error:"Finance accounts cannot publish announcements."},{status:403});
 try{
  const body=await request.json(),title=typeof body.title==="string"?body.title.trim():"",content=typeof body.body==="string"?body.body.trim():"";
  const expires=body.expires_at?new Date(body.expires_at):null,publishAt=body.publish_at?new Date(body.publish_at):null;
  const isAdmin=ctx.isAdmin,scope=String(body.scope||"parish"),jumuiaId=body.jumuia_id?String(body.jumuia_id):null,zoneId=body.zone_id?String(body.zone_id):null;
  if(title.length<3||title.length>160||content.length<3||content.length>8000||(expires&&(!Number.isFinite(expires.getTime())||expires.getTime()<=(publishAt?.getTime()??Date.now())))||(publishAt&&(!Number.isFinite(publishAt.getTime())||publishAt.getTime()<=Date.now())))return NextResponse.json({error:"Enter a valid announcement title, message and schedule."},{status:400});
  if(!isAdmin&&((scope==="jumuia"&&(!jumuiaId||!ctx.jumuiaIds.includes(jumuiaId)||zoneId))||(scope==="zone"&&(!zoneId||!ctx.zoneIds.includes(zoneId)||jumuiaId))||!["jumuia","zone"].includes(scope)))return NextResponse.json({error:"You can only publish announcements within your assigned Jumuiya or Zone."},{status:403});
  if(isAdmin&&((scope==="jumuia"&&(!jumuiaId||zoneId))||(scope==="zone"&&(!zoneId||jumuiaId))||(scope==="parish"&&(jumuiaId||zoneId))))return NextResponse.json({error:"Choose one valid announcement scope."},{status:400});
  const payload={title,body:content,category:scope==="jumuia"?"Jumuiya Announcement":scope==="zone"?"Zone Announcement":"General",group_slug:null,jumuia_id:scope==="jumuia"?jumuiaId:null,zone_id:scope==="zone"?zoneId:null,published:true,published_at:publishAt?.toISOString()??new Date().toISOString(),expires_at:expires?.toISOString()??null,created_by:ctx.userId};
  const response=await fetch(ctx.base+"/rest/v1/church_notices",{method:"POST",headers:{...ctx.headers,"Content-Type":"application/json",Prefer:"return=representation"},body:JSON.stringify(payload),cache:"no-store"});
  if(!response.ok)return NextResponse.json({error:"Announcement was rejected by the community permission policy."},{status:403});
  return NextResponse.json({notice:(await response.json())[0]},{status:201});
 }catch{return NextResponse.json({error:"Unable to publish this announcement."},{status:400});}
}
