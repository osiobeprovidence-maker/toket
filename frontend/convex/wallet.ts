import { mutationGeneric, queryGeneric } from "convex/server";
import { v } from "convex/values";

export const list = queryGeneric({
  args: {},
  handler: async ctx => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const rows = await ctx.db.query("walletTickets").withIndex("by_owner", q => q.eq("owner", identity.tokenIdentifier)).collect();
    return { subject: identity.subject, tickets: rows.filter(r => !r.deleted).map(r => ({
      ...r.details,
      ...(r.storageId && r.details.originalFile ? { originalFile: { ...r.details.originalFile, storageId: r.storageId } } : {}),
    })) };
  },
});

export const uploadUrl = mutationGeneric({
  args: { subject: v.string() },
  handler: async (ctx, { subject }) => {
    if ((await ctx.auth.getUserIdentity())?.subject !== subject) throw new Error("Sign in again.");
    return await ctx.storage.generateUploadUrl();
  },
});

export const save = mutationGeneric({
  args: { subject: v.string(), details: v.any(), storageId: v.optional(v.id("_storage")), importing: v.boolean() },
  handler: async (ctx, { subject, details, storageId, importing }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity || identity.subject !== subject) throw new Error("Sign in again.");
    if (!details || typeof details.id !== "string" || details.id.length > 150 ||
      typeof details.eventName !== "string" || JSON.stringify(details).length > 30000) throw new Error("Invalid ticket.");
    const owner = identity.tokenIdentifier;
    const previous = await ctx.db.query("walletTickets").withIndex("by_owner_ticket", q => q.eq("owner", owner).eq("ticketId", details.id)).first();
    if (importing && previous) return;
    if (previous?.deleted) throw new Error("This ticket was removed.");
    if (storageId) {
      const metadata = await ctx.db.system.get("_storage", storageId);
      if (!metadata || metadata.size > 20 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(metadata.contentType ?? "")) throw new Error("Invalid ticket file.");
      const existing = await ctx.db.query("walletTickets").withIndex("by_storage", q => q.eq("storageId", storageId)).first();
      if (existing && (existing.owner !== owner || existing.ticketId !== details.id)) throw new Error("File is already in use.");
      const avatar = await ctx.db.query("avatars").withIndex("by_storage", q => q.eq("storageId", storageId)).first();
      if (avatar) throw new Error("Invalid ticket file.");
    }
    const clean = {
      id: details.id, eventName: details.eventName, eventDate: details.eventDate,
      eventTime: details.eventTime, venue: details.venue, city: details.city,
      ticketType: details.ticketType, ticketHolder: details.ticketHolder,
      bookingReference: details.bookingReference, attended: !!details.attended,
      createdAt: details.createdAt, updatedAt: details.updatedAt, isSample: !!details.isSample,
      ...(typeof details.coverImageUrl === "string" && details.coverImageUrl.startsWith("/") ? { coverImageUrl: details.coverImageUrl } : {}),
      ...(details.originalFile ? { originalFile: {
        id: String(details.originalFile.id ?? ""), name: String(details.originalFile.name ?? ""),
        mimeType: String(details.originalFile.mimeType ?? ""), size: Number(details.originalFile.size ?? 0),
      } } : {}),
    };
    const nextStorage = storageId ?? previous?.storageId;
    if (previous) {
      await ctx.db.patch(previous._id, { details: clean, storageId: nextStorage });
      if (previous.storageId && storageId && previous.storageId !== storageId) await ctx.storage.delete(previous.storageId);
    } else {
      await ctx.db.insert("walletTickets", { owner, ticketId: details.id, details: clean, storageId, deleted: false });
    }
  },
});

export const remove = mutationGeneric({
  args: { subject: v.string(), ticketId: v.string() },
  handler: async (ctx, { subject, ticketId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity || identity.subject !== subject) throw new Error("Sign in again.");
    const owner = identity.tokenIdentifier;
    const row = await ctx.db.query("walletTickets").withIndex("by_owner_ticket", q => q.eq("owner", owner).eq("ticketId", ticketId)).first();
    if (row) {
      if (row.storageId) await ctx.storage.delete(row.storageId);
      await ctx.db.patch(row._id, { deleted: true, storageId: undefined, details: {} });
    } else {
      await ctx.db.insert("walletTickets", { owner, ticketId, details: {}, deleted: true });
    }
  },
});

export const exists = queryGeneric({
  args: { subject: v.string(), ticketId: v.string() },
  handler: async (ctx, { subject, ticketId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity || identity.subject !== subject) throw new Error("Sign in again.");
    const row = await ctx.db.query("walletTickets").withIndex("by_owner_ticket", q => q.eq("owner", identity.tokenIdentifier).eq("ticketId", ticketId)).first();
    return !!row;
  },
});

export const canReadFile = queryGeneric({
  args: { storageId: v.id("_storage") },
  handler: async (ctx, { storageId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return false;
    const row = await ctx.db.query("walletTickets").withIndex("by_storage", q => q.eq("storageId", storageId)).first();
    return !!row && !row.deleted && row.owner === identity.tokenIdentifier;
  },
});
