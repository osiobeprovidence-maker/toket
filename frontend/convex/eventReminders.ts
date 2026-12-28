import { internalMutation as internalMutationGeneric, mutation as mutationGeneric, query as queryGeneric } from "./_generated/server";
import { makeFunctionReference } from "convex/server";
import { v } from "convex/values";
import { localReminderDue, reminderKinds, reminderPreference, reminderTitle } from "./eventClock";

export const preferences=mutationGeneric({
  args:{zone:v.string(),dayBefore:v.boolean(),eventDay:v.boolean()},
  handler:async(ctx,a)=>{
    const u=await ctx.auth.getUserIdentity(); if (!u) throw new Error("Sign in first.");
    try { new Intl.DateTimeFormat("en",{timeZone:a.zone}).format(); } catch { throw new Error("Invalid time zone."); }
    const row=await ctx.db.query("notificationPrefs").withIndex("by_owner",q=>q.eq("owner",u.tokenIdentifier)).first();
    if (row) await ctx.db.patch(row._id,a); else await ctx.db.insert("notificationPrefs",{owner:u.tokenIdentifier,...a});
  },
});
export const sweep=internalMutationGeneric({
  args:{cursor:v.union(v.string(),v.null())},
  handler:async(ctx,{cursor})=>{
    const page=await ctx.db.query("eventPasses").paginate({cursor,numItems:100});
    const now=Date.now();
    for (const p of page.page) {
      const ticket=await ctx.db.query("walletTickets").withIndex("by_owner_ticket",q=>q.eq("owner",p.owner).eq("ticketId",p.ticketId)).first();
      const event=await ctx.db.get(p.eventId);
      if (!ticket || ticket.deleted || !event || p.admitted) continue;
      const pref=await ctx.db.query("notificationPrefs").withIndex("by_owner",q=>q.eq("owner",p.owner)).first();
      for (const kind of reminderKinds) {
        if (pref?.ticketNotifications===false || pref?.[reminderPreference(kind)]===false || !localReminderDue(event.date,event.time,event.zone,pref?.zone || event.zone,now,kind)) continue;
        const old=await ctx.db.query("eventNotifications").withIndex("by_kind",q=>q.eq("owner",p.owner).eq("ticketId",p.ticketId).eq("eventDate",event.date).eq("kind",kind)).first();
        if (old) continue;
        const legacy=await ctx.db.query("eventNotifications").withIndex("by_event",q=>q.eq("owner",p.owner).eq("ticketId",p.ticketId).eq("eventDate",event.date)).collect();
        if (kind==="dayBefore" && legacy.some(n=>!n.kind)) continue;
        const id=await ctx.db.insert("eventNotifications",{owner:p.owner,ticketId:p.ticketId,eventDate:event.date,eventId:p.eventId,kind,
          title:reminderTitle(kind),
          body:event.name+" · "+event.venue+" · "+event.time+(kind==="eventDay" ? ". Your event is starting." : ". Prepare your ticket."),read:false});
        await ctx.scheduler.runAfter(0,makeFunctionReference("push:send") as any,{id});
      }
    }
    if (!page.isDone) await ctx.scheduler.runAfter(0,makeFunctionReference("eventReminders:sweep") as any,{cursor:page.continueCursor});
  },
});

export const getPreferences= queryGeneric({args:{},handler:async ctx=>{const u=await ctx.auth.getUserIdentity();if(!u)return {dayBefore:true,eventDay:true};const p=await ctx.db.query("notificationPrefs").withIndex("by_owner",q=>q.eq("owner",u.tokenIdentifier)).first();return {dayBefore:p?.dayBefore!==false,eventDay:p?.eventDay!==false}}});

