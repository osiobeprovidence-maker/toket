import { mutationGeneric, queryGeneric, internalMutationGeneric, internalQueryGeneric, makeFunctionReference } from "convex/server";
import { v } from "convex/values";
import { eventInstant, localParts, localReminderDue, reminderKinds, reminderPreference, reminderTitle, type ReminderKind } from "./eventClock";

const ref = (name: string) => makeFunctionReference(name) as any;
export const configure = mutationGeneric({
  args: { zone: v.string(), subscription: v.optional(v.object({ endpoint: v.string(), p256dh: v.string(), auth: v.string() })), remove: v.optional(v.string()), preferences:v.optional(v.object({ticketNotifications:v.boolean(),likesComments:v.boolean(),socialInteractions:v.boolean(),announcements:v.boolean(),pushNotifications:v.boolean()})) },
  handler: async (ctx, args) => {
    const user = await ctx.auth.getUserIdentity();
    if (!user) throw new Error("Sign in first.");
    const owner = user.tokenIdentifier;
    const zone = args.zone.length < 100 ? args.zone : "UTC";
    try { new Intl.DateTimeFormat("en",{timeZone:zone}).format(); } catch { throw new Error("Invalid time zone."); }
    const pref = await ctx.db.query("notificationPrefs").withIndex("by_owner", q => q.eq("owner", owner)).first();
    if (pref) await ctx.db.patch(pref._id, { zone, ...(args.preferences||{}) }); else await ctx.db.insert("notificationPrefs", { owner, zone, ...(args.preferences||{}) });
    if (args.subscription) {
      const s = args.subscription;
      const url = new URL(s.endpoint);
      if (url.protocol !== "https:" || !/(^|\.)(googleapis\.com|mozilla\.com|apple\.com|notify\.windows\.com|windows\.com)$/.test(url.hostname) || s.endpoint.length > 2048 || s.p256dh.length > 200 || s.auth.length > 100) throw new Error("Unsupported push service.");
      const old = await ctx.db.query("pushSubscriptions").withIndex("by_endpoint", q => q.eq("endpoint", s.endpoint)).first();
      if (old && old.owner !== owner) throw new Error("Subscription belongs to another account.");
      if (old) await ctx.db.patch(old._id, s); else await ctx.db.insert("pushSubscriptions", { owner, ...s });
    }
    if (args.remove) {
      const old = await ctx.db.query("pushSubscriptions").withIndex("by_endpoint", q => q.eq("endpoint", args.remove!)).first();
      if (old?.owner === owner) await ctx.db.delete(old._id);
    }
  },
});

