import { mutationGeneric, internalMutationGeneric } from "convex/server";
import { v } from "convex/values";

export const complete = mutationGeneric({
  args: { code: v.string(), challenge: v.string(), googleToken: v.string() },
  handler: async (ctx, { code, challenge, googleToken }) => {
    const user = await ctx.auth.getUserIdentity();
    if (!user) throw new Error("Sign in first.");
    if (!/^[a-f0-9]{64}$/.test(code) || !/^[A-Za-z0-9_-]{43}$/.test(challenge) ||
        googleToken.length < 100 || googleToken.length > 10000) throw new Error("Invalid sign-in request.");
    const existing = await ctx.db.query("mobileAuthCodes").withIndex("by_code", q => q.eq("code", code)).first();
    if (existing) throw new Error("Sign-in request already exists.");
    await ctx.db.insert("mobileAuthCodes", { code, challenge, googleToken, expires: Date.now() + 120000 });
  },
});
export const consume = internalMutationGeneric({
  args: { code: v.string(), challenge: v.string() },
  handler: async (ctx, { code, challenge }) => {
    const row = await ctx.db.query("mobileAuthCodes").withIndex("by_code", q => q.eq("code", code)).first();
    if (!row || row.expires < Date.now() || row.challenge !== challenge) return null;
    await ctx.db.delete(row._id);
    return row.googleToken;
  },
});
export const cleanup = internalMutationGeneric({
  args: {}, handler: async ctx => {
    const rows = await ctx.db.query("mobileAuthCodes").withIndex("by_expires", q => q.lt("expires", Date.now())).take(500);
    for (const row of rows) await ctx.db.delete(row._id);
  },
});
