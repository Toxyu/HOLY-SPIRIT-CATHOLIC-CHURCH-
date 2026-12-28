import {NextRequest,NextResponse} from "next/server";
async function rootContext(request:NextRequest){
 const token=request.cookies.get("church_access_token")?.value,url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!token||!url||!key)return null;
 const base=url.replace(/\/$/,""),headers={apikey:key,Authorization:"Bearer "+token};
 const user=await fetch(base+"/auth/v1/user",{headers,cache:"no-store"});if(!user.ok)return null;
 const check=await fetch(base+"/rest/v1/rpc/is_church_super_admin",{method:"POST",headers:{...headers,"Content-Type":"application/json"},body:"{}",cache:"no-store"});
 if(!check.ok||await check.json()!==true)return null;
 return {base,headers};
}
export async function GET(request:NextRequest){
 const ctx=await rootContext(request);if(!ctx)return NextResponse.json({error:"Only the permanent Master Administrator can manage staff roles."},{status:403});
 const response=await fetch(ctx.base+"/rest/v1/staff_roles?select=user_id,role,created_at&order=created_at.desc",{headers:ctx.headers,cache:"no-store"});
 if(!response.ok)return NextResponse.json({error:"Unable to load staff roles."},{status:502});
 return NextResponse.json(await response.json(),{headers:{"Cache-Control":"private, no-store"}});
}
export async function POST(request:NextRequest){
 const ctx=await rootContext(request);if(!ctx)return NextResponse.json({error:"Only the permanent Master Administrator can assign or change staff roles."},{status:403});
 try{
  const body=await request.json(),userId=typeof body.user_id==="string"?body.user_id:"",role=typeof body.role==="string"?body.role:"";
  if(!/^[0-9a-f-]{36}$/i.test(userId)||!["admin","pastor","editor","finance"].includes(role))return NextResponse.json({error:"Choose a valid member and staff role."},{status:400});
  const response=await fetch(ctx.base+"/rest/v1/staff_roles?on_conflict=user_id",{method:"POST",headers:{...ctx.headers,"Content-Type":"application/json",Prefer:"resolution=merge-duplicates,return=representation"},body:JSON.stringify({user_id:userId,role}),cache:"no-store"});
  if(!response.ok)return NextResponse.json({error:"Role assignment was rejected by the database."},{status:403});
  return NextResponse.json({role:(await response.json())[0]},{status:201});
 }catch{return NextResponse.json({error:"Unable to assign staff role."},{status:400});}
}
