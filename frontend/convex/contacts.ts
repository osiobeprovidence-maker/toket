import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export function normalizePhone(value:string){let p=value.replace(/[\s().-]/g,"");if(/^0[789]\d{9}$/.test(p))p="+234"+p.slice(1);else if(/^234[789]\d{9}$/.test(p))p="+"+p;else if(/^00234[789]\d{9}$/.test(p))p="+"+p.slice(2);return /^\+[1-9]\d{7,14}$/.test(p)?p:null}
function verifiedPhone(u:any){
  const phone=u.phone_number||u.phoneNumber;
  return typeof phone==="string"?normalizePhone(phone):null;
}
export const status=query({args:{},handler:async ctx=>{
  const u=await ctx.auth.getUserIdentity();if(!u)return {available:false,enabled:false};
  const phone=verifiedPhone(u),row=await ctx.db.query("contactDirectory").withIndex("by_owner",q=>q.eq("owner",u.tokenIdentifier)).first();
  return {available:!!phone,enabled:!!row};
}});
export const preference=mutation({args:{enabled:v.boolean()},handler:async(ctx,{enabled})=>{
  const u=await ctx.auth.getUserIdentity();if(!u)throw new Error("Sign in first.");
  const old=await ctx.db.query("contactDirectory").withIndex("by_owner",q=>q.eq("owner",u.tokenIdentifier)).first();
  if(!enabled){if(old)await ctx.db.delete(old._id);return;}
  const phone=verifiedPhone(u);if(!phone)throw new Error("A verified phone number is required.");
  const values={owner:u.tokenIdentifier,phone,name:String(u.name||"Tocket user").slice(0,80)};
  if(old)await ctx.db.patch(old._id,values);else await ctx.db.insert("contactDirectory",values);
}});
export const match=mutation({args:{phones:v.array(v.string())},handler:async(ctx,{phones})=>{
  const u=await ctx.auth.getUserIdentity();if(!u)throw new Error("Sign in first.");
  if(phones.length>100)throw new Error("Select up to 100 contacts.");
  const now=Date.now(),recent=await ctx.db.query("contactLookups").withIndex("by_owner",q=>q.eq("owner",u.tokenIdentifier)).order("desc").take(10);
  if(recent.filter(r=>now-r.at<60000).length>=5)throw new Error("Please wait before matching more contacts.");
  await ctx.db.insert("contactLookups",{owner:u.tokenIdentifier,at:now});
  const result:{owner:string;name:string;avatarUrl:string|null;connected:boolean;outgoingPending:boolean;incomingRequestId?:string}[]=[];
  for(const phone of new Set(phones.map(normalizePhone).filter((p):p is string=>!!p))){
    const rows=await ctx.db.query("contactDirectory").withIndex("by_phone",q=>q.eq("phone",phone)).take(5);
    for(const row of rows){if(row.owner===u.tokenIdentifier)continue;
      const blocked=await ctx.db.query('chatBlocks').withIndex('by_pair',q=>q.eq('owner',u.tokenIdentifier).eq('target',row.owner)).first()||await ctx.db.query('chatBlocks').withIndex('by_pair',q=>q.eq('owner',row.owner).eq('target',u.tokenIdentifier)).first();
      if(blocked)continue;const avatar=await ctx.db.query('avatars').withIndex('by_owner',q=>q.eq('owner',row.owner)).first();
      const outgoing=await ctx.db.query('eventConnections').withIndex('by_pair',q=>q.eq('owner',u.tokenIdentifier).eq('target',row.owner)).first();
      const incoming=await ctx.db.query('eventConnections').withIndex('by_pair',q=>q.eq('owner',row.owner).eq('target',u.tokenIdentifier)).first();
      result.push({owner:row.owner,name:row.name,avatarUrl:avatar?await ctx.storage.getUrl(avatar.storageId):null,
        connected:!!(outgoing?.accepted||incoming?.accepted),outgoingPending:!!outgoing&&!outgoing.accepted,
        ...(!incoming?.accepted&&incoming?{incomingRequestId:incoming._id}:{})});
    }
  }
  return result;
}});
export const friends=query({args:{},handler:async ctx=>{
  const u=await ctx.auth.getUserIdentity();if(!u)return [];
  const sent=await ctx.db.query("eventConnections").withIndex("by_pair",q=>q.eq("owner",u.tokenIdentifier)).take(100);
  const received=await ctx.db.query("eventConnections").withIndex("by_target",q=>q.eq("target",u.tokenIdentifier)).take(100);
  const invitesSent=await ctx.db.query("experienceInvites").withIndex("by_from",q=>q.eq("from",u.tokenIdentifier)).order("desc").take(200);
  const invitesAccepted=await ctx.db.query("experienceInvites").withIndex("by_accepted",q=>q.eq("acceptedBy",u.tokenIdentifier)).order("desc").take(200);
  const owners=new Set([...sent.filter(c=>c.accepted).map(c=>c.target),...received.filter(c=>c.accepted).map(c=>c.owner),
    ...invitesSent.filter(i=>i.status==="accepted" && i.acceptedBy).map(i=>i.acceptedBy!),
    ...invitesAccepted.filter(i=>i.status==="accepted").map(i=>i.from)]);
  const result:{owner:string;name:string;avatarUrl:string|null}[]=[];
  for(const owner of owners){const m=await ctx.db.query("members").withIndex("by_subject",q=>q.eq("subject",owner)).first();
    const p=await ctx.db.query("eventProfiles").withIndex("by_owner",q=>q.eq("owner",owner)).first();
    const avatar=await ctx.db.query("avatars").withIndex("by_owner",q=>q.eq("owner",owner)).first();
    result.push({owner,name:p?.name||m?.name||"Tocket friend",avatarUrl:avatar?await ctx.storage.getUrl(avatar.storageId):null});}
  return result;
}});
