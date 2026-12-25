import { mutation as mutationGeneric, query as queryGeneric } from "./_generated/server";
import { v } from "convex/values";

export const requestConnection=mutationGeneric({args:{target:v.string()},handler:async(ctx,{target})=>{
  const u=await ctx.auth.getUserIdentity(); if (!u || target===u.tokenIdentifier) throw new Error("Sign in first.");
  const blocked=await ctx.db.query("chatBlocks").withIndex("by_pair",q=>q.eq("owner",u.tokenIdentifier).eq("target",target)).first()||await ctx.db.query("chatBlocks").withIndex("by_pair",q=>q.eq("owner",target).eq("target",u.tokenIdentifier)).first();
  if(blocked)throw new Error("You cannot connect with this account.");
  const p=await ctx.db.query("eventProfiles").withIndex("by_owner",q=>q.eq("owner",target)).first();
  if (!p?.visible) throw new Error("Profile unavailable.");
  const old=await ctx.db.query("eventConnections").withIndex("by_pair",q=>q.eq("owner",u.tokenIdentifier).eq("target",target)).first();
  if (!old) await ctx.db.insert("eventConnections",{owner:u.tokenIdentifier,target,accepted:false});
}});
export const accept=mutationGeneric({args:{id:v.id("eventConnections")},handler:async(ctx,{id})=>{
  const u=await ctx.auth.getUserIdentity();const row=await ctx.db.get(id);
  if (!u || row?.target!==u.tokenIdentifier) throw new Error("Request unavailable.");
  const blocked=await ctx.db.query("chatBlocks").withIndex("by_pair",q=>q.eq("owner",u.tokenIdentifier).eq("target",row.owner)).first()||await ctx.db.query("chatBlocks").withIndex("by_pair",q=>q.eq("owner",row.owner).eq("target",u.tokenIdentifier)).first();
  if(blocked)throw new Error("You cannot connect with this account.");
  await ctx.db.patch(id,{accepted:true});
}});
export const requests=queryGeneric({args:{},handler:async ctx=>{
  const u=await ctx.auth.getUserIdentity();if (!u) return [];
  return await ctx.db.query("eventConnections").withIndex("by_target",q=>q.eq("target",u.tokenIdentifier)).take(100);
}});
export const publicGuide=queryGeneric({args:{eventId:v.id("experienceEvents")},handler:async(ctx,{eventId})=>{
  const e=await ctx.db.get(eventId);if (!e) return null;
  return {name:e.name,date:e.date,time:e.time,venue:e.venue,guide:e.guide,mapUrl:e.mapUrl};
}});

