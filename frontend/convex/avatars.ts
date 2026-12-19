import { mutationGeneric, queryGeneric } from "convex/server";
import { v } from "convex/values";

export const get = queryGeneric({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const avatar = await ctx.db.query("avatars").withIndex("by_owner", q => q.eq("owner", identity.tokenIdentifier)).first();
    return avatar ? await ctx.storage.getUrl(avatar.storageId) : null;
  },
});

export const clear = mutationGeneric({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Sign in first.");
    const avatar = await ctx.db.query("avatars").withIndex("by_owner", q => q.eq("owner", identity.tokenIdentifier)).first();
    if (avatar) {
      await ctx.db.delete(avatar._id);
      await ctx.storage.delete(avatar.storageId);
    }
  },
});

export const generateUploadUrl = mutationGeneric({
  args: {},
  handler: async (ctx) => {
    if (!(await ctx.auth.getUserIdentity())) throw new Error("Sign in first.");
    return await ctx.storage.generateUploadUrl();
  },
});

export const save = mutationGeneric({
  args: { storageId: v.id("_storage") },
  handler: async (ctx, { storageId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Sign in first.");
    const metadata = await ctx.db.system.get("_storage", storageId);
    if (!metadata || !["image/jpeg", "image/png", "image/webp"].includes(metadata.contentType ?? "") || metadata.size > 5 * 1024 * 1024) {
      throw new Error("Invalid profile picture.");
    }
    const ticketFile = await ctx.db.query("walletTickets").withIndex("by_storage", q => q.eq("storageId", storageId)).first();
    if (ticketFile) throw new Error("Ticket files cannot be used as profile pictures.");
    const existing = await ctx.db.query("avatars").withIndex("by_storage", q => q.eq("storageId", storageId)).first();
    if (existing && existing.owner !== identity.tokenIdentifier) throw new Error("File belongs to another account.");
    const url = await ctx.storage.getUrl(storageId);
    if (!url) throw new Error("File unavailable.");
    const previous = await ctx.db.query("avatars").withIndex("by_owner", q => q.eq("owner", identity.tokenIdentifier)).first();
    if (previous) {
      await ctx.db.patch(previous._id, { storageId });
      if (previous.storageId !== storageId) await ctx.storage.delete(previous.storageId);
    } else {
      await ctx.db.insert("avatars", { owner: identity.tokenIdentifier, storageId });
    }
    return url;
  },
});
