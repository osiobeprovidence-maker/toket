import { internalMutation as internalMutationGeneric } from "./_generated/server";
import { makeFunctionReference } from "convex/server";
import { v } from "convex/values";
import { eventNotice } from "./eventNotice";
export const deliver=internalMutationGeneric({
  args:{eventId:v.id("experienceEvents"),kind:v.union(v.literal("announcement"),v.literal("arrival")),key:v.string(),body:v.string(),owner:v.string(),cursor:v.union(v.string(),v.null())},
  handler:async(ctx,a)=>{
    const page=a.kind==="announcement" ?
      await ctx.db.query("eventPasses").withIndex("by_event",q=>q.eq("eventId",a.eventId)).paginate({cursor:a.cursor,numItems:100}) :
      await ctx.db.query("eventFollows").withIndex("by_target",q=>q.eq("target",a.owner)).paginate({cursor:a.cursor,numItems:100});
    const event=await ctx.db.get(a.eventId); if (!event) return;
    for (const row of page.page) await eventNotice(ctx,row.owner,a.eventId,a.key,a.kind==="announcement"?"Event announcement":"A friend is at an event",a.body,event.date,a.kind==="announcement"?"announcement":"social");
    if (!page.isDone) await ctx.scheduler.runAfter(0,makeFunctionReference("eventFanout:deliver") as any,{...a,cursor:page.continueCursor});
  },
});