export const list = queryGeneric({
  args: {}, handler: async ctx => {
    const user = await ctx.auth.getUserIdentity();
    if (!user) return [];
    const pref=await ctx.db.query("notificationPrefs").withIndex("by_owner",q=>q.eq("owner",user.tokenIdentifier)).first();
    const zone=pref?.zone || "UTC", now=Date.now();
    let today:string;
    try { today=localParts(now,zone).date; } catch { today=localParts(now,"UTC").date; }
    const tomorrow=new Date(Date.parse(today+"T00:00:00Z")+86400000).toISOString().slice(0,10);
    const rows=await ctx.db.query("eventNotifications").withIndex("by_owner", q => q.eq("owner", user.tokenIdentifier)).order("desc").take(200);
    const result=[];
    for(const row of rows) {
      if(row.deleted) continue;
      const ticket=await ctx.db.query("walletTickets").withIndex("by_owner_ticket",(q:any)=>q.eq("owner",user.tokenIdentifier).eq("ticketId",row.ticketId)).first();
      let pass=await ctx.db.query("eventPasses").withIndex("by_owner_ticket",(q:any)=>q.eq("owner",user.tokenIdentifier).eq("ticketId",row.ticketId)).first();
      if(!pass && row.eventId) pass=await ctx.db.query("eventPasses").withIndex("by_event_owner",(q:any)=>q.eq("eventId",row.eventId!).eq("owner",user.tokenIdentifier)).first();
      const event=row.eventId ? await ctx.db.get(row.eventId) : pass ? await ctx.db.get(pass.eventId) : null;
      const details=ticket && !ticket.deleted ? ticket.details : null;
      const kind=row.kind || "dayBefore";
      const isReminder=reminderKinds.includes(kind as ReminderKind);
      if(isReminder && (pref?.ticketNotifications===false||pref?.[reminderPreference(kind as ReminderKind)]===false))continue;
      if(row.channel==="announcement" && pref?.announcements===false)continue;
      if(row.channel==="social" && pref?.socialInteractions===false)continue;
      let title=row.title;
      let eventAt:number|null=null;
      if(isReminder) {
        const instant=event ? eventInstant(event.date,event.time,event.zone) : details ? eventInstant(details.eventDate,details.eventTime || "23:59",zone) : null;
        if(instant!==null) {
          eventAt=instant;
          let date:string; try { date=localParts(instant,zone).date; } catch { date=localParts(instant,"UTC").date; }
          title=instant+15*60000<now ? "Event has passed" : reminderTitle(kind as ReminderKind);
        }
      }
      const inviteToken=row.ticketId.startsWith("experience:invite:") ? row.ticketId.slice("experience:invite:".length) : undefined;
      result.push({...row,title,type:kind,eventAt,eventName:event?.name || details?.eventName || row.body.split(" · ")[0],
        venue:event?.venue || [details?.venue,details?.city].filter(Boolean).join(", "),eventTime:event?.time || details?.eventTime || "",
        ticketId:details ? row.ticketId : pass?.ticketId,inviteToken,destination:row.destination});
    }
    return result;
  },
});
export const getPreferences=queryGeneric({args:{},handler:async ctx=>{
  const user=await ctx.auth.getUserIdentity();if(!user)return {ticketNotifications:true,dayBefore:true,eventDay:true,likesComments:true,socialInteractions:true,announcements:true,pushNotifications:true,emailNotifications:false};
  const p=await ctx.db.query("notificationPrefs").withIndex("by_owner",q=>q.eq("owner",user.tokenIdentifier)).first();
  return {ticketNotifications:p?.ticketNotifications!==false,dayBefore:p?.dayBefore!==false,eventDay:p?.eventDay!==false,likesComments:p?.likesComments!==false,socialInteractions:p?.socialInteractions!==false,announcements:p?.announcements!==false,pushNotifications:p?.pushNotifications!==false,emailNotifications:false};
}});
export const preferences=mutationGeneric({args:{zone:v.string(),ticketNotifications:v.boolean(),dayBefore:v.boolean(),eventDay:v.boolean(),likesComments:v.boolean(),socialInteractions:v.boolean(),announcements:v.boolean(),pushNotifications:v.boolean()},handler:async(ctx,a)=>{
  const user=await ctx.auth.getUserIdentity();if(!user)throw new Error("Sign in first.");
  try{new Intl.DateTimeFormat("en",{timeZone:a.zone}).format();}catch{throw new Error("Invalid time zone.");}
  const old=await ctx.db.query("notificationPrefs").withIndex("by_owner",q=>q.eq("owner",user.tokenIdentifier)).first();
  if(old)await ctx.db.patch(old._id,a);else await ctx.db.insert("notificationPrefs",{owner:user.tokenIdentifier,...a});
}});
export const read = mutationGeneric({
  args: { id: v.id("eventNotifications") }, handler: async (ctx, { id }) => {
    const user = await ctx.auth.getUserIdentity();
    const row = await ctx.db.get(id);
    if (user && row?.owner === user.tokenIdentifier) await ctx.db.patch(id, { read: true });
  },
});
export const readAll=mutationGeneric({args:{},handler:async ctx=>{
  const user=await ctx.auth.getUserIdentity(); if(!user) throw new Error("Sign in first.");
  const rows=await ctx.db.query("eventNotifications").withIndex("by_owner",q=>q.eq("owner",user.tokenIdentifier)).filter(q=>q.eq(q.field("read"),false)).take(100);
  for(const row of rows) await ctx.db.patch(row._id,{read:true});
  return rows.length;
}});
export const remove=mutationGeneric({args:{id:v.id("eventNotifications")},handler:async(ctx,{id})=>{
  const user=await ctx.auth.getUserIdentity(); const row=await ctx.db.get(id);
  if(!user || row?.owner!==user.tokenIdentifier) throw new Error("Notification unavailable.");
  // Keep a tombstone so the reminder sweep cannot recreate a deleted notification.
  await ctx.db.patch(id,{deleted:true,read:true});
}});
export const publicKey = queryGeneric({ args: {}, handler: async () => process.env.VAPID_PUBLIC_KEY ?? "" });

