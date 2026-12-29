import {NextRequest,NextResponse} from "next/server";
async function context(request:NextRequest){
 const token=request.cookies.get("church_access_token")?.value,url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!token||!url||!key)return null;const base=url.replace(/\/$/,""),headers={apikey:key,Authorization:"Bearer "+token};
 const u=await fetch(base+"/auth/v1/user",{headers,cache:"no-store"});if(!u.ok)return null;const user=await u.json();
 const rr=await fetch(base+"/rest/v1/staff_roles?select=role&user_id=eq."+user.id,{headers,cache:"no-store"});const roles=rr.ok?await rr.json():[];
 const isAdmin=user.id==="981ec737-0851-48fa-89c6-f26a9792af1f"||roles.some((x:{role:string})=>x.role==="admin");
 const membership=await fetch(base+"/rest/v1/group_memberships?select=group_slug,membership_role&membership_role=in.(coordinator,moderator,leader)&status=eq.active&user_id=eq."+encodeURIComponent(user.id),{headers,cache:"no-store"});
 const rows=membership.ok?await membership.json() as Array<{group_slug:string}>:[];
 const managedGroups=[...new Set(rows.map(row=>row.group_slug).filter(Boolean))];
 return isAdmin||managedGroups.length?{base,key,token,isAdmin,managedGroups}:null;
}
export async function PATCH(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const ctx=await context(request);if(!ctx)return NextResponse.json({error:"Master administrator access is required."},{status:403});
 const {id}=await params;if(!/^[0-9a-f-]{36}$/i.test(id))return NextResponse.json({error:"Invalid post."},{status:400});
 try{
  const current=await fetch(ctx.base+"/rest/v1/church_media_posts?select=id,group_slug&id=eq."+id,{headers:{apikey:ctx.key,Authorization:"Bearer "+ctx.token},cache:"no-store"});
  if(!current.ok)return NextResponse.json({error:"Unable to verify post scope."},{status:502});
  const existing=(await current.json())[0] as {group_slug:string|null}|undefined;
  if(!existing)return NextResponse.json({error:"Post not found."},{status:404});
  if(!ctx.isAdmin&&(!existing.group_slug||!ctx.managedGroups.includes(existing.group_slug)))return NextResponse.json({error:"You can only edit content belonging to a group you lead."},{status:403});
  const body=await request.json(),patch:Record<string,unknown>={};
  if(!ctx.isAdmin&&("group_slug" in body&&body.group_slug!==existing.group_slug))return NextResponse.json({error:"Group leaders cannot move content between groups."},{status:403});
  for(const k of ["title","excerpt","body","category","post_type","group_slug","event_starts_at","event_ends_at","published","published_at","expires_at","archived_at"])if(k in body)patch[k]=body[k];
  if(!Object.keys(patch).length)return NextResponse.json({error:"No changes supplied."},{status:400});
  const r=await fetch(ctx.base+"/rest/v1/church_media_posts?id=eq."+id,{method:"PATCH",headers:{apikey:ctx.key,Authorization:"Bearer "+ctx.token,"Content-Type":"application/json",Prefer:"return=representation"},body:JSON.stringify(patch),cache:"no-store"});
  if(!r.ok)return NextResponse.json({error:"Post update was rejected."},{status:403});return NextResponse.json({post:(await r.json())[0]});
 }catch{return NextResponse.json({error:"Unable to update this post."},{status:400});}
}
export async function DELETE(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const ctx=await context(request);if(!ctx)return NextResponse.json({error:"Master administrator access is required."},{status:403});
 const {id}=await params;if(!/^[0-9a-f-]{36}$/i.test(id))return NextResponse.json({error:"Invalid post."},{status:400});
 const read=await fetch(ctx.base+"/rest/v1/church_media_posts?select=media,group_slug&id=eq."+id,{headers:{apikey:ctx.key,Authorization:"Bearer "+ctx.token},cache:"no-store"});
 if(!read.ok)return NextResponse.json({error:"Unable to read media attachments."},{status:502});
 const rows=await read.json();
 if(!ctx.isAdmin&&(!rows[0]?.group_slug||!ctx.managedGroups.includes(rows[0].group_slug)))return NextResponse.json({error:"You can only delete content belonging to a group you lead."},{status:403});
 const paths=(rows[0]?.media||[]).map((m:{path?:string})=>m.path).filter(Boolean);
 if(paths.length)await fetch(ctx.base+"/storage/v1/object/church-media",{method:"DELETE",headers:{apikey:ctx.key,Authorization:"Bearer "+ctx.token,"Content-Type":"application/json"},body:JSON.stringify({prefixes:paths}),cache:"no-store"});
 const deleted=await fetch(ctx.base+"/rest/v1/church_media_posts?id=eq."+id,{method:"DELETE",headers:{apikey:ctx.key,Authorization:"Bearer "+ctx.token},cache:"no-store"});
 if(!deleted.ok)return NextResponse.json({error:"Post could not be deleted."},{status:403});return NextResponse.json({success:true});
}
