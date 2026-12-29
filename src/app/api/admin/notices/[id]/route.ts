import {NextRequest,NextResponse} from "next/server";
async function context(request:NextRequest){
 const token=request.cookies.get("church_access_token")?.value,url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!token||!url||!key)return null;const base=url.replace(/\\/$/,""),headers={apikey:key,Authorization:"Bearer "+token};
 const auth=await fetch(base+"/auth/v1/user",{headers,cache:"no-store"});if(!auth.ok)return null;const user=await auth.json() as {id:string};
 const rr=await fetch(base+"/rest/v1/staff_roles?select=role&user_id=eq."+encodeURIComponent(user.id),{headers,cache:"no-store"}),roles=rr.ok?await rr.json() as Array<{role:string}>:[];
 const isAdmin=user.id==="981ec737-0851-48fa-89c6-f26a9792af1f"||roles.some(x=>x.role==="admin");
 const ar=await fetch(base+"/rest/v1/member_community_assignments?select=jumuia_id,membership_role&membership_role=in.(jumuia_leader,zone_leader)&status=eq.active&user_id=eq."+encodeURIComponent(user.id)+"&or=(effective_until.is.null,effective_until.gt."+encodeURIComponent(new Date().toISOString())+")",{headers,cache:"no-store"});
 const assignments=ar.ok?await ar.json() as Array<{jumuia_id:string;membership_role:string}>:[];
 const jumuiaIds=[...new Set(assignments.filter(x=>x.membership_role==="jumuia_leader").map(x=>x.jumuia_id))],zoneSource=[...new Set(assignments.filter(x=>x.membership_role==="zone_leader").map(x=>x.jumuia_id))];let zoneIds:string[]=[];
 if(zoneSource.length){const z=await fetch(base+"/rest/v1/jumuia_communities?select=zone_id&id=in.("+zoneSource.join(",")+")",{headers,cache:"no-store"});if(z.ok){const rows=await z.json() as Array<{zone_id:string}>;zoneIds=[...new Set(rows.map(x=>x.zone_id))];}}
 return isAdmin||jumuiaIds.length||zoneIds.length?{base,headers,isAdmin,jumuiaIds,zoneIds}:null;
}
export async function PATCH(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const ctx=await context(request);if(!ctx)return NextResponse.json({error:"Authorised announcement access is required."},{status:403});
 const {id}=await params;if(!/^[0-9a-f-]{36}$/i.test(id))return NextResponse.json({error:"Invalid announcement."},{status:400});
 try{
  const body=await request.json(),current=await fetch(ctx.base+"/rest/v1/church_notices?select=id,jumuia_id,zone_id&id=eq."+id,{headers:ctx.headers,cache:"no-store"});
  if(!current.ok)return NextResponse.json({error:"Unable to verify announcement scope."},{status:502});
  const rows=await current.json() as Array<{id:string;jumuia_id:string|null;zone_id:string|null}>,existing=rows[0];if(!existing)return NextResponse.json({error:"Announcement not found."},{status:404});
  const authorised=ctx.isAdmin||(existing.jumuia_id!==null&&ctx.jumuiaIds.includes(existing.jumuia_id))||(existing.zone_id!==null&&ctx.zoneIds.includes(existing.zone_id));
  if(!authorised)return NextResponse.json({error:"You can only edit announcements for your assigned community or zone."},{status:403});
  const patch:Record<string,unknown>={};
  for(const key of ["title","body","category","published","published_at","expires_at","archived_at"])if(key in body)patch[key]=body[key];
  if(ctx.isAdmin){for(const key of ["jumuia_id","zone_id","group_slug"])if(key in body)patch[key]=body[key];}
  else if("jumuia_id" in body||"zone_id" in body||"group_slug" in body)return NextResponse.json({error:"Community leaders cannot change announcement ownership or scope."},{status:403});
  if("title" in patch&&(typeof patch.title!=="string"||patch.title.trim().length<3||patch.title.trim().length>160))return NextResponse.json({error:"Title must be 3–160 characters."},{status:400});
  if("body" in patch&&(typeof patch.body!=="string"||patch.body.trim().length<3||patch.body.length>8000))return NextResponse.json({error:"Announcement must be 3–8,000 characters."},{status:400});
  patch.updated_at=new Date().toISOString();
  const response=await fetch(ctx.base+"/rest/v1/church_notices?id=eq."+id,{method:"PATCH",headers:{...ctx.headers,"Content-Type":"application/json",Prefer:"return=representation"},body:JSON.stringify(patch),cache:"no-store"});
  if(!response.ok)return NextResponse.json({error:"Announcement update was rejected."},{status:403});
  const updated=await response.json();if(!updated.length)return NextResponse.json({error:"Announcement not found."},{status:404});
  return NextResponse.json({notice:updated[0]});
 }catch{return NextResponse.json({error:"Unable to update this announcement."},{status:400});}
}
export async function DELETE(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const ctx=await context(request);if(!ctx)return NextResponse.json({error:"Authorised announcement access is required."},{status:403});
 const {id}=await params;if(!/^[0-9a-f-]{36}$/i.test(id))return NextResponse.json({error:"Invalid announcement."},{status:400});
 const current=await fetch(ctx.base+"/rest/v1/church_notices?select=id,jumuia_id,zone_id&id=eq."+id,{headers:ctx.headers,cache:"no-store"});if(!current.ok)return NextResponse.json({error:"Unable to verify announcement scope."},{status:502});
 const rows=await current.json() as Array<{id:string;jumuia_id:string|null;zone_id:string|null}>,existing=rows[0];if(!existing)return NextResponse.json({error:"Announcement not found."},{status:404});
 if(!ctx.isAdmin&&!((existing.jumuia_id!==null&&ctx.jumuiaIds.includes(existing.jumuia_id))||(existing.zone_id!==null&&ctx.zoneIds.includes(existing.zone_id))))return NextResponse.json({error:"You can only delete announcements for your assigned community or zone."},{status:403});
 const response=await fetch(ctx.base+"/rest/v1/church_notices?id=eq."+id,{method:"DELETE",headers:{...ctx.headers,Prefer:"return=representation"},cache:"no-store"});
 if(!response.ok)return NextResponse.json({error:"Announcement could not be deleted."},{status:403});
 const deleted=await response.json();if(!deleted.length)return NextResponse.json({error:"Announcement not found."},{status:404});
 return NextResponse.json({success:true});
}
