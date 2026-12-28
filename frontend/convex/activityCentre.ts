import type { Id } from "./_generated/dataModel";
import { mutation as mutationGeneric, query as queryGeneric } from "./_generated/server";
import { v } from "convex/values";

export const centre=queryGeneric({
  args:{},
  handler:async ctx=>{
    const user=await ctx.auth.getUserIdentity();
    if(!user) return {events:[],moments:[],interactions:[]};
    const owner=user.tokenIdentifier;
    const passes=await ctx.db.query("eventPasses").withIndex("by_owner_ticket",q=>q.eq("owner",owner)).take(200);
    const events:{ticketId:string;eventId:Id<"experienceEvents">;name:string;date:string;time:string;venue:string;coverUrl?:string;endAt?:number;admittedAt?:number;attendanceStatus?:string;attendanceMethod?:string;verificationStatus?:string;confirmedAt?:number;attendanceConfirmedAt?:number;playStartedAt?:number;playMode?:string;completed:string[]}[]=[];
    for(const pass of passes) {
      const ticket=await ctx.db.query("walletTickets").withIndex("by_owner_ticket",q=>q.eq("owner",owner).eq("ticketId",pass.ticketId)).first();
      const event=await ctx.db.get(pass.eventId);
      if(ticket && !ticket.deleted && event) events.push({ticketId:pass.ticketId,eventId:event._id,name:event.name,date:event.date,time:event.time,venue:event.venue,coverUrl:event.coverUrl,endAt:event.endAt,admittedAt:pass.admittedAt,attendanceStatus:pass.attendanceStatus||(pass.confirmedAt?"confirmed":undefined),attendanceMethod:pass.attendanceMethod||(pass.admitted?"venue_qr":pass.confirmedAt?"user_confirmed":undefined),verificationStatus:pass.verificationStatus||(pass.admitted?"venue_verified":pass.confirmedAt?"user_confirmed":undefined),confirmedAt:pass.confirmedAt,attendanceConfirmedAt:pass.attendanceConfirmedAt||pass.confirmedAt,playStartedAt:pass.playStartedAt,playMode:pass.playMode,completed:pass.completed});
    }
    const allowed=new Set(events.map(e=>e.eventId));
    const posts=await ctx.db.query("eventPosts").withIndex("by_owner",q=>q.eq("owner",owner)).order("desc").take(200);
    const moments=posts.filter(p=>p.kind==="moment" && allowed.has(p.eventId)).map(p=>({
      id:p._id,eventId:p.eventId,storageId:p.storageId,caption:p.caption,createdAt:p.createdAt,
      eventName:events.find(e=>e.eventId===p.eventId)?.name
    }));
    const comments=await ctx.db.query("eventComments").withIndex("by_owner",q=>q.eq("owner",owner)).order("desc").take(100);
    const reactions=await ctx.db.query("eventReactions").withIndex("by_owner",q=>q.eq("owner",owner)).order("desc").take(100);
    const interactions=[];
    for(const c of comments) {
      const post=await ctx.db.get(c.postId);
      if(post && allowed.has(post.eventId)) interactions.push({id:c._id,kind:"Comment",at:c._creationTime,eventId:post.eventId});
    }
    for(const r of reactions) {
      const post=await ctx.db.get(r.postId);
      if(post && allowed.has(post.eventId)) interactions.push({id:r._id,kind:"Reaction",at:r._creationTime,eventId:post.eventId});
    }
    return {events,moments,interactions};
  }
});

