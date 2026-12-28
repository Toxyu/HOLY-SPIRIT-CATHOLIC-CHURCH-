import {NextRequest,NextResponse} from "next/server";
async function context(request:NextRequest){
 const token=request.cookies.get("church_access_token")?.value,url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!token||!url||!key)return null;const base=url.replace(/\/$/,""),headers={apikey:key,Authorization:"Bearer "+token};
 const user=await fetch(base+"/auth/v1/user",{headers,cache:"no-store"});if(!user.ok)return null;
 const rolesResponse=await fetch(base+"/rest/v1/staff_roles?select=role&user_id=eq."+encodeURIComponent((await user.json()).id),{headers,cache:"no-store"});
 const roles=rolesResponse.ok?await rolesResponse.json():[];
 return roles.some((row:{role:string})=>row.role==="admin")?{base,headers}:null;
}
export async function PATCH(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const ctx=await context(request);if(!ctx)return NextResponse.json({error:"Administrator access is required."},{status:403});
 const {id}=await params;if(!/^[0-9a-f-]{36}$/i.test(id))return NextResponse.json({error:"Invalid notice."},{status:400});
 try{
  const body=await request.json(),patch:Record<string,unknown>={};
  for(const key of ["title","body","category","group_slug","published","published_at","expires_at","archived_at"])if(key in body)patch[key]=body[key];
  if(!Object.keys(patch).length)return NextResponse.json({error:"No notice changes supplied."},{status:400});
  if("title" in patch&&(typeof patch.title!=="string"||patch.title.trim().length<3||patch.title.trim().length>160))return NextResponse.json({error:"Notice title must be 3–160 characters."},{status:400});
  if("body" in patch&&(typeof patch.body!=="string"||patch.body.trim().length<3||patch.body.length>8000))return NextResponse.json({error:"Notice text must be 3–8,000 characters."},{status:400});
  if("category" in patch&&(typeof patch.category!=="string"||patch.category.trim().length<2||patch.category.trim().length>60))return NextResponse.json({error:"Enter a valid notice category."},{status:400});
  if("group_slug" in patch&&patch.group_slug!==null&&!["cwa","cma","mym","ysc","youth"].includes(String(patch.group_slug)))return NextResponse.json({error:"Choose a valid church group."},{status:400});
  const response=await fetch(ctx.base+"/rest/v1/church_notices?id=eq."+id,{method:"PATCH",headers:{...ctx.headers,"Content-Type":"application/json",Prefer:"return=representation"},body:JSON.stringify(patch),cache:"no-store"});
  if(!response.ok)return NextResponse.json({error:"Notice update was rejected."},{status:403});
  const rows=await response.json();if(!rows.length)return NextResponse.json({error:"Notice not found."},{status:404});
  return NextResponse.json({notice:rows[0]});
 }catch{return NextResponse.json({error:"Unable to update this notice."},{status:400});}
}
export async function DELETE(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const ctx=await context(request);if(!ctx)return NextResponse.json({error:"Administrator access is required."},{status:403});
 const {id}=await params;if(!/^[0-9a-f-]{36}$/i.test(id))return NextResponse.json({error:"Invalid notice."},{status:400});
 const response=await fetch(ctx.base+"/rest/v1/church_notices?id=eq."+id,{method:"DELETE",headers:{...ctx.headers,Prefer:"return=representation"},cache:"no-store"});
 if(!response.ok)return NextResponse.json({error:"Notice could not be deleted."},{status:403});
 const rows=await response.json();if(!rows.length)return NextResponse.json({error:"Notice not found."},{status:404});
 return NextResponse.json({success:true});
}
