import { v } from "convex/values";
import { makeFunctionReference } from "convex/server";
import { internalMutation, mutation, query } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { eventNotice } from "./eventNotice";
import { eventInstant } from "./eventClock";
import { achievements, compareScores, personality, WRAPPED_FORMAT } from "./wrappedRules";

const task=(name:string)=>makeFunctionReference("wrapped:"+name) as any;
const revision=(event:{wrappedRevision?:number})=>event.wrappedRevision||0;
const due=(event:{status?:string;endAt?:number;demo?:boolean},now:number)=>
  !event.demo && event.status!=="cancelled" && typeof event.endAt==="number" && now>=event.endAt;
const labels:Record<string,string>={arrived:"Arrival",entrance:"Entrance photo",venue:"Venue exploration",stage:"Stage capture",atmosphere:"Atmosphere",friends:"Friends",discover:"Discover attendees",share:"Share a moment"};

// The periodic sweep also catches events completed while the deployment was offline.
export const sweep=internalMutation({args:{cursor:v.union(v.string(),v.null())},handler:async(ctx,{cursor})=>{
  const page=await ctx.db.query("experienceEvents").paginate({cursor,numItems:25});
  const now=Date.now();
  for(const event of page.page) {
    if(!due(event,now))continue;
    const run=await ctx.db.query("wrappedRuns").withIndex("by_event_revision",q=>q.eq("eventId",event._id).eq("revision",revision(event))).first();
    if(!run) {
      const id=await ctx.db.insert("wrappedRuns",{eventId:event._id,revision:revision(event),state:"building",cursor:null,updatedAt:now});
      await ctx.scheduler.runAfter(0,task("batch"),{runId:id});
    } else if(run.state!=="ready" && run.state!=="failed" && now-run.updatedAt>10*60000) {
      const attempts=(run.attempts||0)+1;
      await ctx.db.patch(run._id,{updatedAt:now,attempts,...(attempts>=3?{state:"failed" as const}:{})});
      if(attempts<3)await ctx.scheduler.runAfter(0,task("batch"),{runId:run._id});
    }
  }
  if(!page.isDone)await ctx.scheduler.runAfter(0,task("sweep"),{cursor:page.continueCursor});
}});

