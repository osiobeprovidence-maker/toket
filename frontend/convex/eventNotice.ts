import { makeFunctionReference } from "convex/server";
export async function eventNotice(ctx:any, owner:string, eventId:any, key:string, title:string, body:string, date:string) {
  const ticketId="experience:"+key;
  const old=await ctx.db.query("eventNotifications").withIndex("by_kind",(q:any)=>q.eq("owner",owner).eq("ticketId",ticketId).eq("eventDate",date).eq("kind","experience")).first();
  if (old) return;
  const id=await ctx.db.insert("eventNotifications",{owner,ticketId,eventDate:date,eventId,kind:"experience",title,body,read:false});
  await ctx.scheduler.runAfter(0,makeFunctionReference("push:send") as any,{id});
}
