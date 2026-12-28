import { internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { makeFunctionReference } from "convex/server";
import { v } from "convex/values";
import { canViewStatus, statusExpiresAt } from "./chatPolicy.mjs";

async function identity(ctx: any) {
  const user = await ctx.auth.getUserIdentity();
  if (!user) throw new Error("Sign in to use Chat.");
  return user;
}

async function connected(ctx: any, a: string, b: string) {
  const ab = await ctx.db.query("eventConnections").withIndex("by_pair", (q: any) => q.eq("owner", a).eq("target", b)).first();
  if (ab?.accepted) return true;
  const ba = await ctx.db.query("eventConnections").withIndex("by_pair", (q: any) => q.eq("owner", b).eq("target", a)).first();
  if (ba?.accepted) return true;
  const sentInvites = await ctx.db.query("experienceInvites").withIndex("by_from", (q: any) => q.eq("from", a)).take(200);
  if (sentInvites.some((invite: any) => invite.status === "accepted" && invite.acceptedBy === b)) return true;
  const acceptedInvites = await ctx.db.query("experienceInvites").withIndex("by_accepted", (q: any) => q.eq("acceptedBy", a)).take(200);
  return acceptedInvites.some((invite: any) => invite.status === "accepted" && invite.from === b);
}

async function profile(ctx: any, owner: string) {
  return await ctx.db.query("eventProfiles").withIndex("by_owner", (q: any) => q.eq("owner", owner)).first();
}

async function blocked(ctx: any, a: string, b: string) {
  return !!(await ctx.db.query("chatBlocks").withIndex("by_pair", (q: any) => q.eq("owner", a).eq("target", b)).first()) ||
    !!(await ctx.db.query("chatBlocks").withIndex("by_pair", (q: any) => q.eq("owner", b).eq("target", a)).first());
}

async function preferences(ctx: any, owner: string) {
  return await ctx.db.query("chatPreferences").withIndex("by_owner", (q: any) => q.eq("owner", owner)).first();
}

async function avatarUrl(ctx: any, owner: string) {
  const avatar = await ctx.db.query("avatars").withIndex("by_owner", (q: any) => q.eq("owner", owner)).first();
  return avatar ? await ctx.storage.getUrl(avatar.storageId) : null;
}

async function createConversation(ctx: any, kind: "direct" | "event", participants: string[], eventId?: any) {
  const sorted = [...participants].sort();
  const key = kind === "event" ? `event:${String(eventId)}:${sorted.join("|")}` : `direct:${sorted.join("|")}`;
  const existing = await ctx.db.query("chatConversations").withIndex("by_key", (q: any) => q.eq("key", key)).first();
  if (existing) return existing._id;
  const now = Date.now();
  const id = await ctx.db.insert("chatConversations", { key, kind, participants: sorted, eventId, createdAt: now, updatedAt: now });
  for (const owner of sorted) await ctx.db.insert("chatMemberships", { conversationId: id, owner, joinedAt: now });
  return id;
}

async function requireConversationMember(ctx: any, conversationId: any, owner: string) {
  const member = await ctx.db.query("chatMemberships").withIndex("by_pair", (q: any) => q.eq("conversationId", conversationId).eq("owner", owner)).first();
  if (!member) throw new Error("You do not have access to this conversation.");
  const conversation = await ctx.db.get(conversationId);
  if (!conversation) throw new Error("Conversation not found.");
  return conversation;
}

export const searchPeople = query({
  args: { search: v.string() },
  handler: async (ctx, { search }) => {
    const user = await identity(ctx);
    const term = search.trim().toLocaleLowerCase();
    if (!term) return [];
    const rows = await ctx.db.query("eventProfiles").take(500);
    const matches = rows.filter((row: any) => row.owner !== user.tokenIdentifier && row.visible && row.name.toLocaleLowerCase().includes(term)).slice(0, 20);
    return await Promise.all(matches.map(async (row: any) => {
      const outgoing = await ctx.db.query("eventConnections").withIndex("by_pair", (q: any) => q.eq("owner", user.tokenIdentifier).eq("target", row.owner)).first();
      const incoming = await ctx.db.query("eventConnections").withIndex("by_pair", (q: any) => q.eq("owner", row.owner).eq("target", user.tokenIdentifier)).first();
      return { owner: row.owner, name: row.name, interests: row.interests, avatarUrl: await avatarUrl(ctx, row.owner), connected: await connected(ctx, user.tokenIdentifier, row.owner), blocked: await blocked(ctx, user.tokenIdentifier, row.owner), outgoingPending: !!outgoing && !outgoing.accepted, incomingRequestId: incoming && !incoming.accepted ? incoming._id : undefined };
    }));
  },
});

export const searchMessages = query({
  args: { search: v.string() },
  handler: async (ctx, { search }) => {
    const user = await identity(ctx);
    const term = search.trim().toLocaleLowerCase();
    if (term.length < 2) return [];
    const memberships = await ctx.db.query("chatMemberships").withIndex("by_owner", (q: any) => q.eq("owner", user.tokenIdentifier)).take(80);
    const result = [];
    for (const membership of memberships) {
      const conversation = await ctx.db.get(membership.conversationId);
      if (!conversation) continue;
      const rows = await ctx.db.query("chatMessages").withIndex("by_conversation", (q: any) => q.eq("conversationId", conversation._id)).order("desc").take(80);
      const other = conversation.participants.find((owner: string) => owner !== user.tokenIdentifier);
      const otherProfile = other ? await profile(ctx, other) : null;
      const event = conversation.eventId ? await ctx.db.get(conversation.eventId) : null;
      const title = event?.name || otherProfile?.name || "Conversation";
      for (const row of rows) if (row.text.toLocaleLowerCase().includes(term)) result.push({ conversationId: conversation._id, title, text: row.text, createdAt: row.createdAt, kind: conversation.kind });
    }
    const circleMemberships = await ctx.db.query("circleMembers").withIndex("by_owner", (q: any) => q.eq("owner", user.tokenIdentifier)).take(80);
    for (const membership of circleMemberships) {
      const circle = await ctx.db.get(membership.circleId);
      if (!circle) continue;
      if (circle.name.toLocaleLowerCase().includes(term)) result.push({ conversationId: circle._id, title: circle.name, text: circle.name, createdAt: circle.createdAt, kind: "circle" });
      const rows = await ctx.db.query("circleMessages").withIndex("by_circle", (q: any) => q.eq("circleId", circle._id)).order("desc").take(80);
      for (const row of rows) if (row.text.toLocaleLowerCase().includes(term)) result.push({ conversationId: circle._id, title: circle.name, text: row.text, createdAt: row.createdAt, kind: "circle" });
    }
    return result.sort((a: any, b: any) => b.createdAt - a.createdAt).slice(0, 20);
  },
});

export const myPreferences = query({ args: {}, handler: async (ctx) => {
  const user = await identity(ctx);
  const row = await preferences(ctx, user.tokenIdentifier);
  return { whoCanMessage: row?.whoCanMessage || "everyone", readReceipts: row?.readReceipts ?? true, messageNotifications: row?.messageNotifications ?? true, groupNotifications: row?.groupNotifications ?? true };
} });

export const savePreferences = mutation({
  args: { whoCanMessage: v.union(v.literal("connections"), v.literal("everyone"), v.literal("nobody")), readReceipts: v.boolean(), messageNotifications: v.boolean(), groupNotifications: v.boolean() },
  handler: async (ctx, args) => {
    const user = await identity(ctx);
    const old = await preferences(ctx, user.tokenIdentifier);
    if (old) await ctx.db.patch(old._id, args);
    else await ctx.db.insert("chatPreferences", { owner: user.tokenIdentifier, ...args });
  },
});

export const pushDelivery = internalQuery({ args: { owner: v.string(), group: v.boolean() }, handler: async (ctx, { owner, group }) => {
  const pref = await preferences(ctx, owner);
  if (group ? pref?.groupNotifications === false : pref?.messageNotifications === false) return [];
  return await ctx.db.query("pushSubscriptions").withIndex("by_owner", (q: any) => q.eq("owner", owner)).collect();
} });

export const blockedPeople = query({ args: {}, handler: async (ctx) => {
  const user = await identity(ctx);
  const rows = await ctx.db.query("chatBlocks").withIndex("by_owner", (q: any) => q.eq("owner", user.tokenIdentifier)).take(200);
  const result = [];
  for (const row of rows) { const person = await profile(ctx, row.target); result.push({ owner: row.target, name: person?.name || "Tocket member" }); }
  return result;
} });

export const blockPerson = mutation({ args: { target: v.string(), blocked: v.boolean() }, handler: async (ctx, { target, blocked: shouldBlock }) => {
  const user = await identity(ctx);
  if (target === user.tokenIdentifier) throw new Error("You cannot block yourself.");
  const row = await ctx.db.query("chatBlocks").withIndex("by_pair", (q: any) => q.eq("owner", user.tokenIdentifier).eq("target", target)).first();
  if (shouldBlock && !row) await ctx.db.insert("chatBlocks", { owner: user.tokenIdentifier, target, createdAt: Date.now() });
  if (!shouldBlock && row) await ctx.db.delete(row._id);
} });

export const statuses = query({ args: {}, handler: async (ctx) => {
  const user = await identity(ctx);
  const now = Date.now();
  const links = await ctx.db.query("eventConnections").withIndex("by_pair", (q: any) => q.eq("owner", user.tokenIdentifier)).take(200);
  const incoming = await ctx.db.query("eventConnections").withIndex("by_target", (q: any) => q.eq("target", user.tokenIdentifier)).take(200);
  const friends = new Set([...links.filter((x: any) => x.accepted).map((x: any) => x.target), ...incoming.filter((x: any) => x.accepted).map((x: any) => x.owner)]);
  const owners = [user.tokenIdentifier, ...friends];
  const result = [];
  for (const owner of owners) {
    if (await blocked(ctx, user.tokenIdentifier, owner)) continue;
    const rows = await ctx.db.query("chatStatuses").withIndex("by_owner", (q: any) => q.eq("owner", owner)).order("desc").take(50);
    for (const row of rows) {
      if (row.expiresAt <= now) continue;
      const allowed = canViewStatus(row, user.tokenIdentifier, { connected: friends.has(owner), blocked: false });
      if (!allowed) continue;
      const person = await profile(ctx, owner);
      const views = await ctx.db.query("chatStatusViews").withIndex("by_status", (q: any) => q.eq("statusId", row._id)).take(200);
      result.push({ ...row, mine: owner === user.tokenIdentifier, ownerName: person?.name || "Tocket member", avatarUrl: await avatarUrl(ctx, owner), mediaUrl: row.storageId ? await ctx.storage.getUrl(row.storageId) : null, viewed: views.some((v: any) => v.owner === user.tokenIdentifier), viewCount: owner === user.tokenIdentifier ? views.filter((v: any) => v.owner !== user.tokenIdentifier).length : undefined });
    }
  }
  return result.sort((a: any, b: any) => a.createdAt - b.createdAt);
} });

export const createStatus = mutation({
  args: { text: v.string(), storageId: v.optional(v.id("_storage")), mediaType: v.optional(v.union(v.literal("image"), v.literal("video"))), background: v.string(), textColor:v.optional(v.string()), alignment:v.optional(v.union(v.literal('left'),v.literal('center'),v.literal('right'))), audience: v.union(v.literal("connections"), v.literal("selected"), v.literal("exclude")), people: v.array(v.string()) },
  handler: async (ctx, args) => {
    const user = await identity(ctx);
    const text = args.text.trim().slice(0, 500);
    if (!text && !args.storageId) throw new Error("Add text or choose a photo or video.");
    if (args.people.length > 100) throw new Error("Choose up to 100 people.");
    if (args.audience !== "connections") for (const owner of args.people) if (!await connected(ctx, user.tokenIdentifier, owner)) throw new Error("Status audiences can only include your connections.");
    if (args.storageId) {
      if (!args.mediaType) throw new Error("Choose an image or video type.");
      const meta = await ctx.db.system.get("_storage", args.storageId);
      if (!meta || meta.size > 20 * 1024 * 1024 || ((args.mediaType === "image") !== (meta.contentType || "").startsWith("image/")) || ((args.mediaType === "video") !== (meta.contentType || "").startsWith("video/"))) throw new Error("Choose a valid photo or video smaller than 20 MB.");
    }
    const now = Date.now();
    return await ctx.db.insert("chatStatuses", { owner: user.tokenIdentifier, text, storageId: args.storageId, mediaType: args.mediaType, background: args.background, textColor:args.textColor, alignment:args.alignment, audience: args.audience, people: args.people, createdAt: now, expiresAt: statusExpiresAt(now) });
  },
});

export const markStatusViewed = mutation({ args: { statusId: v.id("chatStatuses") }, handler: async (ctx, { statusId }) => {
  const user = await identity(ctx);
  const status = await ctx.db.get(statusId);
  if (!status || status.expiresAt <= Date.now()) throw new Error("This status has expired.");
  if (status.owner === user.tokenIdentifier) return;
  const friends = await connected(ctx, user.tokenIdentifier, status.owner);
  const allowed = canViewStatus(status, user.tokenIdentifier, { connected: friends, blocked: await blocked(ctx, user.tokenIdentifier, status.owner) });
  if (!allowed) throw new Error("You cannot view this status.");
  const old = await ctx.db.query("chatStatusViews").withIndex("by_pair", (q: any) => q.eq("statusId", statusId).eq("owner", user.tokenIdentifier)).first();
  if (!old) await ctx.db.insert("chatStatusViews", { statusId, owner: user.tokenIdentifier, viewedAt: Date.now() });
} });

export const statusViewers = query({args:{statusId:v.id('chatStatuses')},handler:async(ctx,{statusId})=>{
  const user=await identity(ctx),status=await ctx.db.get(statusId);
  if(!status||status.owner!==user.tokenIdentifier)return [];
  const views=await ctx.db.query('chatStatusViews').withIndex('by_status',q=>q.eq('statusId',statusId)).take(500);
  return await Promise.all(views.map(async view=>({name:(await profile(ctx,view.owner))?.name||'Tocket member',avatarUrl:await avatarUrl(ctx,view.owner),reaction:view.reaction,viewedAt:view.viewedAt})));
}});
export const deleteStatus = mutation({args:{statusId:v.id('chatStatuses')},handler:async(ctx,{statusId})=>{
  const user=await identity(ctx),status=await ctx.db.get(statusId);
  if(!status||status.owner!==user.tokenIdentifier)throw new Error('Status unavailable.');
  const views=await ctx.db.query('chatStatusViews').withIndex('by_status',q=>q.eq('statusId',statusId)).take(500);
  for(const view of views)await ctx.db.delete(view._id);
  if(status.storageId)await ctx.storage.delete(status.storageId);
  await ctx.db.delete(statusId);
}});
export const reactToStatus = mutation({args:{statusId:v.id('chatStatuses'),reaction:v.string()},handler:async(ctx,{statusId,reaction})=>{
  const user=await identity(ctx),status=await ctx.db.get(statusId);
  if(!status||status.expiresAt<=Date.now())throw new Error('Status expired.');
  if(status.owner===user.tokenIdentifier||!await connected(ctx,user.tokenIdentifier,status.owner)||!canViewStatus(status,user.tokenIdentifier,{connected:true,blocked:await blocked(ctx,user.tokenIdentifier,status.owner)}))throw new Error('Status unavailable.');
  if(!['👍','❤️','😂','🎉','🙏'].includes(reaction))throw new Error('Choose a reaction.');
  const old=await ctx.db.query('chatStatusViews').withIndex('by_pair',q=>q.eq('statusId',statusId).eq('owner',user.tokenIdentifier)).first();
  if(old)await ctx.db.patch(old._id,{reaction});else await ctx.db.insert('chatStatusViews',{statusId,owner:user.tokenIdentifier,viewedAt:Date.now(),reaction});
}});

export const cleanupStatuses = internalMutation({ args: {}, handler: async (ctx) => {
  const expired = await ctx.db.query("chatStatuses").withIndex("by_expiry", (q: any) => q.lt("expiresAt", Date.now())).take(100);
  for (const status of expired) {
    const views = await ctx.db.query("chatStatusViews").withIndex("by_status", (q: any) => q.eq("statusId", status._id)).take(500);
    for (const view of views) await ctx.db.delete(view._id);
    if (status.storageId) await ctx.storage.delete(status.storageId);
    await ctx.db.delete(status._id);
  }
  return expired.length;
} });

export const list = query({
  args: { kind: v.optional(v.union(v.literal("direct"), v.literal("event"))) },
  handler: async (ctx, { kind }) => {
    const user = await identity(ctx);
    const memberships = await ctx.db.query("chatMemberships").withIndex("by_owner", (q: any) => q.eq("owner", user.tokenIdentifier)).take(300);
    const result = [];
    for (const membership of memberships) {
      const conversation = await ctx.db.get(membership.conversationId);
      if (!conversation || (kind && conversation.kind !== kind)) continue;
      const messages = await ctx.db.query("chatMessages").withIndex("by_conversation", (q: any) => q.eq("conversationId", conversation._id)).order("desc").take(100);
      const last = messages[0];
      const unread = messages.filter((message: any) => message.sender !== user.tokenIdentifier && !message.readBy.includes(user.tokenIdentifier)).length;
      const other = conversation.participants.find((owner: string) => owner !== user.tokenIdentifier);
      const otherProfile = other ? await profile(ctx, other) : null;
      const event = conversation.eventId ? await ctx.db.get(conversation.eventId) : null;
      result.push({
        _id: conversation._id,
        kind: conversation.kind,
        eventId: conversation.eventId,
        title: event?.name || otherProfile?.name || "Conversation",
        avatarUrl: other ? await avatarUrl(ctx, other) : null,
        otherOwner: other,
        otherName: otherProfile?.name || "Tocket member",
        preview: last?.mediaType ? `Shared a ${last.mediaType}` : last?.text || "Start a conversation",
        lastMine: last?.sender === user.tokenIdentifier,
        lastRead: !!last?.readBy?.some((owner: string) => owner !== user.tokenIdentifier),
        updatedAt: last?.createdAt || conversation.updatedAt,
        unread,
      });
    }
    return result.sort((a: any, b: any) => b.updatedAt - a.updatedAt);
  },
});

export const myEventEvents = query({ args: {}, handler: async (ctx) => {
  const user = await identity(ctx);
  const passes = await ctx.db.query("eventPasses").withIndex("by_owner_ticket", (q: any) => q.eq("owner", user.tokenIdentifier)).take(200);
  const result = [];
  const seen = new Set<string>();
  for (const pass of passes) {
    if (seen.has(String(pass.eventId))) continue;
    seen.add(String(pass.eventId));
    const event = await ctx.db.get(pass.eventId);
    if (event) result.push({ _id: event._id, name: event.name, date: event.date, venue: event.venue });
  }
  return result;
} });

export const requests = query({ args: {}, handler: async (ctx) => {
  const user = await identity(ctx);
  const rows = await ctx.db.query("chatRequests").withIndex("by_to", (q: any) => q.eq("to", user.tokenIdentifier)).order("desc").take(100);
  const pending = rows.filter((row: any) => row.status === "pending");
  const result = [];
  for (const row of pending) {
    const sender = await profile(ctx, row.from);
    result.push({ ...row, senderName: sender?.name || "Tocket member", avatarUrl: await avatarUrl(ctx, row.from) });
  }
  return result;
} });

export const start = mutation({
  args: { target: v.string() },
  handler: async (ctx, { target }) => {
    const user = await identity(ctx);
    if (target === user.tokenIdentifier) throw new Error("You cannot message yourself.");
    if (await blocked(ctx, user.tokenIdentifier, target)) throw new Error("Messaging is unavailable for this account.");
    const isConnected = await connected(ctx, user.tokenIdentifier, target);
    const targetPreferences = await preferences(ctx, target);
    if (targetPreferences?.whoCanMessage === "nobody" || (targetPreferences?.whoCanMessage === "connections" && !isConnected)) throw new Error("This person is not accepting messages from you.");
    if (!isConnected) throw new Error("Connect with this person before starting a chat.");
    return await createConversation(ctx, "direct", [user.tokenIdentifier, target]);
  },
});

export const request = mutation({
  args: { target: v.string(), text: v.string() },
  handler: async (ctx, args) => {
    const user = await identity(ctx);
    const text = args.text.trim().slice(0, 2000);
    if (args.target === user.tokenIdentifier || !text) throw new Error("Choose a person and enter a message.");
    if (await blocked(ctx, user.tokenIdentifier, args.target)) throw new Error("Messaging is unavailable for this account.");
    const targetPreferences = await preferences(ctx, args.target);
    if (targetPreferences?.whoCanMessage === "nobody") throw new Error("This person is not accepting message requests.");
    if (targetPreferences?.whoCanMessage === "connections" && !await connected(ctx, user.tokenIdentifier, args.target)) throw new Error("This person only accepts messages from connections.");
    if (!(await profile(ctx, args.target))?.visible) throw new Error("This profile is unavailable.");
    if (await connected(ctx, user.tokenIdentifier, args.target)) return { kind: "conversation" as const, id: await createConversation(ctx, "direct", [user.tokenIdentifier, args.target]) };
    const previous = await ctx.db.query("chatRequests").withIndex("by_pair", (q: any) => q.eq("from", user.tokenIdentifier).eq("to", args.target)).order("desc").take(10);
    if (previous.some((row: any) => row.status === "pending")) throw new Error("Your message request is already waiting for a reply.");
    return { kind: "request" as const, id: await ctx.db.insert("chatRequests", { from: user.tokenIdentifier, to: args.target, text, createdAt: Date.now(), status: "pending" }) };
  },
});

export const respondToRequest = mutation({
  args: { requestId: v.id("chatRequests"), accept: v.boolean() },
  handler: async (ctx, args) => {
    const user = await identity(ctx);
    const request = await ctx.db.get(args.requestId);
    if (!request || request.to !== user.tokenIdentifier || request.status !== "pending") throw new Error("This request is no longer available.");
    if (!args.accept) { await ctx.db.patch(request._id, { status: "declined" }); return null; }
    const conversationId = await createConversation(ctx, "direct", [request.from, request.to]);
    const now = Date.now();
    await ctx.db.insert("chatMessages", { conversationId, sender: request.from, text: request.text, createdAt: now, readBy: [request.from] });
    const conversation = await ctx.db.get(conversationId);
    if (conversation) await ctx.db.patch(conversationId, { updatedAt: now, lastMessage: request.text });
    await ctx.db.patch(request._id, { status: "accepted" });
    return conversationId;
  },
});

export const startEvent = mutation({
  args: { eventId: v.id("experienceEvents"), target: v.string() },
  handler: async (ctx, { eventId, target }) => {
    const user = await identity(ctx);
    if (user.tokenIdentifier === target || !await connected(ctx, user.tokenIdentifier, target)) throw new Error("Event chats are available with connected friends who hold a ticket.");
    if (await blocked(ctx, user.tokenIdentifier, target) || (await preferences(ctx, target))?.whoCanMessage === "nobody") throw new Error("Messaging is unavailable for this account.");
    for (const owner of [user.tokenIdentifier, target]) {
      const pass = await ctx.db.query("eventPasses").withIndex("by_event_owner", (q: any) => q.eq("eventId", eventId).eq("owner", owner)).first();
      if (!pass) throw new Error("Both people need a ticket for this event.");
    }
    return await createConversation(ctx, "event", [user.tokenIdentifier, target], eventId);
  },
});

export const uploadUrl = mutation({ args: {}, handler: async (ctx) => { await identity(ctx); return await ctx.storage.generateUploadUrl(); } });

export const messages = query({
  args: { conversationId: v.id("chatConversations") },
  handler: async (ctx, { conversationId }) => {
    const user = await identity(ctx);
    await requireConversationMember(ctx, conversationId, user.tokenIdentifier);
    const rows = await ctx.db.query("chatMessages").withIndex("by_conversation", (q: any) => q.eq("conversationId", conversationId)).order("desc").take(200);
    const chronological = rows.reverse();
    const recipients = (await ctx.db.query("chatMemberships").withIndex("by_pair", (q: any) => q.eq("conversationId", conversationId)).take(20)).map((m: any) => m.owner).filter((owner: string) => owner !== user.tokenIdentifier);
    const receiptsEnabled = (await Promise.all(recipients.map(async (owner: string) => (await preferences(ctx, owner))?.readReceipts ?? true))).every(Boolean);
    return await Promise.all(chronological.map(async (row: any) => ({ ...row, mine: row.sender === user.tokenIdentifier, read: row.sender === user.tokenIdentifier && receiptsEnabled && recipients.every((owner: string) => row.readBy.includes(owner)), mediaUrl: row.storageId ? await ctx.storage.getUrl(row.storageId) : null })));
  },
});

export const send = mutation({
  args: { conversationId: v.id("chatConversations"), text: v.string(), storageId: v.optional(v.id("_storage")), mediaType: v.optional(v.union(v.literal("image"), v.literal("video"))), statusId:v.optional(v.id('chatStatuses')) },
  handler: async (ctx, args) => {
    const user = await identity(ctx);
    const conversation = await requireConversationMember(ctx, args.conversationId, user.tokenIdentifier);
    for (const owner of conversation.participants) if (owner !== user.tokenIdentifier && await blocked(ctx, user.tokenIdentifier, owner)) throw new Error("Messaging is unavailable for this conversation.");
    const text = args.text.trim().slice(0, 2000);
    if (!text && !args.storageId) throw new Error("Enter a message or attach a photo or video.");
    if (args.storageId && !args.mediaType) throw new Error("Choose an image or video type.");
    if (args.storageId) {
      const metadata = await ctx.db.system.get("_storage", args.storageId);
      if (!metadata || metadata.size > 20 * 1024 * 1024) throw new Error("Choose a media file smaller than 20 MB.");
      const type = metadata.contentType || "";
      if ((args.mediaType === "image" && !type.startsWith("image/")) || (args.mediaType === "video" && !type.startsWith("video/"))) throw new Error("The uploaded file type does not match the message.");
    }
    for (const owner of conversation.participants) if (owner !== user.tokenIdentifier) {
      const targetPreferences = await preferences(ctx, owner);
      const isConnected = await connected(ctx, user.tokenIdentifier, owner);
      if (targetPreferences?.whoCanMessage === "nobody" || (targetPreferences?.whoCanMessage === "connections" && !isConnected)) throw new Error("This person is not accepting messages from you.");
    }
    const now = Date.now();
    let statusReference:{id:string;preview:string}|undefined;
    if(args.statusId){
      const status=await ctx.db.get(args.statusId);
      if(!status||status.expiresAt<=now||!conversation.participants.includes(status.owner))throw new Error('Status unavailable.');
      statusReference={id:status._id,preview:status.text||`Shared ${status.mediaType||'text'} status`};
    }
    await ctx.db.insert("chatMessages", { conversationId: args.conversationId, sender: user.tokenIdentifier, text, storageId: args.storageId, mediaType: args.mediaType, statusReference, createdAt: now, readBy: [user.tokenIdentifier] });
    await ctx.db.patch(conversation._id, { updatedAt: now, lastMessage: args.mediaType ? `Shared a ${args.mediaType}` : text });
    const sender = await profile(ctx, user.tokenIdentifier);
    for (const owner of conversation.participants) if (owner !== user.tokenIdentifier) await ctx.scheduler.runAfter(0, makeFunctionReference("push:sendChat") as any, { owner, group: false, title: sender?.name || "New Tocket message", body: args.mediaType ? `Shared a ${args.mediaType}` : text.slice(0, 160) });
  },
});

export const markRead = mutation({
  args: { conversationId: v.id("chatConversations") },
  handler: async (ctx, { conversationId }) => {
    const user = await identity(ctx);
    await requireConversationMember(ctx, conversationId, user.tokenIdentifier);
    const rows = await ctx.db.query("chatMessages").withIndex("by_conversation", (q: any) => q.eq("conversationId", conversationId)).order("desc").take(200);
    for (const row of rows) if (!row.readBy.includes(user.tokenIdentifier)) await ctx.db.patch(row._id, { readBy: [...row.readBy, user.tokenIdentifier] });
  },
});
