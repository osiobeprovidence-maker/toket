import { eventNotice } from "./eventNotice";
import { mutation, query, internalMutation } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { makeChallenges } from "./challengeCatalog";
import { localParts } from "./eventClock";

type Ctx=any;
async function identity(ctx:Ctx){
  const u=await ctx.auth.getUserIdentity(); if(!u) throw new Error("Sign in first."); return u;
}
async function member(ctx:Ctx,id:Id<"sharedExperiences">,owner:string){
  const m=await ctx.db.query("experienceMembers").withIndex("by_pair",(q:any)=>q.eq("experienceId",id).eq("owner",owner)).first();
  if(!m) throw new Error("Experience unavailable."); return m;
}
async function addMember(ctx:Ctx,id:Id<"sharedExperiences">,u:any){
  const old=await ctx.db.query("experienceMembers").withIndex("by_pair",(q:any)=>q.eq("experienceId",id).eq("owner",u.tokenIdentifier)).first();
  if(!old){
    const members=await ctx.db.query("experienceMembers").withIndex("by_group",(q:any)=>q.eq("experienceId",id)).take(51);
    if(members.length>=50)throw new Error("This group is full.");
    const avatar=u.pictureUrl||u.picture;
    await ctx.db.insert("experienceMembers",{experienceId:id,owner:u.tokenIdentifier,name:String(u.name||"Tocket user").slice(0,80),...(typeof avatar==="string"&&avatar.startsWith("https://")?{avatar}:{})});
  }
}
async function ticketPass(ctx:Ctx,eventId:Id<"experienceEvents">,owner:string){
  const p=await ctx.db.query("eventPasses").withIndex("by_event_owner",(q:any)=>q.eq("eventId",eventId).eq("owner",owner)).first();
  if(!p) return null;
  const t=await ctx.db.query("walletTickets").withIndex("by_owner_ticket",(q:any)=>q.eq("owner",owner).eq("ticketId",p.ticketId)).first();
  return t&&!t.deleted?p:null;
}
function demoEnabled(){return process.env.TOCKET_DEMO_SEED==="enabled" && process.env.CONVEX_CLOUD_URL==="https://kindhearted-setter-792.eu-west-1.convex.cloud";}
function phaseAllowed(event:any,phase:string,pass:any,now:number){
  if(event.status==="cancelled" || (event.endAt && now>=event.endAt))return false;
  if(event.beta)return true;
  if(event.demo && demoEnabled())return true;
  if(!pass?.confirmedAt)return false;
  const local=localParts(now,event.zone);
  if(phase==="before") return local.date<=event.date;
  if(phase==="after") return local.date>event.date;
  return local.date===event.date;
}
function validToken(token:string){return /^[a-f0-9]{32}$/.test(token)}
export const create=mutation({args:{eventId:v.id("experienceEvents")},handler:async(ctx,{eventId})=>{
  const u=await identity(ctx),event=await ctx.db.get(eventId);
  const attendee=event?await ticketPass(ctx,eventId,u.tokenIdentifier):null;
  if(!event || (!(event.demo && demoEnabled()) && (!attendee || !attendee.confirmedAt || (attendee.attendanceStatus!=="confirmed"&&!attendee.admitted)))) throw new Error("Confirm attendance with your linked ticket before starting Tocket Play.");
  if(event.status==="cancelled"||(event.endAt&&Date.now()>=event.endAt))throw new Error("This event has ended or was cancelled.");
  const joined=await ctx.db.query("experienceMembers").withIndex("by_owner",q=>q.eq("owner",u.tokenIdentifier)).take(100);
  for(const m of joined){const group=await ctx.db.get(m.experienceId);if(group?.eventId===eventId)return group._id;}
  const old=await ctx.db.query("sharedExperiences").withIndex("by_owner",q=>q.eq("owner",u.tokenIdentifier)).collect();
  const existing=old.find(e=>e.eventId===eventId);if(existing)return existing._id;
  const id=await ctx.db.insert("sharedExperiences",{eventId,owner:u.tokenIdentifier,title:event.name});
  await addMember(ctx,id,u);
  for(const c of makeChallenges()) await ctx.db.insert("experienceChallenges",{experienceId:id,...c});
  return id;
}});
export const mine=query({args:{},handler:async ctx=>{
  const u=await ctx.auth.getUserIdentity();if(!u)return [];
  const rows=await ctx.db.query("experienceMembers").withIndex("by_owner",q=>q.eq("owner",u.tokenIdentifier)).take(100);
  const result=[];
  for(const row of rows){const g=await ctx.db.get(row.experienceId);if(g){const event=await ctx.db.get(g.eventId);if(event)result.push({id:g._id,eventId:g.eventId,name:g.title,date:event.date,venue:event.venue});}}
  return result;
}});
export const view=query({args:{id:v.id("sharedExperiences")},handler:async(ctx,{id})=>{
  const u=await ctx.auth.getUserIdentity();if(!u)return null;
  const membership=await ctx.db.query("experienceMembers").withIndex("by_pair",q=>q.eq("experienceId",id).eq("owner",u.tokenIdentifier)).first();
  if(!membership)return null;
  const g=await ctx.db.get(id);if(!g)throw new Error("Experience unavailable.");
  const event=await ctx.db.get(g.eventId);if(!event||event.status==="cancelled")return null;
  const pass=await ticketPass(ctx,g.eventId,u.tokenIdentifier);
  const members=await ctx.db.query("experienceMembers").withIndex("by_group",q=>q.eq("experienceId",id)).collect();
  const invites=await ctx.db.query("experienceInvites").withIndex("by_group",q=>q.eq("experienceId",id)).collect();
  const board=await ctx.db.query("experienceChallenges").withIndex("by_number",q=>q.eq("experienceId",id)).collect();
  const progress=await ctx.db.query("challengeProgress").withIndex("by_group",q=>q.eq("experienceId",id)).collect();
  const media=await ctx.db.query("experienceMedia").withIndex("by_group",q=>q.eq("experienceId",id)).collect();
  const today=localParts(Date.now(),event.zone).date;
  const beta=event.beta?await ctx.db.query("playBetaEvents").withIndex("by_event",q=>q.eq("eventId",event._id)).first():null;
  const wrappedReady=!!event.endAt&&Date.now()>=event.endAt&&(event.beta?!!beta:!!pass?.confirmedAt);
  return {id,betaMode:beta?.mode,wrappedReady,ticketId:pass?.ticketId,admitted:!!pass?.admitted,confirmed:!!pass?.confirmedAt,stage:event.beta?"Play Beta · Unverified":event.demo&&demoEnabled()?"Demo":today<event.date?"Before event":today>event.date?"After event":pass?.confirmedAt?"Attendance confirmed":"Event day",event:{id:event._id,name:event.name,date:event.date,time:event.time,venue:event.venue,zone:event.zone,guide:event.guide,description:event.description,coverUrl:event.coverUrl,demo:event.demo,beta:event.beta},owner:g.owner===u.tokenIdentifier,
    members:members.map(m=>({owner:m.owner,name:m.name,avatar:m.avatar})),
    invites:invites.map(i=>({id:i._id,status:i.status,target:i.target?members.find(m=>m.owner===i.target)?.name||"Invited friend":"Share link"})),
    board:board.map(c=>({id:c._id,number:c.number,category:c.category,phase:c.phase,locked:!phaseAllowed(event,c.phase,pass,Date.now()),
      revealed:!!c.revealedAt,...(c.revealedAt?{prompt:c.prompt,method:c.method,revealedBy:c.revealedBy,revealedAt:c.revealedAt}:{})})),
    progress:progress.map(p=>({challengeId:p.challengeId,owner:p.owner,mine:p.owner===u.tokenIdentifier,startedAt:p.startedAt,completedAt:p.completedAt,...(p.owner===u.tokenIdentifier?{response:p.response,mediaId:p.mediaId}:{})})),
    media:media.filter(m=>!m.purpose&&(m.visibility==="group"||m.owner===u.tokenIdentifier)).map(m=>({id:m._id,storageId:m.storageId,owner:m.owner,mine:m.owner===u.tokenIdentifier,visibility:m.visibility,caption:m.caption,mime:m.mime,challengeId:m.challengeId,createdAt:m.createdAt}))};
}});
export const invite=mutation({args:{id:v.optional(v.id("sharedExperiences")),target:v.optional(v.string()),token:v.string()},handler:async(ctx,a)=>{
  const u=await identity(ctx);
  if(!validToken(a.token))throw new Error("Invalid invitation token.");
  if(a.id)await member(ctx,a.id,u.tokenIdentifier);
  if(a.target===u.tokenIdentifier)throw new Error("Cannot invite yourself.");
  if(await ctx.db.query("experienceInvites").withIndex("by_token",q=>q.eq("token",a.token)).first())throw new Error("Token already used.");
  if(a.target){
    const known=await ctx.db.query("members").withIndex("by_subject",q=>q.eq("subject",a.target!)).first();
    const contact=await ctx.db.query("contactDirectory").withIndex("by_owner",q=>q.eq("owner",a.target!)).first();
    if(!known&&!contact)throw new Error("Friend unavailable.");
  }
  await ctx.db.insert("experienceInvites",{token:a.token,from:u.tokenIdentifier,...(a.id?{experienceId:a.id}:{}),...(a.target?{target:a.target}:{}),status:"pending",createdAt:Date.now()});
  if(a.target && a.id){const g=await ctx.db.get(a.id);const e=g&&await ctx.db.get(g.eventId);if(e)await eventNotice(ctx,a.target,g!.eventId,"invite:"+a.token,"Event invitation","You have been invited to "+e.name+". Open Activity to review your invitation.",e.date);}
  return a.token;
}});
export const preview=query({args:{token:v.string()},handler:async(ctx,{token})=>{
  const u=await ctx.auth.getUserIdentity();if(!u)return null;
  const i=await ctx.db.query("experienceInvites").withIndex("by_token",q=>q.eq("token",token)).first();
  if(!i || i.status!=="pending" || Date.now()-i.createdAt>7*86400000 || (i.target && i.target!==u.tokenIdentifier))return null;
  const g=i.experienceId?await ctx.db.get(i.experienceId):null;
  const account=await ctx.db.query("members").withIndex("by_subject",q=>q.eq("subject",i.from)).first();
  const from=await ctx.db.query("eventProfiles").withIndex("by_owner",q=>q.eq("owner",i.from)).first();
  const m=i.experienceId?await ctx.db.query("experienceMembers").withIndex("by_pair",q=>q.eq("experienceId",i.experienceId!).eq("owner",i.from)).first():null;
  return {title:g?.title||"Tocket friend invitation",from:m?.name||from?.name||account?.name||"Tocket member",isGroup:!!g};
}});
export const accept=mutation({args:{token:v.string()},handler:async(ctx,{token})=>{
  const u=await identity(ctx);const i=await ctx.db.query("experienceInvites").withIndex("by_token",q=>q.eq("token",token)).first();
  if(!i || i.status!=="pending" || Date.now()-i.createdAt>7*86400000 || i.from===u.tokenIdentifier || (i.target && i.target!==u.tokenIdentifier))throw new Error("Invitation unavailable.");
  if(i.experienceId){await addMember(ctx,i.experienceId,u);}
  else {
    const old=await ctx.db.query("eventConnections").withIndex("by_pair",q=>q.eq("owner",i.from).eq("target",u.tokenIdentifier)).first();
    if(old)await ctx.db.patch(old._id,{accepted:true});else await ctx.db.insert("eventConnections",{owner:i.from,target:u.tokenIdentifier,accepted:true});
  }
  await ctx.db.patch(i._id,{status:"accepted",acceptedBy:u.tokenIdentifier});return i.experienceId||null;
}});
export const reveal=mutation({args:{id:v.id("sharedExperiences"),number:v.optional(v.number())},handler:async(ctx,a)=>{
  const u=await identity(ctx);await member(ctx,a.id,u.tokenIdentifier);
  const g=await ctx.db.get(a.id);if(!g)throw new Error("Experience unavailable.");
  const event=await ctx.db.get(g.eventId);if(!event)throw new Error("Event unavailable.");
  const pass=await ticketPass(ctx,g.eventId,u.tokenIdentifier);
  const board=await ctx.db.query("experienceChallenges").withIndex("by_number",q=>q.eq("experienceId",a.id)).collect();
  const eligible=board.filter(c=>!c.revealedAt && phaseAllowed(event,c.phase,pass,Date.now()));
  const c=a.number===undefined?eligible[Math.floor(Math.random()*eligible.length)]:board.find(c=>c.number===a.number);
  if(!c)throw new Error("No available challenge.");
  if(c.revealedAt)return c._id;
  if(!phaseAllowed(event,c.phase,pass,Date.now()))throw new Error("This challenge unlocks in its event stage.");
  await ctx.db.patch(c._id,{revealedBy:u.tokenIdentifier,revealedAt:Date.now()});return c._id;
}});
export const progress=mutation({args:{id:v.id("sharedExperiences"),challengeId:v.id("experienceChallenges"),complete:v.boolean(),response:v.optional(v.string()),mediaId:v.optional(v.id("experienceMedia"))},handler:async(ctx,a)=>{
  const u=await identity(ctx);await member(ctx,a.id,u.tokenIdentifier);
  const c=await ctx.db.get(a.challengeId);if(!c || c.experienceId!==a.id || !c.revealedAt)throw new ConvexError("Challenge unavailable.");
  const g=await ctx.db.get(a.id);const event=g&&await ctx.db.get(g.eventId);
  if(!g||!event||!phaseAllowed(event,c.phase,await ticketPass(ctx,g.eventId,u.tokenIdentifier),Date.now()))throw new ConvexError("This challenge is unavailable at this event stage.");
  const old=await ctx.db.query("challengeProgress").withIndex("by_pair",q=>q.eq("challengeId",a.challengeId).eq("owner",u.tokenIdentifier)).first();
  if(old?.completedAt)return;
  if(!a.complete){if(!old)await ctx.db.insert("challengeProgress",{experienceId:a.id,challengeId:a.challengeId,owner:u.tokenIdentifier,startedAt:Date.now()});return;}
  const response=a.response?.trim().slice(0,2000);
  if(c.method==="text" && !response)throw new ConvexError("Add a response.");
  if(c.method==="photo"||c.method==="video"){
    const media=a.mediaId?await ctx.db.get(a.mediaId):null;
    if(!media || media.experienceId!==a.id || media.owner!==u.tokenIdentifier || !media.mime.startsWith(c.method==="photo"?"image/":"video/"))throw new ConvexError("Upload the required "+c.method+" first.");
  }
  const values={completedAt:Date.now(),...(response?{response}:{}),...(a.mediaId?{mediaId:a.mediaId}:{})};
  if(old)await ctx.db.patch(old._id,values);else await ctx.db.insert("challengeProgress",{experienceId:a.id,challengeId:a.challengeId,owner:u.tokenIdentifier,startedAt:Date.now(),...values});
}});
export const canUpload=query({args:{id:v.id("sharedExperiences")},handler:async(ctx,{id})=>{
  const u=await ctx.auth.getUserIdentity();if(!u)return false;
  const membership=await ctx.db.query("experienceMembers").withIndex("by_pair",q=>q.eq("experienceId",id).eq("owner",u.tokenIdentifier)).first();
  const group=await ctx.db.get(id),event=group&&await ctx.db.get(group.eventId),pass=group&&await ticketPass(ctx,group.eventId,u.tokenIdentifier);
  return !!membership&&!!event&&event.status!=="cancelled"&&(!event.endAt||Date.now()<event.endAt)&&(!!event.beta||(event.demo&&demoEnabled())||!!pass?.confirmedAt);
}});
export const registerMedia=internalMutation({args:{id:v.id("sharedExperiences"),storageId:v.id("_storage"),visibility:v.string(),caption:v.string(),challengeId:v.optional(v.id("experienceChallenges")),mime:v.string()},handler:async(ctx,a)=>{
  const u=await identity(ctx);await member(ctx,a.id,u.tokenIdentifier);
  const group=await ctx.db.get(a.id),event=group&&await ctx.db.get(group.eventId),pass=group&&await ticketPass(ctx,group.eventId,u.tokenIdentifier);
  if(!event||event.status==="cancelled"||(event.endAt&&Date.now()>=event.endAt)||(!event.beta&&!(event.demo&&demoEnabled())&&!pass?.confirmedAt))throw new Error("Confirm attendance before sharing event moments.");
  if(!["private","group"].includes(a.visibility))throw new Error("Invalid visibility.");
  if(a.challengeId){const c=await ctx.db.get(a.challengeId);if(!c||c.experienceId!==a.id||!c.revealedAt)throw new Error("Invalid challenge.");}
  return await ctx.db.insert("experienceMedia",{experienceId:a.id,owner:u.tokenIdentifier,storageId:a.storageId,visibility:a.visibility,caption:a.caption.slice(0,2000),mime:a.mime,createdAt:Date.now(),...(a.challengeId?{challengeId:a.challengeId}:{})});
}});
export const readable=query({args:{storageId:v.id("_storage")},handler:async(ctx,{storageId})=>{
  const u=await ctx.auth.getUserIdentity();if(!u)return false;
  const m=await ctx.db.query("experienceMedia").withIndex("by_storage",q=>q.eq("storageId",storageId)).first();
  if(!m)return false;
  const membership=await ctx.db.query("experienceMembers").withIndex("by_pair",q=>q.eq("experienceId",m.experienceId).eq("owner",u.tokenIdentifier)).first();
  return !!membership && (m.visibility==="group"||m.owner===u.tokenIdentifier);
}});