async function snapshot(ctx:any,event:any,pass:any) {
  const ticket=await ctx.db.query("walletTickets").withIndex("by_owner_ticket",(q:any)=>q.eq("owner",pass.owner).eq("ticketId",pass.ticketId)).first();
  const account=await ctx.db.query("members").withIndex("by_subject",(q:any)=>q.eq("subject",pass.owner)).first();
  if(!ticket || ticket.deleted || ticket.details?.isSample || event.demo || /@(?:example\.invalid|tocket-qa\.invalid)$/i.test(account?.email||"") ||
    !pass.confirmedAt || pass.confirmedAt>event.endAt) return null;
  const limit=200;
  const progress=await ctx.db.query("challengeProgress").withIndex("by_owner",(q:any)=>q.eq("owner",pass.owner)).take(limit+1);
  const media=await ctx.db.query("experienceMedia").withIndex("by_owner",(q:any)=>q.eq("owner",pass.owner)).take(limit+1);
  const posts=await ctx.db.query("eventPosts").withIndex("by_owner",(q:any)=>q.eq("owner",pass.owner)).take(limit+1);
  const incomplete=progress.length>limit || media.length>limit || posts.length>limit ||
    pass.completed.some((key:string)=>!pass.activityTimes?.[key]);
  if(incomplete)return {state:"unavailable" as const,data:{reason:"Some participation records could not be verified."}};
  const groupCache=new Map<string,any>();
  async function group(id:any) {
    if(!groupCache.has(id))groupCache.set(id,await ctx.db.get(id));
    return groupCache.get(id);
  }
  const activities:{key:string;label:string;category:string;at:number;group?:string}[]=[];
  const seen=new Set<string>();
  for(const p of progress) {
    if(!p.completedAt || p.completedAt>event.endAt)continue;
    const g=await group(p.experienceId);
    if(g?.eventId!==event._id)continue;
    const challenge=await ctx.db.get(p.challengeId);
    if(!challenge || challenge.experienceId!==p.experienceId || seen.has(p.challengeId))continue;
    seen.add(p.challengeId);
    activities.push({key:String(p.challengeId),label:challenge.prompt,category:challenge.category.toLowerCase(),at:p.completedAt,group:String(p.experienceId)});
  }
  for(const key of pass.completed) {
    const at=pass.activityTimes?.[key];
    if(at && at<=event.endAt && labels[key] && !seen.has("ticket:"+key)) {
      seen.add("ticket:"+key);activities.push({key:"ticket:"+key,label:labels[key],category:key==="friends"||key==="discover"?"social":"event",at});
    }
  }
  const memories:{key:string;storageId:string;source:"shared"|"event";mime:string;caption:string;at:number;group?:string;shared:boolean}[]=[];
  const storage=new Set<string>();
  for(const m of media) {
    if(m.createdAt>event.endAt || (await group(m.experienceId))?.eventId!==event._id || storage.has(m.storageId))continue;
    storage.add(m.storageId);
    memories.push({key:String(m._id),storageId:m.storageId,source:"shared",mime:m.mime,caption:m.caption,at:m.createdAt,group:String(m.experienceId),shared:m.visibility==="group"});
  }
  for(const p of posts) {
    if(p.eventId!==event._id || p.kind!=="moment" || !p.storageId || p.createdAt>event.endAt || storage.has(p.storageId))continue;
    const meta=await ctx.db.system.get("_storage",p.storageId);
    if(!meta?.contentType || !/^(image|video)\//.test(meta.contentType))continue;
    storage.add(p.storageId);
    memories.push({key:String(p._id),storageId:p.storageId,source:"event",mime:meta.contentType,caption:p.caption,at:p.createdAt,shared:true});
  }
  activities.sort((a,b)=>a.at-b.at||a.key.localeCompare(b.key));
  memories.sort((a,b)=>b.at-a.at||a.key.localeCompare(b.key));
  const groupIds=new Set(activities.flatMap(a=>a.group?[a.group]:[]));
  const groups=[...groupIds].map(id=>({id,activities:activities.filter(a=>a.group===id).length,shared:memories.filter(m=>m.group===id&&m.shared).length}));
  const start=eventInstant(event.date,event.time,event.zone);
  return {state:"ready" as const,data:{format:WRAPPED_FORMAT,name:event.name,date:event.date,venue:event.venue,coverUrl:event.coverUrl||"",
    activities,memories,groups,confirmedAt:pass.confirmedAt,start:start??pass.confirmedAt,
    attendance:pass.verificationStatus==="venue_verified"||pass.admitted?"venue_verified":"user_confirmed"}};
}

async function betaSnapshot(ctx:any,event:any,group:any,member:any) {
  const progress=await ctx.db.query("challengeProgress").withIndex("by_group",(q:any)=>q.eq("experienceId",group._id)).collect();
  const media=await ctx.db.query("experienceMedia").withIndex("by_group",(q:any)=>q.eq("experienceId",group._id)).collect();
  const activities=[];
  for(const p of progress) {
    if(p.owner!==member.owner || !p.completedAt || p.completedAt>event.endAt)continue;
    const c=await ctx.db.get(p.challengeId);
    if(c)activities.push({key:String(c._id),label:c.prompt,category:c.category.toLowerCase(),at:p.completedAt});
  }
  const memories=media.filter((m:any)=>m.owner===member.owner&&!m.purpose&&m.createdAt<=event.endAt)
    .map((m:any)=>({key:String(m._id),storageId:m.storageId,source:"shared",mime:m.mime,caption:m.caption,at:m.createdAt,group:String(group._id),shared:m.visibility==="group"}));
  return {state:"ready" as const,data:{format:WRAPPED_FORMAT,name:event.name,date:event.date,venue:event.venue,coverUrl:event.coverUrl||"",
    activities,memories,groups:[],confirmedAt:null,start:eventInstant(event.date,event.time,event.zone),beta:true}};
}

export const batch=internalMutation({args:{runId:v.id("wrappedRuns")},handler:async(ctx,{runId})=>{
  const run=await ctx.db.get(runId);if(!run || run.state==="ready" || run.state==="failed")return;
  const event=await ctx.db.get(run.eventId);
  if(!event || !due(event,Date.now()) || revision(event)!==run.revision)return;
  if(run.state==="building") {
    if(event.beta) {
      const group=await ctx.db.query("sharedExperiences").withIndex("by_event",q=>q.eq("eventId",event._id)).first();
      if(!group)return;
      const page=await ctx.db.query("experienceMembers").withIndex("by_group",q=>q.eq("experienceId",group._id)).paginate({cursor:run.cursor,numItems:2});
      for(const member of page.page) {
        if(member._creationTime>event.endAt)continue;
        const old=await ctx.db.query("wrappedStories").withIndex("by_event_owner_revision",q=>q.eq("eventId",event._id).eq("owner",member.owner).eq("revision",run.revision)).first();
        if(!old)await ctx.db.insert("wrappedStories",{eventId:event._id,owner:member.owner,ticketId:"beta:"+group._id,revision:run.revision,...await betaSnapshot(ctx,event,group,member),generatedAt:Date.now()});
      }
      await ctx.db.patch(runId,{cursor:page.isDone?null:page.continueCursor,state:page.isDone?"notifying":"building",updatedAt:Date.now()});
    } else {
    const page=await ctx.db.query("eventPasses").withIndex("by_event",q=>q.eq("eventId",event._id)).paginate({cursor:run.cursor,numItems:2});
    for(const pass of page.page) {
      const result=await snapshot(ctx,event,pass);if(!result)continue;
      const old=await ctx.db.query("wrappedStories").withIndex("by_event_owner_revision",q=>q.eq("eventId",event._id).eq("owner",pass.owner).eq("revision",run.revision)).first();
      if(!old)await ctx.db.insert("wrappedStories",{eventId:event._id,owner:pass.owner,ticketId:pass.ticketId,revision:run.revision,...result,generatedAt:Date.now()});
      if(result.state==="ready") {
        const exists=await ctx.db.query("wrappedScores").withIndex("by_event_owner_revision",q=>q.eq("eventId",event._id).eq("owner",pass.owner).eq("revision",run.revision)).first();
        if(!exists)await ctx.db.insert("wrappedScores",{eventId:event._id,owner:pass.owner,revision:run.revision,
          activities:result.data.activities.length,memories:result.data.memories.length,groups:result.data.groups});
      }
    }
    await ctx.db.patch(runId,{cursor:page.isDone?null:page.continueCursor,state:page.isDone?"notifying":"building",updatedAt:Date.now()});
    }
  } else {
    const page=await ctx.db.query("wrappedStories").withIndex("by_event_revision",q=>q.eq("eventId",event._id).eq("revision",run.revision)).paginate({cursor:run.cursor,numItems:25});
    for(const story of page.page)if(story.state==="ready") {
      await eventNotice(ctx,story.owner,event._id,"wrapped:"+event._id,"Your "+event.name+" Wrapped is ready!","Your moments, challenges and event highlights are waiting. Come relive your experience.",event.date,"wrapped",story.ticketId.startsWith("beta:")?"/experience/"+story.ticketId.slice(5)+"/results?wrapped=1":"/wrapped?ticket="+encodeURIComponent(story.ticketId));
      if(!story.notificationCreatedAt)await ctx.db.patch(story._id,{notificationCreatedAt:Date.now()});
    }
    await ctx.db.patch(runId,{cursor:page.isDone?null:page.continueCursor,state:page.isDone?"ready":"notifying",updatedAt:Date.now(),...(page.isDone?{completedAt:Date.now()}:{})});
  }
  const updated=await ctx.db.get(runId);
  if(updated?.state!=="ready")await ctx.scheduler.runAfter(0,task("batch"),{runId});
}});

async function lookup(ctx:any,ticketId:string,owner:string) {
  if(ticketId.startsWith("beta:")) {
    const id=ctx.db.normalizeId("sharedExperiences",ticketId.slice(5));
    const group=id?await ctx.db.get(id):null;
    const member=group&&await ctx.db.query("experienceMembers").withIndex("by_pair",(q:any)=>q.eq("experienceId",group._id).eq("owner",owner)).first();
    const event=group&&await ctx.db.get(group.eventId);
    if(!member||!event?.beta||event.status==="cancelled")return {state:"unavailable" as const};
    if(!event.endAt)return {state:"unscheduled" as const};
    if(!due(event,Date.now()))return {state:"upcoming" as const};
    const run=await ctx.db.query("wrappedRuns").withIndex("by_event_revision",(q:any)=>q.eq("eventId",event._id).eq("revision",revision(event))).first();
    if(run?.state==="failed")return {state:"failed" as const,event};
    if(!run||run.state==="building")return {state:"processing" as const,event};
    const story=await ctx.db.query("wrappedStories").withIndex("by_event_owner_revision",(q:any)=>q.eq("eventId",event._id).eq("owner",owner).eq("revision",revision(event))).first();
    return story?{state:story.state,story,event}:{state:"unavailable" as const};
  }
  const pass=await ctx.db.query("eventPasses").withIndex("by_owner_ticket",(q:any)=>q.eq("owner",owner).eq("ticketId",ticketId)).first();
  if(!pass)return {state:"unavailable" as const};
  const ticket=await ctx.db.query("walletTickets").withIndex("by_owner_ticket",(q:any)=>q.eq("owner",owner).eq("ticketId",ticketId)).first();
  const event=await ctx.db.get(pass.eventId);
  if(!ticket || ticket.deleted || ticket.details?.isSample || !event || !pass.confirmedAt || event.demo)return {state:"unavailable" as const};
  if(event.status==="cancelled")return {state:"cancelled" as const};
  if(!event.endAt)return {state:"unscheduled" as const};
  if(!due(event,Date.now()))return {state:"upcoming" as const};
  const rev=revision(event);
  const run=await ctx.db.query("wrappedRuns").withIndex("by_event_revision",(q:any)=>q.eq("eventId",event._id).eq("revision",rev)).first();
  if(run?.state==="failed")return {state:"failed" as const,event};
  if(!run || run.state==="building")return {state:"processing" as const,event};
  const story=await ctx.db.query("wrappedStories").withIndex("by_event_owner_revision",(q:any)=>q.eq("eventId",event._id).eq("owner",owner).eq("revision",rev)).first();
  return story?{state:story.state,story,event}:{state:"unavailable" as const};
}

export const forTicket=query({args:{ticketId:v.string()},handler:async(ctx,{ticketId})=>{
  const u=await ctx.auth.getUserIdentity();if(!u)return {state:"unavailable"};
  const found=await lookup(ctx,ticketId,u.tokenIdentifier);
  if(found.state!=="ready" || !("story" in found) || !found.story || !found.event)return {state:found.state};
  const {story,event}=found, data=story.data;
  // Recheck current permissions and existence before returning memory metadata.
  const memories=[];
  for(const m of data.memories||[]) {
    const id=ctx.db.normalizeId(m.source==="shared"?"experienceMedia":"eventPosts",m.key);
    if(!id)continue;
    const row=await ctx.db.get(id);
    if(!row || row.owner!==u.tokenIdentifier || row.storageId!==m.storageId)continue;
    if(m.source==="shared" && "experienceId" in row) {
      const group=await ctx.db.get(row.experienceId);
      if(!group || group.eventId!==event._id)continue;
      const membership=await ctx.db.query("experienceMembers").withIndex("by_pair",q=>q.eq("experienceId",row.experienceId).eq("owner",u.tokenIdentifier)).first();
      if(!membership)continue;
    } else if(!("eventId" in row) || row.eventId!==event._id)continue;
    memories.push({...m,caption:row.caption});
  }
  const scores=await ctx.db.query("wrappedScores").withIndex("by_event_revision",q=>q.eq("eventId",event._id).eq("revision",story.revision)).take(1001);
  const me=scores.find(s=>s.owner===u.tokenIdentifier);
  const comparison=scores.length<=1000 && me?compareScores(me,scores):{personal:null,memory:null,crew:null};
  const start=eventInstant(event.date,event.time,event.zone)??data.start;
  const earned=achievements(data.activities,memories.length,data.beta?Number.POSITIVE_INFINITY:data.confirmedAt,start,!!comparison.crew);
  const highlight=memories.find(m=>m.key===story.highlight) || memories[0] || null;
  return {state:"ready",revision:story.revision,generatedAt:story.generatedAt,name:event.name,date:event.date,coverUrl:event.coverUrl||"",
    venue:data.venue,beta:!!event.beta,attendance:event.beta?"unverified":data.attendance||"user_confirmed",activities:data.activities,memories,highlight:highlight?.key||null,selectedHighlight:!!story.highlight && highlight?.key===story.highlight,comparison,achievements:earned,
    personality:personality(data.activities.length,memories.length,!!comparison.crew,data.activities.map((a:any)=>a.category))};
}});

export const ensure=mutation({args:{ticketId:v.string()},handler:async(ctx,{ticketId})=>{
  const u=await ctx.auth.getUserIdentity();if(!u)return;
  const found=await lookup(ctx,ticketId,u.tokenIdentifier);
  if((found.state!=="processing" && found.state!=="failed") || !("event" in found) || !found.event)return;
  const event=found.event,rev=revision(event);
  const old=await ctx.db.query("wrappedRuns").withIndex("by_event_revision",q=>q.eq("eventId",event._id).eq("revision",rev)).first();
  if(old){
    if(old.state==="failed"){
      await ctx.db.patch(old._id,{state:"building",cursor:null,attempts:0,updatedAt:Date.now()});
      await ctx.scheduler.runAfter(0,task("batch"),{runId:old._id});
    }
    return;
  }
  const id=await ctx.db.insert("wrappedRuns",{eventId:event._id,revision:rev,state:"building",cursor:null,updatedAt:Date.now()});
  await ctx.scheduler.runAfter(0,task("batch"),{runId:id});
}});

export const setHighlight=mutation({args:{ticketId:v.string(),key:v.string()},handler:async(ctx,{ticketId,key})=>{
  const u=await ctx.auth.getUserIdentity();if(!u)throw new Error("Sign in first.");
  const found=await lookup(ctx,ticketId,u.tokenIdentifier);
  if(found.state!=="ready" || !("story" in found) || !found.story || !found.story.data.memories?.some((m:any)=>m.key===key))throw new Error("Memory unavailable.");
  const memory=found.story.data.memories.find((m:any)=>m.key===key);
  const id=ctx.db.normalizeId(memory.source==="shared"?"experienceMedia":"eventPosts",key);
  const row=id?await ctx.db.get(id):null;
  if(!row || row.owner!==u.tokenIdentifier || row.storageId!==memory.storageId)throw new Error("Memory unavailable.");
  if("experienceId" in row && !await ctx.db.query("experienceMembers").withIndex("by_pair",q=>q.eq("experienceId",row.experienceId).eq("owner",u.tokenIdentifier)).first())throw new Error("Memory unavailable.");
  await ctx.db.patch(found.story._id,{highlight:key});
}});

// Public links deliberately contain only the public event details and a personal count.
export const linkState=query({args:{ticketId:v.string()},handler:async(ctx,{ticketId})=>{
  const u=await ctx.auth.getUserIdentity();if(!u)return null;
  const found=await lookup(ctx,ticketId,u.tokenIdentifier);
  if(found.state!=="ready"||!("event" in found)||!found.event||found.event.beta)return null;
  const link=await ctx.db.query("wrappedLinks").withIndex("by_owner_event",q=>q.eq("owner",u.tokenIdentifier).eq("eventId",found.event!._id)).first();
  return link?.enabled&&link.revision===revision(found.event)?link.token:null;
}});
export const setLink=mutation({args:{ticketId:v.string(),enabled:v.boolean(),token:v.optional(v.string())},handler:async(ctx,a)=>{
  const u=await ctx.auth.getUserIdentity();if(!u)throw new Error("Sign in first.");
  const found=await lookup(ctx,a.ticketId,u.tokenIdentifier);
  if(found.state!=="ready"||!("event" in found)||!found.event||found.event.beta)throw new Error("Public sharing is unavailable.");
  const event=found.event;
  const old=await ctx.db.query("wrappedLinks").withIndex("by_owner_event",q=>q.eq("owner",u.tokenIdentifier).eq("eventId",event._id)).first();
  if(!a.enabled){if(old)await ctx.db.patch(old._id,{enabled:false});return null;}
  if(!a.token||!(/^[a-f0-9]{64}$/.test(a.token)))throw new Error("Invalid share link.");
  const used=await ctx.db.query("wrappedLinks").withIndex("by_token",q=>q.eq("token",a.token!)).first();
  if(used&&used._id!==old?._id)throw new Error("Please retry.");
  const values={owner:u.tokenIdentifier,eventId:event._id,revision:revision(event),token:a.token,enabled:true};
  if(old)await ctx.db.patch(old._id,values);else await ctx.db.insert("wrappedLinks",values);
  return a.token;
}});
export const publicStory=query({args:{token:v.string()},handler:async(ctx,{token})=>{
  if(!/^[a-f0-9]{64}$/.test(token))return null;
  const link=await ctx.db.query("wrappedLinks").withIndex("by_token",q=>q.eq("token",token)).first();
  if(!link?.enabled)return null;
  const event=await ctx.db.get(link.eventId);
  if(!event||event.beta||!due(event,Date.now())||revision(event)!==link.revision)return null;
  const story=await ctx.db.query("wrappedStories").withIndex("by_event_owner_revision",q=>q.eq("eventId",event._id).eq("owner",link.owner).eq("revision",link.revision)).first();
  if(story?.state!=="ready")return null;
  const current=await lookup(ctx,story.ticketId,link.owner);
  if(current.state!=="ready")return null;
  return {name:event.name,date:event.date,activities:story.data.activities?.length||0};
}});