// A live, unified Inbox activity source. Notifications remain in eventNotifications;
// this query only returns real activity records and read state for those records.
export const inbox=queryGeneric({args:{},handler:async ctx=>{
  const user=await ctx.auth.getUserIdentity();if(!user)return [];
  const owner=user.tokenIdentifier;
  const prefs=await ctx.db.query("notificationPrefs").withIndex("by_owner",q=>q.eq("owner",owner)).first();
  const activities:{id:string;kind:string;at:number;title:string;description:string;ticketId?:string;read:boolean;actor?:string;avatarUrl?:string|null;connectionId?:string;requestId?:string}[]=[];
  const passes=await ctx.db.query("eventPasses").withIndex("by_owner_ticket",q=>q.eq("owner",owner)).take(200);
  const events=new Map<string,{name:string;ticketId:string}>();
  for(const p of passes){
    const ticket=await ctx.db.query("walletTickets").withIndex("by_owner_ticket",q=>q.eq("owner",owner).eq("ticketId",p.ticketId)).first();
    const event=await ctx.db.get(p.eventId);if(ticket&&!ticket.deleted&&event){events.set(String(event._id),{name:event.name,ticketId:p.ticketId});if(p.admittedAt)activities.push({id:`attendance:${p._id}`,kind:"Attendance",at:p.admittedAt,title:`Attended ${event.name}`,description:event.venue,ticketId:p.ticketId,read:false});}
  }
  const tickets=await ctx.db.query("walletTickets").withIndex("by_owner",q=>q.eq("owner",owner)).take(200);
  for(const t of tickets){if(t.deleted||t.details?.isSample)continue;activities.push({id:`ticket:${t.ticketId}`,kind:"Ticket added",at:t._creationTime,title:String(t.details?.eventName||"Ticket saved"),description:String(t.details?.venue||"Added to your wallet"),ticketId:t.ticketId,read:false});}
  const posts=await ctx.db.query("eventPosts").withIndex("by_owner",q=>q.eq("owner",owner)).order("desc").take(200);
  for(const p of posts){const e=events.get(String(p.eventId));if(!e)continue;activities.push({id:`post:${p._id}`,kind:p.kind==="moment"?"Moment":"Event activity",at:p.createdAt,title:e.name,description:p.kind==="moment"?(p.caption||"Shared an event moment"):`Shared an event update`,ticketId:e.ticketId,read:false});
    const comments=await ctx.db.query("eventComments").withIndex("by_post",q=>q.eq("postId",p._id)).order("desc").take(50);
    for(const c of comments)if(c.owner!==owner&&prefs?.likesComments!==false)activities.push({id:`comment:${c._id}`,kind:"Comment",at:c._creationTime,title:`${c.author} commented on your post`,description:c.text,ticketId:e.ticketId,read:false,actor:c.author});
    const reactions=await ctx.db.query("eventReactions").withIndex("by_post",q=>q.eq("postId",p._id)).take(100);
    for(const r of reactions)if(r.owner!==owner&&prefs?.likesComments!==false)activities.push({id:`reaction:${r._id}`,kind:"Like",at:r._creationTime,title:"Someone liked your post",description:e.name,ticketId:e.ticketId,read:false});
  }
  const followers=prefs?.socialInteractions===false?[]:await ctx.db.query("eventFollows").withIndex("by_target",q=>q.eq("target",owner)).take(100);
  for(const f of followers){const profile=await ctx.db.query("eventProfiles").withIndex("by_owner",q=>q.eq("owner",f.owner)).first();activities.push({id:`follow:${f._id}`,kind:"Follow",at:f._creationTime,title:`${profile?.name||"Someone"} followed you`,description:"New follower",read:false,actor:profile?.name});}
  const connections=await ctx.db.query("eventConnections").withIndex("by_target",q=>q.eq("target",owner)).take(100);
  for(const c of connections){if(c.accepted)continue;const profile=await ctx.db.query("eventProfiles").withIndex("by_owner",q=>q.eq("owner",c.owner)).first();const avatar=await ctx.db.query("avatars").withIndex("by_owner",q=>q.eq("owner",c.owner)).first();activities.push({id:`connection:${c._id}`,kind:"Friend request",at:c._creationTime,title:`${profile?.name||"Someone"} sent you a friend request`,description:"You can accept or decline this request.",read:false,actor:profile?.name,avatarUrl:avatar?await ctx.storage.getUrl(avatar.storageId):null,connectionId:String(c._id)});}
  const messageRequests=await ctx.db.query("chatRequests").withIndex("by_to",q=>q.eq("to",owner)).order("desc").take(100);
  for(const request of messageRequests){if(request.status!=="pending")continue;const profile=await ctx.db.query("eventProfiles").withIndex("by_owner",q=>q.eq("owner",request.from)).first();const avatar=await ctx.db.query("avatars").withIndex("by_owner",q=>q.eq("owner",request.from)).first();activities.push({id:`messageRequest:${request._id}`,kind:"Message request",at:request.createdAt,title:`${profile?.name||"Someone"} sent you a message request`,description:request.text,read:false,actor:profile?.name,avatarUrl:avatar?await ctx.storage.getUrl(avatar.storageId):null,requestId:String(request._id)});}
  const states=await ctx.db.query("inboxActivityReads").withIndex("by_owner",q=>q.eq("owner",owner)).take(500);
  const readIds=new Set(states.map(s=>s.activityId));
  return activities.map(a=>({...a,read:readIds.has(a.id)})).sort((a,b)=>b.at-a.at).slice(0,300);
}});
export const markInboxRead=mutationGeneric({args:{activityId:v.string()},handler:async(ctx,{activityId})=>{
  const user=await ctx.auth.getUserIdentity();if(!user)throw new Error("Sign in first.");
  const old=await ctx.db.query("inboxActivityReads").withIndex("by_owner_activity",q=>q.eq("owner",user.tokenIdentifier).eq("activityId",activityId)).first();
  if(!old)await ctx.db.insert("inboxActivityReads",{owner:user.tokenIdentifier,activityId,readAt:Date.now()});
}});
export const markAllInboxRead=mutationGeneric({args:{},handler:async ctx=>{
  const user=await ctx.auth.getUserIdentity();if(!user)throw new Error("Sign in first.");
  const owner=user.tokenIdentifier;
  const passes=await ctx.db.query("eventPasses").withIndex("by_owner_ticket",q=>q.eq("owner",owner)).take(200);
  const validEvents=new Set<string>();for(const p of passes){const t=await ctx.db.query("walletTickets").withIndex("by_owner_ticket",q=>q.eq("owner",owner).eq("ticketId",p.ticketId)).first();if(t&&!t.deleted)validEvents.add(String(p.eventId));}
  const tickets=await ctx.db.query("walletTickets").withIndex("by_owner",q=>q.eq("owner",owner)).take(200);const ids:string[]=[];for(const t of tickets)if(!t.deleted&&!t.details?.isSample)ids.push(`ticket:${t.ticketId}`);
  for(const p of passes)if(p.admittedAt&&validEvents.has(String(p.eventId)))ids.push(`attendance:${p._id}`);
  const posts=await ctx.db.query("eventPosts").withIndex("by_owner",q=>q.eq("owner",owner)).take(200);
  for(const p of posts)if(validEvents.has(String(p.eventId))){ids.push(`post:${p._id}`);for(const c of await ctx.db.query("eventComments").withIndex("by_post",q=>q.eq("postId",p._id)).take(100))if(c.owner!==owner)ids.push(`comment:${c._id}`);for(const r of await ctx.db.query("eventReactions").withIndex("by_post",q=>q.eq("postId",p._id)).take(100))if(r.owner!==owner)ids.push(`reaction:${r._id}`);}
  for(const f of await ctx.db.query("eventFollows").withIndex("by_target",q=>q.eq("target",owner)).take(100))ids.push(`follow:${f._id}`);
  for(const c of await ctx.db.query("eventConnections").withIndex("by_target",q=>q.eq("target",owner)).take(100))if(!c.accepted)ids.push(`connection:${c._id}`);
  for(const request of await ctx.db.query("chatRequests").withIndex("by_to",q=>q.eq("to",owner)).take(100))if(request.status==="pending")ids.push(`messageRequest:${request._id}`);
  let changed=0;for(const activityId of ids){const old=await ctx.db.query("inboxActivityReads").withIndex("by_owner_activity",q=>q.eq("owner",owner).eq("activityId",activityId)).first();if(!old){await ctx.db.insert("inboxActivityReads",{owner,activityId,readAt:Date.now()});changed++;}}
  return changed;
}});
