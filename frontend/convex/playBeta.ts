import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { makeChallenges } from "./challengeCatalog";
import { achievements, personality } from "./wrappedRules";
import { eventInstant } from "./eventClock";

async function user(ctx:any) {
  const u=await ctx.auth.getUserIdentity();
  if(!u)throw new Error("Sign in to use Play Beta.");
  return u;
}
export const list=query({args:{},handler:async ctx=>{
  const u=await ctx.auth.getUserIdentity();if(!u)return [];
  const rows=await ctx.db.query("playBetaEvents").withIndex("by_owner",q=>q.eq("owner",u.tokenIdentifier)).collect();
  const result=[];
  for(const row of rows){if(row.deleted)continue;const event=await ctx.db.get(row.eventId);
    if(event)result.push({id:row._id,experienceId:row.experienceId,name:event.name,date:event.date,venue:event.venue,mode:row.mode,coverUrl:event.coverUrl});}
  return result;
}});
export const create=mutation({args:{name:v.string(),date:v.string(),venue:v.string(),time:v.string(),zone:v.string(),description:v.string(),endAt:v.optional(v.number()),fingerprint:v.optional(v.string()),mode:v.union(v.literal("solo"),v.literal("friends"))},handler:async(ctx,a)=>{
  const u=await user(ctx);
  const name=a.name.trim().slice(0,120),venue=a.venue.trim().slice(0,240);
  if(!name||!venue||!/^\d{4}-\d{2}-\d{2}$/.test(a.date)||!Number.isFinite(Date.parse(a.date+"T12:00:00Z"))||new Date(a.date+"T12:00:00Z").toISOString().slice(0,10)!==a.date)throw new Error("Enter a valid name, date and venue.");
  if(a.time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(a.time))throw new Error("Enter a valid time.");
  try{new Intl.DateTimeFormat("en",{timeZone:a.zone});}catch{throw new Error("Invalid time zone.");}
  const start=eventInstant(a.date,a.time,a.zone);
  if(a.endAt!==undefined&&(!Number.isFinite(a.endAt)||a.endAt<= (start??eventInstant(a.date,"00:00",a.zone)??Infinity)))throw new Error("End time must follow the event start.");
  if(a.fingerprint){
    const old=await ctx.db.query("playBetaEvents").withIndex("by_owner_fingerprint",q=>q.eq("owner",u.tokenIdentifier).eq("fingerprint",a.fingerprint)).collect();
    const existing=old.find(r=>!r.deleted);if(existing){await ctx.db.patch(existing._id,{mode:a.mode});return existing.experienceId;}
  }
  const eventId=await ctx.db.insert("experienceEvents",{name,venue,date:a.date,time:a.time,zone:a.zone,organizer:u.tokenIdentifier,guide:"",mapUrl:"",description:a.description.slice(0,2000),beta:true,status:"scheduled",...(a.endAt!==undefined?{endAt:a.endAt}:{})});
  const experienceId=await ctx.db.insert("sharedExperiences",{eventId,owner:u.tokenIdentifier,title:name});
  const avatar=u.pictureUrl||u.picture;
  await ctx.db.insert("experienceMembers",{experienceId,owner:u.tokenIdentifier,name:String(u.name||"Tocket user").slice(0,80),...(typeof avatar==="string"&&avatar.startsWith("https://")?{avatar}:{})});
  for(const c of makeChallenges())await ctx.db.insert("experienceChallenges",{experienceId,...c});
  await ctx.db.insert("playBetaEvents",{owner:u.tokenIdentifier,eventId,experienceId,mode:a.mode,deleted:false,...(a.fingerprint?{fingerprint:a.fingerprint}:{})});
  return experienceId;
}});

