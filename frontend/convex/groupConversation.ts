import { mutation, query } from './_generated/server';
import { v } from 'convex/values';
import { makeFunctionReference } from 'convex/server';

const group={circleId:v.id('circles')};
async function current(ctx:any,circleId:any){
  const user=await ctx.auth.getUserIdentity();
  if(!user)throw new Error('Sign in first.');
  const member=await ctx.db.query('circleMembers').withIndex('by_pair',(q:any)=>q.eq('circleId',circleId).eq('owner',user.tokenIdentifier)).first();
  if(!member)throw new Error('You are no longer a group member.');
  return {user,member};
}
export const olderMessages=query({args:{...group,before:v.number()},handler:async(ctx,{circleId,before})=>{
  await current(ctx,circleId);
  const rows=await ctx.db.query('circleMessages').withIndex('by_circle',q=>q.eq('circleId',circleId).lt('_creationTime',before)).order('desc').take(50);
  return await Promise.all(rows.reverse().map(async m=>{
    const profile=await ctx.db.query('eventProfiles').withIndex('by_owner',q=>q.eq('owner',m.owner)).first();
    const account=profile?null:await ctx.db.query('members').withIndex('by_subject',q=>q.eq('subject',m.owner)).first();
    return {...m,authorName:profile?.name||account?.name||'Tocket member',mediaUrl:m.storageId?await ctx.storage.getUrl(m.storageId):null};
  }));
}});
export const details=query({args:group,handler:async(ctx,{circleId})=>{
  await current(ctx,circleId);
  const members=await ctx.db.query('circleMembers').withIndex('by_circle',q=>q.eq('circleId',circleId)).take(100);
  const avatars:Record<string,string|null>={};
  const readerTimes:{owner:string;at:number}[]=[];
  for(const m of members){const a=await ctx.db.query('avatars').withIndex('by_owner',q=>q.eq('owner',m.owner)).first();avatars[m.owner]=a?await ctx.storage.getUrl(a.storageId):null;
    const prefs=await ctx.db.query('chatPreferences').withIndex('by_owner',q=>q.eq('owner',m.owner)).first();
    if(m.lastReadAt&&prefs?.readReceipts!==false)readerTimes.push({owner:m.owner,at:m.lastReadAt});
  }
  const points=await ctx.db.query('circleMeetingPoints').withIndex('by_circle',q=>q.eq('circleId',circleId)).take(100);
  const images:Record<string,string|null>={};
  for(const p of points)if(p.imageStorageId)images[p._id]=await ctx.storage.getUrl(p.imageStorageId);
  return {avatars,images,readerTimes};
}});
export const updateInfo=mutation({args:{...group,name:v.string(),description:v.string(),avatarStorageId:v.optional(v.id('_storage'))},handler:async(ctx,a)=>{
  const {member}=await current(ctx,a.circleId);if(member.role==='member')throw new Error('Group admin access required.');
  const name=a.name.trim();if(name.length<2||name.length>60||a.description.length>500)throw new Error('Use a name of 2–60 characters and a description under 500 characters.');
  if(a.avatarStorageId){const f=await ctx.db.system.get('_storage',a.avatarStorageId);if(!f||f.size>5*1024*1024||!['image/jpeg','image/png','image/webp'].includes(f.contentType||''))throw new Error('Choose a group image under 5 MB.');}
  await ctx.db.patch(a.circleId,{name,description:a.description.trim(),...(a.avatarStorageId?{avatarStorageId:a.avatarStorageId}:{})});
}});
export const setRole=mutation({args:{...group,owner:v.string(),role:v.union(v.literal('admin'),v.literal('member'))},handler:async(ctx,a)=>{
  const {member}=await current(ctx,a.circleId);if(member.role!=='owner')throw new Error('Only the owner can change roles.');
  const target=await ctx.db.query('circleMembers').withIndex('by_pair',q=>q.eq('circleId',a.circleId).eq('owner',a.owner)).first();
  if(!target||target.role==='owner')throw new Error('Choose a group member.');await ctx.db.patch(target._id,{role:a.role});
}});
export const send=mutation({args:{...group,text:v.string(),replyTo:v.optional(v.id('circleMessages')),forwarded:v.optional(v.boolean()),storageId:v.optional(v.id('_storage')),fileName:v.optional(v.string()),mediaType:v.optional(v.union(v.literal('image'),v.literal('video'),v.literal('file')))},handler:async(ctx,a)=>{
  const {user}=await current(ctx,a.circleId);const text=a.text.trim().slice(0,1000);
  if(!text&&!a.storageId)throw new Error('Write a message or attach media.');
  if(a.replyTo){const parent=await ctx.db.get(a.replyTo);if(!parent||parent.circleId!==a.circleId)throw new Error('Message unavailable.');}
  if(a.storageId){const f=await ctx.db.system.get('_storage',a.storageId);if(!f||f.size>20*1024*1024||!a.mediaType||(a.mediaType!=='file'&&!f.contentType?.startsWith(a.mediaType+'/')))throw new Error('Choose an attachment under 20 MB.');}
  const id=await ctx.db.insert('circleMessages',{...a,text,owner:user.tokenIdentifier,kind:'text',createdAt:Date.now()});
  const c=await ctx.db.get(a.circleId);const members=await ctx.db.query('circleMembers').withIndex('by_circle',q=>q.eq('circleId',a.circleId)).take(100);
  for(const m of members)if(m.owner!==user.tokenIdentifier)await ctx.scheduler.runAfter(0,makeFunctionReference('push:sendChat') as any,{owner:m.owner,group:true,title:c?.name||'Tocket group',body:text.slice(0,140)||'Shared media'});
  return id;
}});
export const react=mutation({args:{...group,messageId:v.id('circleMessages'),emoji:v.string()},handler:async(ctx,a)=>{
  const {user}=await current(ctx,a.circleId);const msg=await ctx.db.get(a.messageId);if(!msg||msg.circleId!==a.circleId)throw new Error('Message unavailable.');
  if(!['👍','❤️','😂','🎉','🙏'].includes(a.emoji))throw new Error('Choose a reaction.');
  const old=msg.reactions||[];const previous=old.find(r=>r.owner===user.tokenIdentifier);const rest=old.filter(r=>r.owner!==user.tokenIdentifier);
  await ctx.db.patch(msg._id,{reactions:previous?.emoji===a.emoji?rest:[...rest,{owner:user.tokenIdentifier,emoji:a.emoji}]});
}});
export const addPoint=mutation({args:{...group,name:v.string(),description:v.string(),lat:v.number(),lon:v.number(),imageStorageId:v.optional(v.id('_storage')),meetAt:v.optional(v.number())},handler:async(ctx,a)=>{
  const {user}=await current(ctx,a.circleId);if(!a.name.trim()||a.name.length>80||!Number.isFinite(a.lat)||!Number.isFinite(a.lon)||Math.abs(a.lat)>90||Math.abs(a.lon)>180)throw new Error('Enter a name and valid coordinates.');
  if(a.imageStorageId){const f=await ctx.db.system.get('_storage',a.imageStorageId);if(!f||f.size>5*1024*1024||!['image/jpeg','image/png','image/webp'].includes(f.contentType||''))throw new Error('Choose an image under 5 MB.');}
  const id=await ctx.db.insert('circleMeetingPoints',{...a,name:a.name.trim(),description:a.description.slice(0,500),createdBy:user.tokenIdentifier});
  await ctx.db.insert('circleMessages',{circleId:a.circleId,owner:user.tokenIdentifier,kind:'meeting',meetingPointId:id,
    text:`${a.meetAt?'Meetup':'Meeting point'}: ${a.name.trim()}${a.description.trim()?' — '+a.description.trim().slice(0,500):''}`,
    ...(a.imageStorageId?{storageId:a.imageStorageId,mediaType:'image' as const}:{}),createdAt:Date.now()});
  return id;
}});
export const updatePoint=mutation({args:{id:v.id('circleMeetingPoints'),name:v.string(),description:v.string(),lat:v.number(),lon:v.number(),imageStorageId:v.optional(v.id('_storage')),meetAt:v.optional(v.number())},handler:async(ctx,a)=>{
  const p=await ctx.db.get(a.id);if(!p)throw new Error('Meeting point unavailable.');const {user,member}=await current(ctx,p.circleId);
  if(p.createdBy!==user.tokenIdentifier&&member.role==='member')throw new Error('Only the creator or an admin can edit this point.');
  if(!a.name.trim()||a.name.length>80||!Number.isFinite(a.lat)||!Number.isFinite(a.lon)||Math.abs(a.lat)>90||Math.abs(a.lon)>180)throw new Error('Enter a name and valid coordinates.');
  if(a.imageStorageId){const f=await ctx.db.system.get('_storage',a.imageStorageId);if(!f||f.size>5*1024*1024||!['image/jpeg','image/png','image/webp'].includes(f.contentType||''))throw new Error('Choose an image under 5 MB.');}
  const {id,...values}=a;await ctx.db.patch(id,{...values,name:a.name.trim(),description:a.description.slice(0,500)});
}});
