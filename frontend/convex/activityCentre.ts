import type { Id } from "./_generated/dataModel";
import { query as queryGeneric } from "./_generated/server";

export const centre=queryGeneric({
  args:{},
  handler:async ctx=>{
    const user=await ctx.auth.getUserIdentity();
    if(!user) return {events:[],moments:[],interactions:[]};
    const owner=user.tokenIdentifier;
    const passes=await ctx.db.query("eventPasses").withIndex("by_owner_ticket",q=>q.eq("owner",owner)).take(200);
    const events:{ticketId:string;eventId:Id<"experienceEvents">;name:string;date:string;venue:string;admittedAt?:number}[]=[];
    for(const pass of passes) {
      const ticket=await ctx.db.query("walletTickets").withIndex("by_owner_ticket",q=>q.eq("owner",owner).eq("ticketId",pass.ticketId)).first();
      const event=await ctx.db.get(pass.eventId);
      if(ticket && !ticket.deleted && event) events.push({ticketId:pass.ticketId,eventId:event._id,name:event.name,date:event.date,venue:event.venue,admittedAt:pass.admittedAt});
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
