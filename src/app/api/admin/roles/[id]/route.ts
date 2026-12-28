import {NextRequest,NextResponse} from "next/server";
export async function DELETE(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const token=request.cookies.get("church_access_token")?.value,url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!token||!url||!key)return NextResponse.json({error:"Sign in is required."},{status:401});
 const base=url.replace(/\/$/,""),headers={apikey:key,Authorization:"Bearer "+token};
 const user=await fetch(base+"/auth/v1/user",{headers,cache:"no-store"});if(!user.ok)return NextResponse.json({error:"Your session has expired."},{status:401});
 const check=await fetch(base+"/rest/v1/rpc/is_church_super_admin",{method:"POST",headers:{...headers,"Content-Type":"application/json"},body:"{}",cache:"no-store"});
 if(!check.ok||await check.json()!==true)return NextResponse.json({error:"Only the permanent Master Administrator can remove staff roles."},{status:403});
 const {id}=await params;if(!/^[0-9a-f-]{36}$/i.test(id))return NextResponse.json({error:"Invalid member."},{status:400});
 const response=await fetch(base+"/rest/v1/staff_roles?user_id=eq."+encodeURIComponent(id),{method:"DELETE",headers:{...headers,Prefer:"return=representation"},cache:"no-store"});
 if(!response.ok)return NextResponse.json({error:"The staff role could not be removed."},{status:403});
 const rows=await response.json();if(!rows.length)return NextResponse.json({error:"Staff role not found."},{status:404});
 return NextResponse.json({success:true});
}