export const invitations=query({args:{},handler:async ctx=>{
  const u=await ctx.auth.getUserIdentity();if(!u)return [];
  const rows=await ctx.db.query("experienceInvites").withIndex("by_target",q=>q.eq("target",u.tokenIdentifier)).take(100);
  const result=[];for(const i of rows){if(i.status!=="pending"||Date.now()-i.createdAt>7*86400000)continue;
    const g=i.experienceId?await ctx.db.get(i.experienceId):null;result.push({token:i.token,title:g?.title||"Friend invitation"});}
  return result;
}});

export const demo=query({args:{},handler:async ctx=>{
  if(!demoEnabled())return null;
  const e=await ctx.db.query("experienceEvents").withIndex("by_demo",q=>q.eq("demo",true)).first();
  return e?{id:e._id,name:e.name,date:e.date,venue:e.venue}:null;
}});
export const seedRave=internalMutation({args:{},handler:async ctx=>{
  if(!demoEnabled())throw new Error("RAVE demo is restricted to the staging deployment.");
  const old=await ctx.db.query("experienceEvents").withIndex("by_demo",q=>q.eq("demo",true)).first();
  if(old)return old._id;
  const date=new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Lagos",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
  const part=(type:string)=>date.find(p=>p.type===type)?.value;
  return await ctx.db.insert("experienceEvents",{name:"RAVE",date:part("year")+"-"+part("month")+"-"+part("day"),time:"19:30",venue:"Lagos",zone:"Africa/Lagos",organizer:"staging-demo",guide:"Staging demonstration event.",mapUrl:"",description:"A shared music event experience. This staging demo unlocks every challenge stage.",demo:true});
}});
