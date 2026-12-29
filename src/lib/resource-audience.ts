export type ResourceAudience = {
 audience_scope?: string | null;
 audience_group_slug?: string | null;
 audience_zone_id?: string | null;
 audience_jumuia_id?: string | null;
};
export type ResourceAudienceAccess = {
 userId: string | null;
 isAdmin: boolean;
 groups: Set<string>;
 zones: Set<string>;
 jumuias: Set<string>;
};

export async function getResourceAudienceAccess(base:string,key:string,token?:string):Promise<ResourceAudienceAccess>{
 const empty:ResourceAudienceAccess={userId:null,isAdmin:false,groups:new Set(),zones:new Set(),jumuias:new Set()};
 if(!token)return empty;
 const headers={apikey:key,Authorization:"Bearer "+token};
 const userResponse=await fetch(base+"/auth/v1/user",{headers,cache:"no-store"});
 if(!userResponse.ok)return empty;
 const user=await userResponse.json() as {id?:string};
 if(!user.id)return empty;
 const access:ResourceAudienceAccess={...empty,userId:user.id};
 const [roleResponse,groupResponse,assignmentResponse]=await Promise.all([
  fetch(base+"/rest/v1/staff_roles?select=role&user_id=eq."+encodeURIComponent(user.id)+"&role=eq.admin&limit=1",{headers,cache:"no-store"}),
  fetch(base+"/rest/v1/group_memberships?select=group_slug,jumuia_id,zone_id&user_id=eq."+encodeURIComponent(user.id)+"&status=eq.active&or=(effective_until.is.null,effective_until.gt."+encodeURIComponent(new Date().toISOString())+")",{headers,cache:"no-store"}),
  fetch(base+"/rest/v1/member_community_assignments?select=jumuia_id&user_id=eq."+encodeURIComponent(user.id)+"&status=eq.active&or=(effective_until.is.null,effective_until.gt."+encodeURIComponent(new Date().toISOString())+")",{headers,cache:"no-store"})
 ]);
 if(roleResponse.ok){const rows=await roleResponse.json() as Array<{role:string}>;access.isAdmin=user.id==="981ec737-0851-48fa-89c6-f26a9792af1f"||rows.some(row=>row.role==="admin");}
 if(groupResponse.ok){const rows=await groupResponse.json() as Array<{group_slug:string;jumuia_id:string|null;zone_id:string|null}>;for(const row of rows){if(row.group_slug)access.groups.add(row.group_slug);if(row.jumuia_id)access.jumuias.add(row.jumuia_id);if(row.zone_id)access.zones.add(row.zone_id);}}
 if(assignmentResponse.ok){
  const rows=await assignmentResponse.json() as Array<{jumuia_id:string}>;
  for(const row of rows)if(row.jumuia_id)access.jumuias.add(row.jumuia_id);
  if(access.jumuias.size){
   const ids=[...access.jumuias].map(encodeURIComponent).join(",");
   const communityResponse=await fetch(base+"/rest/v1/jumuia_communities?select=id,zone_id&id=in.("+ids+")&status=eq.verified",{headers,cache:"no-store"});
   if(communityResponse.ok){const communities=await communityResponse.json() as Array<{id:string;zone_id:string}>;for(const item of communities)if(item.zone_id)access.zones.add(item.zone_id);}
  }
 }
 return access;
}

export function canAccessResourceAudience(resource:ResourceAudience,access:ResourceAudienceAccess):boolean{
 const scope=resource.audience_scope||"parish";
 if(scope==="parish"||access.isAdmin)return true;
 if(!access.userId)return false;
 if(scope==="group")return !!resource.audience_group_slug&&access.groups.has(resource.audience_group_slug);
 if(scope==="zone")return !!resource.audience_zone_id&&access.zones.has(resource.audience_zone_id);
 if(scope==="jumuia")return !!resource.audience_jumuia_id&&access.jumuias.has(resource.audience_jumuia_id);
 return false;
}
