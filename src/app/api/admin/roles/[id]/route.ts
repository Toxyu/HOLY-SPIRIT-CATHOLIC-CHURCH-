import {NextRequest,NextResponse} from "next/server";
export async function DELETE(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const access=request.cookies.get("church_access_token")?.value;const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!access||!url||!key)return NextResponse.json({error:"Sign in is required."},{status:401});
 const {id}=await params;if(!/^[0-9a-f-]{36}$/i.test(id))return NextResponse.json({error:"Invalid member."},{status:400});
 const base=url.endsWith("/")?url.slice(0,-1):url;
 const targetResponse=await fetch(base+"/rest/v1/staff_roles?select=role&user_id=eq."+id,{headers:{apikey:key,Authorization:"Bearer "+access},cache:"no-store"});
 const targetRoles=targetResponse.ok?await targetResponse.json():[];
 if(targetRoles[0]?.role==="admin"){const adminsResponse=await fetch(base+"/rest/v1/staff_roles?select=user_id&role=eq.admin",{headers:{apikey:key,Authorization:"Bearer "+access},cache:"no-store"});const admins=adminsResponse.ok?await adminsResponse.json():[];if(admins.length<=1)return NextResponse.json({error:"The last administrator cannot be removed."},{status:409});}
 const response=await fetch(base+"/rest/v1/staff_roles?user_id=eq."+id,{method:"DELETE",headers:{apikey:key,Authorization:"Bearer "+access,Prefer:"return=representation"},cache:"no-store"});
 if(!response.ok)return NextResponse.json({error:"Only an authorised administrator can remove staff roles."},{status:403});
 const rows=await response.json();if(!rows.length)return NextResponse.json({error:"Staff role not found."},{status:404});
 return NextResponse.json({success:true});
}