export const sweep = internalMutationGeneric({
  args: { cursor: v.union(v.string(), v.null()) },
  handler: async (ctx, { cursor }) => {
    const page = await ctx.db.query("walletTickets").paginate({ cursor, numItems: 100 });
    const now = Date.now();
    for (const ticket of page.page) {
      const d = ticket.details;
      if (ticket.deleted || !d || d.attended || d.isSample || !/^\d{4}-\d{2}-\d{2}$/.test(d.eventDate ?? "")) continue;
      const linked = await ctx.db.query("eventPasses").withIndex("by_owner_ticket", (q:any) => q.eq("owner",ticket.owner).eq("ticketId",ticket.ticketId)).first();
      if (linked) continue;
      const pref = await ctx.db.query("notificationPrefs").withIndex("by_owner", q => q.eq("owner", ticket.owner)).first();
      const zone=pref?.zone || "UTC";
      for(const kind of reminderKinds) {
      if(pref?.ticketNotifications===false || pref?.[reminderPreference(kind)]===false || !localReminderDue(d.eventDate,d.eventTime || "23:59",zone,zone,now,kind)) continue;
        const existing=await ctx.db.query("eventNotifications").withIndex("by_event",(q:any)=>q.eq("owner",ticket.owner).eq("ticketId",ticket.ticketId).eq("eventDate",d.eventDate)).collect();
        if(existing.some(n=>n.kind===kind || (!n.kind && kind==="dayBefore"))) continue;
        const id=await ctx.db.insert("eventNotifications",{owner:ticket.owner,ticketId:ticket.ticketId,eventDate:d.eventDate,kind,
          title:reminderTitle(kind),
          body:String(d.eventName || "Your event")+(d.venue ? " · "+d.venue : "")+(d.eventTime ? " · "+d.eventTime : ""),read:false});
        await ctx.scheduler.runAfter(0,ref("push:send"),{id});
      }
    }
    if (!page.isDone) await ctx.scheduler.runAfter(0, ref("notifications:sweep"), { cursor: page.continueCursor });
  },
});

export const delivery = internalQueryGeneric({
  args: { id: v.id("eventNotifications") }, handler: async (ctx, { id }) => {
    const row = await ctx.db.get(id);
    if (!row || row.deleted) return null;
    const pref=await ctx.db.query("notificationPrefs").withIndex("by_owner",q=>q.eq("owner",row.owner)).first();
    const kind=row.kind||"dayBefore";
    if(reminderKinds.includes(kind as ReminderKind)&&(pref?.ticketNotifications===false||pref?.[reminderPreference(kind as ReminderKind)]===false))return null;
    if(row.channel==="announcement"&&pref?.announcements===false)return null;
    if(row.channel==="social"&&pref?.socialInteractions===false)return null;
    const subscriptions = pref?.pushNotifications===false?[]:await ctx.db.query("pushSubscriptions").withIndex("by_owner", q => q.eq("owner", row.owner)).collect();
    return { title: row.title, body: row.body, destination:row.destination, channel:row.channel, subscriptions };
  },
});
export const recordWrappedPush=internalMutationGeneric({
  args:{id:v.id("eventNotifications"),state:v.union(v.literal("pending"),v.literal("sent"),v.literal("failed"),v.literal("skipped")),attempt:v.number(),retryIds:v.array(v.id("pushSubscriptions"))},
  handler:async(ctx,a)=>{
    const row=await ctx.db.get(a.id);if(!row||row.channel!=="wrapped"||row.deleted)return;
    await ctx.db.patch(row._id,{pushState:a.state,pushAttempts:a.attempt});
    if(a.state==="pending"&&a.attempt<3)await ctx.scheduler.runAfter(60000*a.attempt,ref("push:send"),{id:a.id,subscriptionIds:a.retryIds,attempt:a.attempt+1});
  }
});
export const prune = internalMutationGeneric({
  args: { id: v.id("pushSubscriptions") }, handler: async (ctx, { id }) => { if (await ctx.db.get(id)) await ctx.db.delete(id); },
});
