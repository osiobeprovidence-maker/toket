import { internalMutation as internalMutationGeneric, query as queryGeneric } from "./_generated/server";
import { v } from "convex/values";

export const authorize=queryGeneric({args:{eventId:v.id("experienceEvents")},handler:async(ctx,{eventId})=>{
  const u=await ctx.auth.getUserIdentity(); if (!u) return false;
  const p=await ctx.db.query("eventPasses").withIndex("by_event_owner",q=>q.eq("eventId",eventId).eq("owner",u.tokenIdentifier)).first();
  return !!p?.confirmedAt;
}});
export const register=internalMutationGeneric({args:{eventId:v.id("experienceEvents"),storageId:v.id("_storage")},handler:async(ctx,a)=>{
  const u=await ctx.auth.getUserIdentity(); if (!u) throw new Error("Sign in first.");
  const p=await ctx.db.query("eventPasses").withIndex("by_event_owner",q=>q.eq("eventId",a.eventId).eq("owner",u.tokenIdentifier)).first();
  const meta=await ctx.db.system.get("_storage",a.storageId);
  if (!p?.confirmedAt || !meta || meta.size>20*1024*1024 || !["image/jpeg","image/png","image/webp","video/mp4","video/webm"].includes(meta.contentType ?? "")) throw new Error("Invalid media.");
  await ctx.db.insert("eventUploads",{owner:u.tokenIdentifier,...a});
}});
export const canRead=queryGeneric({args:{storageId:v.id("_storage")},handler:async(ctx,{storageId})=>{
  const u=await ctx.auth.getUserIdentity(); if (!u) return false;
  const post=await ctx.db.query("eventPosts").withIndex("by_storage",q=>q.eq("storageId",storageId)).first();
  if (!post) return false;
  return !!(await ctx.db.query("eventPasses").withIndex("by_event_owner",q=>q.eq("eventId",post.eventId).eq("owner",u.tokenIdentifier)).first());
}});

