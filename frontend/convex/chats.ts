import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

async function identity(ctx: any) {
  const user = await ctx.auth.getUserIdentity();
  if (!user) throw new Error("Sign in to use Chat.");
  return user;
}

async function connected(ctx: any, a: string, b: string) {
  const ab = await ctx.db.query("eventConnections").withIndex("by_pair", (q: any) => q.eq("owner", a).eq("target", b)).first();
  if (ab?.accepted) return true;
  const ba = await ctx.db.query("eventConnections").withIndex("by_pair", (q: any) => q.eq("owner", b).eq("target", a)).first();
  return !!ba?.accepted;
}

async function profile(ctx: any, owner: string) {
  return await ctx.db.query("eventProfiles").withIndex("by_owner", (q: any) => q.eq("owner", owner)).first();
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
    return await Promise.all(matches.map(async (row: any) => ({ owner: row.owner, name: row.name, connected: await connected(ctx, user.tokenIdentifier, row.owner) })));
  },
});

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
        otherOwner: other,
        otherName: otherProfile?.name || "Tocket member",
        preview: last?.mediaType ? `Shared a ${last.mediaType}` : last?.text || "Start a conversation",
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
    result.push({ ...row, senderName: sender?.name || "Tocket member" });
  }
  return result;
} });

export const start = mutation({
  args: { target: v.string() },
  handler: async (ctx, { target }) => {
    const user = await identity(ctx);
    if (target === user.tokenIdentifier) throw new Error("You cannot message yourself.");
    if (!await connected(ctx, user.tokenIdentifier, target)) throw new Error("Connect with this person before starting a chat.");
    if (!(await profile(ctx, target))?.visible) throw new Error("This profile is unavailable.");
    return await createConversation(ctx, "direct", [user.tokenIdentifier, target]);
  },
});

export const request = mutation({
  args: { target: v.string(), text: v.string() },
  handler: async (ctx, args) => {
    const user = await identity(ctx);
    const text = args.text.trim().slice(0, 2000);
    if (args.target === user.tokenIdentifier || !text) throw new Error("Choose a person and enter a message.");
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
    return await Promise.all(chronological.map(async (row: any) => ({ ...row, mine: row.sender === user.tokenIdentifier, mediaUrl: row.storageId ? await ctx.storage.getUrl(row.storageId) : null })));
  },
});

export const send = mutation({
  args: { conversationId: v.id("chatConversations"), text: v.string(), storageId: v.optional(v.id("_storage")), mediaType: v.optional(v.union(v.literal("image"), v.literal("video"))) },
  handler: async (ctx, args) => {
    const user = await identity(ctx);
    const conversation = await requireConversationMember(ctx, args.conversationId, user.tokenIdentifier);
    const text = args.text.trim().slice(0, 2000);
    if (!text && !args.storageId) throw new Error("Enter a message or attach a photo or video.");
    if (args.storageId && !args.mediaType) throw new Error("Choose an image or video type.");
    if (args.storageId) {
      const metadata = await ctx.db.system.get("_storage", args.storageId);
      if (!metadata || metadata.size > 20 * 1024 * 1024) throw new Error("Choose a media file smaller than 20 MB.");
      const type = metadata.contentType || "";
      if ((args.mediaType === "image" && !type.startsWith("image/")) || (args.mediaType === "video" && !type.startsWith("video/"))) throw new Error("The uploaded file type does not match the message.");
    }
    const now = Date.now();
    await ctx.db.insert("chatMessages", { conversationId: args.conversationId, sender: user.tokenIdentifier, text, storageId: args.storageId, mediaType: args.mediaType, createdAt: now, readBy: [user.tokenIdentifier] });
    await ctx.db.patch(conversation._id, { updatedAt: now, lastMessage: args.mediaType ? `Shared a ${args.mediaType}` : text });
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
