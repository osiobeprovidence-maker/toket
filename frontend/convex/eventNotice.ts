import { makeFunctionReference } from "convex/server";
export async function eventNotice(ctx:any, owner:string, eventId:any, key:string, title:string, body:string, date:string, channel="announcement", destination?:string) {
  const ticketId="experience:"+key;
  const old=await ctx.db.query("eventNotifications").withIndex("by_kind",(q:any)=>q.eq("owner",owner).eq("ticketId",ticketId).eq("eventDate",date).eq("kind","experience")).first();
  if (old) return;
  const pref=await ctx.db.query("notificationPrefs").withIndex("by_owner",(q:any)=>q.eq("owner",owner)).first();
  if(channel==="social" && pref?.socialInteractions===false || channel==="announcement" && pref?.announcements===false)return;
  const id=await ctx.db.insert("eventNotifications",{owner,ticketId,eventDate:date,eventId,kind:"experience",channel,title,body,read:false,...(destination?{destination}:{}),...(channel==="wrapped"?{pushState:"pending",pushAttempts:0}:{})});
  await ctx.scheduler.runAfter(0,makeFunctionReference("push:send") as any,{id});
}
