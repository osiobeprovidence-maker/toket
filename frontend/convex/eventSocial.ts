import { mutation as mutationGeneric, query as queryGeneric } from "./_generated/server";
import { v } from "convex/values";

async function directConversation(ctx: any, a: string, b: string) {
  const participants = [a, b].sort();
  const key = `direct:${participants.join("|")}`;
  let conversation = await ctx.db.query("chatConversations").withIndex("by_key", (q: any) => q.eq("key", key)).first();
  if (!conversation) {
    const now = Date.now();
    const id = await ctx.db.insert("chatConversations", { key, kind: "direct", participants, createdAt: now, updatedAt: now });
    conversation = await ctx.db.get(id);
  }
  if (!conversation) throw new Error("Could not create this conversation.");
  for (const owner of participants) {
    const membership = await ctx.db.query("chatMemberships").withIndex("by_pair", (q: any) => q.eq("conversationId", conversation._id).eq("owner", owner)).first();
    if (!membership) await ctx.db.insert("chatMemberships", { conversationId: conversation._id, owner, joinedAt: Date.now() });
  }
  return conversation._id;
}

async function blocked(ctx: any, a: string, b: string) {
  return !!(await ctx.db.query("chatBlocks").withIndex("by_pair", (q: any) => q.eq("owner", a).eq("target", b)).first()) ||
    !!(await ctx.db.query("chatBlocks").withIndex("by_pair", (q: any) => q.eq("owner", b).eq("target", a)).first());
}

export const requestConnection = mutationGeneric({ args: { target: v.string() }, handler: async (ctx, { target }) => {
  const user = await ctx.auth.getUserIdentity();
  if (!user || target === user.tokenIdentifier) throw new Error("Sign in first.");
  if (await blocked(ctx, user.tokenIdentifier, target)) throw new Error("You cannot connect with this account.");
  const profile = await ctx.db.query("eventProfiles").withIndex("by_owner", (q: any) => q.eq("owner", target)).first();
  if (!profile?.visible) throw new Error("Profile unavailable.");

  const inviteSent = await ctx.db.query("experienceInvites").withIndex("by_from", (q: any) => q.eq("from", user.tokenIdentifier)).take(200);
  const inviteReceived = await ctx.db.query("experienceInvites").withIndex("by_accepted", (q: any) => q.eq("acceptedBy", user.tokenIdentifier)).take(200);
  if (inviteSent.some((invite: any) => invite.status === "accepted" && invite.acceptedBy === target) || inviteReceived.some((invite: any) => invite.status === "accepted" && invite.from === target)) throw new Error("You are already connected.");

  const outgoing = await ctx.db.query("eventConnections").withIndex("by_pair", (q: any) => q.eq("owner", user.tokenIdentifier).eq("target", target)).first();
  if (outgoing?.accepted) throw new Error("You are already connected.");
  if (outgoing) return outgoing._id;

  const incoming = await ctx.db.query("eventConnections").withIndex("by_pair", (q: any) => q.eq("owner", target).eq("target", user.tokenIdentifier)).first();
  if (incoming?.accepted) throw new Error("You are already connected.");
  if (incoming) throw new Error("This person has already sent you a friend request. Accept it from your Inbox.");
  return await ctx.db.insert("eventConnections", { owner: user.tokenIdentifier, target, accepted: false });
} });

export const accept = mutationGeneric({ args: { id: v.id("eventConnections") }, handler: async (ctx, { id }) => {
  const user = await ctx.auth.getUserIdentity();
  const row = await ctx.db.get(id);
  if (!user || !row || row.target !== user.tokenIdentifier) throw new Error("Request unavailable.");
  if (await blocked(ctx, user.tokenIdentifier, row.owner)) throw new Error("You cannot connect with this account.");
  if (!row.accepted) await ctx.db.patch(id, { accepted: true });
  const reverse = await ctx.db.query("eventConnections").withIndex("by_pair", (q: any) => q.eq("owner", user.tokenIdentifier).eq("target", row.owner)).first();
  if (reverse && !reverse.accepted) await ctx.db.patch(reverse._id, { accepted: true });
  return await directConversation(ctx, user.tokenIdentifier, row.owner);
} });

export const decline = mutationGeneric({ args: { id: v.id("eventConnections") }, handler: async (ctx, { id }) => {
  const user = await ctx.auth.getUserIdentity();
  const row = await ctx.db.get(id);
  if (!user || !row || row.target !== user.tokenIdentifier || row.accepted) throw new Error("Request unavailable.");
  await ctx.db.delete(id);
} });

export const requests = queryGeneric({ args: {}, handler: async ctx => {
  const user = await ctx.auth.getUserIdentity();
  if (!user) return [];
  return await ctx.db.query("eventConnections").withIndex("by_target", (q: any) => q.eq("target", user.tokenIdentifier)).take(100);
} });

export const publicGuide = queryGeneric({ args: { eventId: v.id("experienceEvents") }, handler: async (ctx, { eventId }) => {
  const event = await ctx.db.get(eventId);
  if (!event) return null;
  return { name: event.name, date: event.date, time: event.time, venue: event.venue, guide: event.guide, mapUrl: event.mapUrl };
} });