export const setEnd=mutation({args:{experienceId:v.id("sharedExperiences"),endAt:v.number()},handler:async(ctx,a)=>{
  const u=await user(ctx),group=await ctx.db.get(a.experienceId);
  if(!group||group.owner!==u.tokenIdentifier)throw new Error("Experience unavailable.");
  const event=await ctx.db.get(group.eventId);
  if(!event?.beta||!Number.isFinite(a.endAt))throw new Error("End time unavailable.");
  const start=eventInstant(event.date,event.time,event.zone)??eventInstant(event.date,"00:00",event.zone);
  if(start===null||a.endAt<=start)throw new Error("End time must follow the event start.");
  await ctx.db.patch(event._id,{endAt:a.endAt,wrappedRevision:(event.wrappedRevision||0)+1});
}});
export const poster=mutation({args:{experienceId:v.id("sharedExperiences"),mediaId:v.id("experienceMedia")},handler:async(ctx,a)=>{
  const u=await user(ctx);
  const row=await ctx.db.query("playBetaEvents").withIndex("by_owner",q=>q.eq("owner",u.tokenIdentifier)).collect();
  const beta=row.find(r=>r.experienceId===a.experienceId&&!r.deleted);
  const media=await ctx.db.get(a.mediaId);
  if(!beta||!media||media.owner!==u.tokenIdentifier||media.experienceId!==a.experienceId||!media.mime.startsWith("image/"))throw new Error("Poster unavailable.");
  const url=await ctx.storage.getUrl(media.storageId);if(!url)throw new Error("Poster unavailable.");
  await ctx.db.patch(media._id,{purpose:"poster"});
  await ctx.db.patch(beta.eventId,{coverUrl:url});
}});
export const remove=mutation({args:{id:v.id("playBetaEvents")},handler:async(ctx,{id})=>{
  const u=await user(ctx),row=await ctx.db.get(id);
  if(!row||row.owner!==u.tokenIdentifier)throw new Error("Experience unavailable.");
  await ctx.db.patch(id,{deleted:true});await ctx.db.patch(row.eventId,{status:"cancelled"});
}});
export const setMode=mutation({args:{experienceId:v.id("sharedExperiences"),mode:v.union(v.literal("solo"),v.literal("friends"))},handler:async(ctx,a)=>{
  const u=await user(ctx);
  const rows=await ctx.db.query("playBetaEvents").withIndex("by_owner",q=>q.eq("owner",u.tokenIdentifier)).collect();
  const row=rows.find(r=>r.experienceId===a.experienceId&&!r.deleted);
  if(!row)throw new Error("Experience unavailable.");
  await ctx.db.patch(row._id,{mode:a.mode});
}});
export const summary=query({args:{experienceId:v.id("sharedExperiences")},handler:async(ctx,{experienceId})=>{
  const u=await ctx.auth.getUserIdentity();if(!u)return null;
  const member=await ctx.db.query("experienceMembers").withIndex("by_pair",q=>q.eq("experienceId",experienceId).eq("owner",u.tokenIdentifier)).first();
  const group=await ctx.db.get(experienceId),event=group&&await ctx.db.get(group.eventId);
  if(!member||!event?.beta||event.status==="cancelled")return null;
  const progress=await ctx.db.query("challengeProgress").withIndex("by_group",q=>q.eq("experienceId",experienceId)).collect();
  const media=await ctx.db.query("experienceMedia").withIndex("by_group",q=>q.eq("experienceId",experienceId)).collect();
  const activities=[];
  for(const p of progress){if(p.owner!==u.tokenIdentifier||!p.completedAt)continue;const c=await ctx.db.get(p.challengeId);if(c)activities.push({label:c.prompt,category:c.category.toLowerCase(),at:p.completedAt});}
  const memories=media.filter(m=>m.owner===u.tokenIdentifier&&!m.purpose).length;
  return {name:event.name,activities,memories,achievements:achievements(activities,memories,Infinity,0,false).filter(a=>a!=="Early Bird"),personality:personality(activities.length,memories,false,activities.map(a=>a.category))};
}});
