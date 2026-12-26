import { mutation as mutationGeneric, query as queryGeneric } from "./_generated/server";
import { makeFunctionReference } from "convex/server";
import { v } from "convex/values";
import { eventInstant } from "./eventClock";

async function identity(ctx: any) {
  const user = await ctx.auth.getUserIdentity();
  if (!user) throw new Error("Sign in first.");
  return user;
}
function admin(user: any) {
  return user.emailVerified === true && user.email?.toLowerCase() === "riderezzy@gmail.com";
}
async function organizer(ctx: any, eventId: any, user: any) {
  const event = await ctx.db.get(eventId);
  if (!event || (!admin(user) && event.organizer !== user.tokenIdentifier)) throw new Error("Organizer access required.");
  return event;
}
async function pass(ctx: any, eventId: any, owner: string) {
  return await ctx.db.query("eventPasses").withIndex("by_event_owner", (q: any) => q.eq("eventId",eventId).eq("owner",owner)).first();
}
async function access(ctx: any, eventId: any, owner: string) {
  const p = await pass(ctx,eventId,owner);
  if (!p) throw new Error("This event is available to linked ticket holders.");
  const ticket=await ctx.db.query("walletTickets").withIndex("by_owner_ticket",(q:any)=>q.eq("owner",owner).eq("ticketId",p.ticketId)).first();
  if (!ticket || ticket.deleted) throw new Error("Ticket was removed.");
  return p;
}
async function profile(ctx: any, owner: string) {
  return await ctx.db.query("eventProfiles").withIndex("by_owner", (q: any) => q.eq("owner",owner)).first();
}
export const setPrivacy = mutationGeneric({
  args: { visible: v.boolean(), interests: v.array(v.string()) },
  handler: async (ctx, args) => {
    const u = await identity(ctx);
    const values = { visible: args.visible, interests: args.interests.slice(0,10).map(s=>s.trim().slice(0,40)).filter(Boolean) };
    const p = await profile(ctx,u.tokenIdentifier);
    if (p) await ctx.db.patch(p._id, values);
    else await ctx.db.insert("eventProfiles", { owner:u.tokenIdentifier, name:String(u.name || "Tocket user").slice(0,80), ...values });
  },
});
export const privacy = queryGeneric({ args:{}, handler:async ctx => {
  const u = await identity(ctx); const p = await profile(ctx,u.tokenIdentifier);
  return p ? { visible:p.visible, interests:p.interests } : { visible:false, interests:[] };
}});
export const create = mutationGeneric({
  args:{ name:v.string(), date:v.string(), time:v.string(), venue:v.string(), zone:v.string(), organizer:v.string(), guide:v.string(), mapUrl:v.string(), description:v.optional(v.string()), coverUrl:v.optional(v.string()) },
  handler:async (ctx,a) => {
    const u=await identity(ctx); if (!admin(u)) throw new Error("Super admin access required.");
    if (!a.name.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(a.date) || !/^\d{2}:\d{2}$/.test(a.time) || !a.venue.trim() || !a.organizer) throw new Error("Invalid event.");
    try { new Intl.DateTimeFormat("en",{timeZone:a.zone}).format(); } catch { throw new Error("Invalid time zone."); }
    if (a.mapUrl && !/^https:\/\//.test(a.mapUrl)) throw new Error("Use a secure map link.");
    if(a.coverUrl && !a.coverUrl.startsWith("https://"))throw new Error("Use an HTTPS cover image URL.");
    return await ctx.db.insert("experienceEvents", { ...a, name:a.name.trim().slice(0,150), venue:a.venue.trim().slice(0,200), guide:a.guide.slice(0,12000), mapUrl:a.mapUrl.slice(0,1000) });
  },
});
export const setLifecycle=mutationGeneric({
  args:{eventId:v.id("experienceEvents"),date:v.string(),time:v.string(),zone:v.string(),endAt:v.number(),checkInOpensAt:v.optional(v.number()),checkInClosesAt:v.optional(v.number()),status:v.union(v.literal("scheduled"),v.literal("cancelled"))},
  handler:async(ctx,a)=>{
    const u=await identity(ctx),event=await organizer(ctx,a.eventId,u);
    const start=eventInstant(a.date,a.time,a.zone);
    if(start===null || !Number.isFinite(a.endAt) || a.endAt<=start) throw new Error("Set a valid end time after the event starts.");
    const opens=a.checkInOpensAt??start-2*60*60*1000,closes=a.checkInClosesAt??a.endAt;
    if(!Number.isFinite(opens)||!Number.isFinite(closes)||opens>=closes||closes> a.endAt)throw new Error("Check-in must open before it closes and close by the event end.");
    if(event.date===a.date && event.time===a.time && event.zone===a.zone && event.endAt===a.endAt && event.checkInOpensAt===opens && event.checkInClosesAt===closes && (event.status||"scheduled")===a.status) return;
    await ctx.db.patch(event._id,{date:a.date,time:a.time,zone:a.zone,endAt:a.endAt,checkInOpensAt:opens,checkInClosesAt:closes,status:a.status,wrappedRevision:(event.wrappedRevision||0)+1});
  },
});
export const regenerateWrapped=mutationGeneric({args:{eventId:v.id("experienceEvents")},handler:async(ctx,{eventId})=>{
  const u=await identity(ctx),event=await organizer(ctx,eventId,u);
  if(event.status==="cancelled" || !event.endAt || Date.now()<event.endAt)throw new Error("The event has not completed.");
  await ctx.db.patch(eventId,{wrappedRevision:(event.wrappedRevision||0)+1});
}});
export const managed = queryGeneric({ args:{}, handler:async ctx => {
  const u=await identity(ctx);
  if (admin(u)) return await ctx.db.query("experienceEvents").take(100);
  return await ctx.db.query("experienceEvents").withIndex("by_organizer",q=>q.eq("organizer",u.tokenIdentifier)).take(100);
}});
export const link = mutationGeneric({
  args:{ eventId:v.id("experienceEvents"), owner:v.string(), ticketId:v.string(), scanCode:v.string() },
  handler:async (ctx,a) => {
    const u=await identity(ctx); if (!admin(u)) throw new Error("Ticket issuer access required."); await organizer(ctx,a.eventId,u);
    if (a.scanCode.length < 32 || a.scanCode.length > 128) throw new Error("Use a random ticket scan code.");
    const ticket=await ctx.db.query("walletTickets").withIndex("by_owner_ticket",q=>q.eq("owner",a.owner).eq("ticketId",a.ticketId)).first();
    if (!ticket || ticket.deleted || ticket.details.isSample) throw new Error("Ticket not found.");
    const old=await ctx.db.query("eventPasses").withIndex("by_owner_ticket",q=>q.eq("owner",a.owner).eq("ticketId",a.ticketId)).first();
    const other=await pass(ctx,a.eventId,a.owner);
    if (other) throw new Error("This attendee already has a linked ticket.");
    const code=await ctx.db.query("eventPasses").withIndex("by_code",q=>q.eq("scanCode",a.scanCode)).first();
    if (old || code) throw new Error("Ticket or scan code already linked.");
    return await ctx.db.insert("eventPasses", { ...a, admitted:false, shared:false, visible:false, completed:[], dismissed:[] });
  },
});
export const scan = mutationGeneric({
  args:{ eventId:v.id("experienceEvents"), scanCode:v.string() },
  handler:async (ctx,a) => {
    const u=await identity(ctx); await organizer(ctx,a.eventId,u);
    const p=await ctx.db.query("eventPasses").withIndex("by_code",q=>q.eq("scanCode",a.scanCode)).first();
    if (!p || p.eventId!==a.eventId) throw new Error("Ticket not recognized for this event.");
    const t=await ctx.db.query("walletTickets").withIndex("by_owner_ticket",q=>q.eq("owner",p.owner).eq("ticketId",p.ticketId)).first();
    if (!t || t.deleted) throw new Error("Ticket was removed.");
    if (!p.admitted) await ctx.db.patch(p._id,{admitted:true, admittedAt:Date.now(),attendanceStatus:"confirmed",attendanceMethod:"ticket_scanner",verificationStatus:"venue_verified",attendanceConfirmedAt:Date.now()});
    return { admitted:true, alreadyAdmitted:p.admitted };
  },
});
export const forTicket = queryGeneric({
  args:{ticketId:v.string()}, handler:async(ctx,{ticketId})=>{
    const u=await identity(ctx);
    const p=await ctx.db.query("eventPasses").withIndex("by_owner_ticket",q=>q.eq("owner",u.tokenIdentifier).eq("ticketId",ticketId)).first();
    if (!p) return null;
    const ticket=await ctx.db.query("walletTickets").withIndex("by_owner_ticket",q=>q.eq("owner",u.tokenIdentifier).eq("ticketId",ticketId)).first();
    if (!ticket || ticket.deleted) return null;
    const event=await ctx.db.get(p.eventId);
    if (!event) return null;
    const start=eventInstant(event.date,event.time,event.zone),now=Date.now();
    const opens=event.checkInOpensAt??(start===null?0:start-2*60*60*1000);
    const closes=event.checkInClosesAt??event.endAt??(start===null?0:start+12*60*60*1000);
    const checkInEligible=start!==null && event.status!=="cancelled" && now>=opens && now<=closes;
    return {pass:p,event,checkInEligible,checkInOpensAt:opens,checkInClosesAt:closes};
  },
});
export const confirmAttendance=mutationGeneric({
  args:{ticketId:v.string()},
  handler:async(ctx,{ticketId})=>{
    const u=await identity(ctx);
    const p=await ctx.db.query("eventPasses").withIndex("by_owner_ticket",q=>q.eq("owner",u.tokenIdentifier).eq("ticketId",ticketId)).first();
    if(!p)throw new Error("This ticket is not linked to an event check-in.");
    const ticket=await ctx.db.query("walletTickets").withIndex("by_owner_ticket",q=>q.eq("owner",u.tokenIdentifier).eq("ticketId",ticketId)).first();
    const event=await ctx.db.get(p.eventId);
    if(!ticket||ticket.deleted||ticket.details?.isSample||!event)throw new Error("This ticket is unavailable.");
    if(event.status==="cancelled")throw new Error("This event was cancelled.");
    const start=eventInstant(event.date,event.time,event.zone),now=Date.now();
    const opens=event.checkInOpensAt??(start===null?Infinity:start-2*60*60*1000);
    const closes=event.checkInClosesAt??event.endAt??(start===null?0:start+12*60*60*1000);
    if(start===null||now<opens||now>closes)throw new Error("Check-in is not open for this event.");
    if(p.attendanceStatus==="confirmed"||p.confirmedAt)return {alreadyConfirmed:true,verificationStatus:p.verificationStatus||(p.admitted?"venue_verified":"user_confirmed")};
    await ctx.db.patch(p._id,{attendanceStatus:"confirmed",attendanceMethod:"user_confirmed",verificationStatus:"user_confirmed",attendanceConfirmedAt:now,confirmedAt:now,shared:false,visible:false});
    return {alreadyConfirmed:false,verificationStatus:"user_confirmed"};
  }
});
export const startPlay=mutationGeneric({
  args:{ticketId:v.string(),mode:v.union(v.literal("solo"),v.literal("friends"))},
  handler:async(ctx,{ticketId,mode})=>{
    const u=await identity(ctx);
    const p=await ctx.db.query("eventPasses").withIndex("by_owner_ticket",q=>q.eq("owner",u.tokenIdentifier).eq("ticketId",ticketId)).first();
    if(!p)throw new Error("This ticket is not linked to an event experience.");
    const ticket=await ctx.db.query("walletTickets").withIndex("by_owner_ticket",q=>q.eq("owner",u.tokenIdentifier).eq("ticketId",ticketId)).first();
    const event=await ctx.db.get(p.eventId);
    if(!ticket||ticket.deleted||ticket.details?.isSample||!event)throw new Error("This ticket is unavailable.");
    if(!p.confirmedAt||(p.attendanceStatus!=="confirmed"&&!p.admitted))throw new Error("Confirm your attendance before starting Play.");
    if(event.status==="cancelled"||(event.endAt&&Date.now()>=event.endAt))throw new Error("This event has ended or was cancelled.");
    if(!p.playStartedAt)await ctx.db.patch(p._id,{playStartedAt:Date.now(),playMode:mode});
    else if(p.playMode!==mode)await ctx.db.patch(p._id,{playMode:mode});
    return {eventId:event._id};
  }
});
export const confirm = mutationGeneric({
  args:{ eventId:v.id("experienceEvents"), publish:v.boolean(), visible:v.boolean() },
  handler:async(ctx,a)=>{
    const u=await identity(ctx); const p=await access(ctx,a.eventId,u.tokenIdentifier);
    if (!p.admitted && p.attendanceStatus!=="confirmed") throw new Error("Check in before confirming your event experience.");
    if (p.confirmedAt) return;
    await ctx.db.patch(p._id,{confirmedAt:Date.now(),attendanceStatus:"confirmed",attendanceMethod:p.admitted?"venue_qr":"user_confirmed",verificationStatus:p.admitted?"venue_verified":"user_confirmed",attendanceConfirmedAt:p.attendanceConfirmedAt||Date.now(),shared:a.publish,visible:a.visible});
    if (a.publish) {
      const prof=await profile(ctx,u.tokenIdentifier);
      const post=await ctx.db.insert("eventPosts",{eventId:a.eventId,owner:u.tokenIdentifier,author:prof?.name || String(u.name || "Tocket user"),kind:"admission",caption:"",createdAt:Date.now()});
      await ctx.scheduler.runAfter(0,makeFunctionReference("eventFanout:deliver") as any,{eventId:a.eventId,kind:"arrival",key:"follow:"+post,owner:u.tokenIdentifier,body:(prof?.name || u.name || "A friend")+" is now at "+(await ctx.db.get(a.eventId))!.name,cursor:null});
    }
  },
});
export const activity = mutationGeneric({
  args:{eventId:v.id("experienceEvents"), activity:v.string(), dismiss:v.boolean()},
  handler:async(ctx,a)=>{
    const u=await identity(ctx);const p=await access(ctx,a.eventId,u.tokenIdentifier);
    const event=await ctx.db.get(a.eventId);
    if(event?.status==="cancelled" || (event?.endAt && Date.now()>=event.endAt))throw new Error("This event has ended or was cancelled.");
    if (!p.confirmedAt || !["arrived","entrance","venue","stage","atmosphere","friends","discover","share"].includes(a.activity)) throw new Error("Confirm admission first.");
    const times={...p.activityTimes};
    if(a.dismiss) delete times[a.activity]; else if(!times[a.activity]) times[a.activity]=Date.now();
    await ctx.db.patch(p._id,a.dismiss ? {dismissed:[...new Set([...p.dismissed,a.activity])],completed:p.completed.filter((x:string)=>x!==a.activity),activityTimes:times} :
      {completed:[...new Set([...p.completed,a.activity])],dismissed:p.dismissed.filter((x:string)=>x!==a.activity),activityTimes:times});
  },
});
export const follow = mutationGeneric({
  args:{target:v.string(), enabled:v.boolean()}, handler:async(ctx,a)=>{
    const u=await identity(ctx); if (u.tokenIdentifier===a.target) throw new Error("Cannot follow yourself.");
    const p=await profile(ctx,a.target); if (!p?.visible) throw new Error("Profile is private.");
    const old=await ctx.db.query("eventFollows").withIndex("by_pair",q=>q.eq("owner",u.tokenIdentifier).eq("target",a.target)).first();
    if (a.enabled && !old) await ctx.db.insert("eventFollows",{owner:u.tokenIdentifier,target:a.target});
    if (!a.enabled && old) await ctx.db.delete(old._id);
  },
});
export const connect = mutationGeneric({
  args:{target:v.string()},handler:async(ctx,{target})=>{
    const u=await identity(ctx); if (u.tokenIdentifier===target || !(await profile(ctx,target))?.visible) throw new Error("Profile unavailable.");
    const old=await ctx.db.query("eventConnections").withIndex("by_pair",q=>q.eq("owner",u.tokenIdentifier).eq("target",target)).first();
    if (!old) await ctx.db.insert("eventConnections",{owner:u.tokenIdentifier,target});
  },
});
export const people = queryGeneric({
  args:{eventId:v.id("experienceEvents")},handler:async(ctx,{eventId})=>{
    const u=await identity(ctx); await access(ctx,eventId,u.tokenIdentifier);
    const rows=await ctx.db.query("eventPasses").withIndex("by_event",q=>q.eq("eventId",eventId)).take(500);
    const me=await profile(ctx,u.tokenIdentifier);
    const result=[];
    for (const p of rows) {
      if (!p.visible || !p.confirmedAt || p.owner===u.tokenIdentifier) continue;
      const prof=await profile(ctx,p.owner); if (!prof?.visible) continue;
      const following=await ctx.db.query("eventFollows").withIndex("by_pair",q=>q.eq("owner",u.tokenIdentifier).eq("target",p.owner)).first();
      result.push({owner:p.owner,name:prof.name,interests:prof.interests.filter((x:string)=>me?.interests.includes(x)),following:!!following});
    }
    return result;
  },
});
export const post = mutationGeneric({
  args:{eventId:v.id("experienceEvents"),storageId:v.id("_storage"),caption:v.string(),tags:v.array(v.string())},
  handler:async(ctx,a)=>{
    const u=await identity(ctx);const p=await access(ctx,a.eventId,u.tokenIdentifier);
    if (!p.confirmedAt) throw new Error("Confirm admission first.");
    const upload=await ctx.db.query("eventUploads").withIndex("by_storage",q=>q.eq("storageId",a.storageId)).first();
    if (!upload || upload.owner!==u.tokenIdentifier || upload.eventId!==a.eventId) throw new Error("Invalid upload.");
    const meta=await ctx.db.system.get("_storage",a.storageId);
    if (!meta || meta.size>20*1024*1024 || !["image/jpeg","image/png","image/webp","video/mp4","video/webm"].includes(meta.contentType ?? "")) throw new Error("Invalid media.");
    const used=await ctx.db.query("eventPosts").withIndex("by_storage",q=>q.eq("storageId",a.storageId)).first();
    if (used) throw new Error("Media already used.");
    const prof=await profile(ctx,u.tokenIdentifier);
    const allowedTags=[];
    for (const tag of a.tags.slice(0,10)) if ((await pass(ctx,a.eventId,tag)) && (await profile(ctx,tag))?.visible) allowedTags.push(tag);
    await ctx.db.delete(upload._id);
    return await ctx.db.insert("eventPosts",{eventId:a.eventId,owner:u.tokenIdentifier,author:prof?.name || String(u.name || "Tocket user"),kind:"moment",storageId:a.storageId,caption:a.caption.slice(0,2000),tags:allowedTags,createdAt:Date.now()});
  },
});
export const upload = mutationGeneric({args:{eventId:v.id("experienceEvents")},handler:async(ctx,{eventId})=>{
  const u=await identity(ctx);const p=await access(ctx,eventId,u.tokenIdentifier);
  if (!p.confirmedAt) throw new Error("Confirm admission first.");
  return await ctx.storage.generateUploadUrl();
}});
export const feed = queryGeneric({args:{eventId:v.id("experienceEvents")},handler:async(ctx,{eventId})=>{
  const u=await identity(ctx); await access(ctx,eventId,u.tokenIdentifier);
  const posts=await ctx.db.query("eventPosts").withIndex("by_event",q=>q.eq("eventId",eventId)).order("desc").take(100);
  return await Promise.all(posts.map(async p=>({
    ...p, hasMedia:!!p.storageId,
    reactions:(await ctx.db.query("eventReactions").withIndex("by_post",q=>q.eq("postId",p._id)).collect()).length,
    comments:await ctx.db.query("eventComments").withIndex("by_post",q=>q.eq("postId",p._id)).take(100),
  })));
}});
export const react = mutationGeneric({args:{postId:v.id("eventPosts")},handler:async(ctx,{postId})=>{
  const u=await identity(ctx); const p=await ctx.db.get(postId); if (!p) throw new Error("Post missing.");
  await access(ctx,p.eventId,u.tokenIdentifier);
  const old=await ctx.db.query("eventReactions").withIndex("by_pair",q=>q.eq("postId",postId).eq("owner",u.tokenIdentifier)).first();
  if (old) await ctx.db.delete(old._id); else await ctx.db.insert("eventReactions",{postId,owner:u.tokenIdentifier});
}});
export const comment = mutationGeneric({args:{postId:v.id("eventPosts"),text:v.string()},handler:async(ctx,a)=>{
  const u=await identity(ctx);const p=await ctx.db.get(a.postId); if (!p) throw new Error("Post missing.");
  await access(ctx,p.eventId,u.tokenIdentifier);
  const text=a.text.trim().slice(0,1000); if (!text) throw new Error("Enter a comment.");
  await ctx.db.insert("eventComments",{postId:a.postId,owner:u.tokenIdentifier,author:String(u.name || "Tocket user").slice(0,80),text});
}});
export const announce = mutationGeneric({args:{eventId:v.id("experienceEvents"),text:v.string()},handler:async(ctx,a)=>{
  const u=await identity(ctx);await organizer(ctx,a.eventId,u);
  if (!a.text.trim()) throw new Error("Enter an announcement.");
  const id=await ctx.db.insert("eventAnnouncements",{eventId:a.eventId,text:a.text.trim().slice(0,2000)});
  await ctx.scheduler.runAfter(0,makeFunctionReference("eventFanout:deliver") as any,{eventId:a.eventId,kind:"announcement",key:"announcement:"+id,owner:u.tokenIdentifier,body:a.text.trim().slice(0,2000),cursor:null});
}});
export const announcements = queryGeneric({args:{eventId:v.id("experienceEvents")},handler:async(ctx,{eventId})=>{
  const u=await identity(ctx);await access(ctx,eventId,u.tokenIdentifier);
  return await ctx.db.query("eventAnnouncements").withIndex("by_event",q=>q.eq("eventId",eventId)).order("desc").take(50);
}});
export const alerts = queryGeneric({args:{},handler:async ctx=>{
  const u=await identity(ctx);return await ctx.db.query("eventAlerts").withIndex("by_owner",q=>q.eq("owner",u.tokenIdentifier)).order("desc").take(100);
}});
export const message = mutationGeneric({args:{target:v.string(),text:v.string(),eventId:v.id("experienceEvents")},handler:async(ctx,a)=>{
  const u=await identity(ctx);await access(ctx,a.eventId,u.tokenIdentifier);await access(ctx,a.eventId,a.target);
  const target=await profile(ctx,a.target);if (!target?.visible) throw new Error("Recipient is private.");
  const aTo=await ctx.db.query("eventConnections").withIndex("by_pair",q=>q.eq("owner",u.tokenIdentifier).eq("target",a.target)).first();
  const toA=await ctx.db.query("eventConnections").withIndex("by_pair",q=>q.eq("owner",a.target).eq("target",u.tokenIdentifier)).first();
  if (!aTo?.accepted && !toA?.accepted) throw new Error("Connect before messaging.");
  const text=a.text.trim().slice(0,2000);if (!text) throw new Error("Enter a message.");
  await ctx.db.insert("eventMessages",{from:u.tokenIdentifier,to:a.target,eventId:a.eventId,text});
}});
export const messages = queryGeneric({args:{target:v.string(),eventId:v.id("experienceEvents")},handler:async(ctx,a)=>{
  const u=await identity(ctx);await access(ctx,a.eventId,u.tokenIdentifier);await access(ctx,a.eventId,a.target);
  const sent=await ctx.db.query("eventMessages").withIndex("by_pair",q=>q.eq("from",u.tokenIdentifier).eq("to",a.target)).take(100);
  const received=await ctx.db.query("eventMessages").withIndex("by_pair",q=>q.eq("from",a.target).eq("to",u.tokenIdentifier)).take(100);
  return [...sent,...received].filter(m=>m.eventId===a.eventId).sort((a,b)=>a._creationTime-b._creationTime);
}});

export const updateGuide=mutationGeneric({args:{eventId:v.id("experienceEvents"),guide:v.string(),mapUrl:v.string()},handler:async(ctx,a)=>{const u=await identity(ctx);await organizer(ctx,a.eventId,u);if(a.mapUrl && !a.mapUrl.startsWith("https://"))throw new Error("Use an HTTPS map link.");await ctx.db.patch(a.eventId,{guide:a.guide.slice(0,12000),mapUrl:a.mapUrl.slice(0,1000)});}});
export const ticketIdentity=queryGeneric({args:{ticketId:v.string()},handler:async(ctx,{ticketId})=>{const u=await identity(ctx);const t=await ctx.db.query("walletTickets").withIndex("by_owner_ticket",q=>q.eq("owner",u.tokenIdentifier).eq("ticketId",ticketId)).first();return t&&!t.deleted?{owner:u.tokenIdentifier,ticketId}:null;}});


