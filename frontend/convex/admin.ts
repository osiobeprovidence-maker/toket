import { mutationGeneric, queryGeneric } from "convex/server";

const SUPER_ADMIN_EMAIL = "riderezzy@gmail.com";

function isSuperAdmin(identity: { email?: string; emailVerified?: boolean } | null) {
  return identity?.emailVerified === true && identity.email?.toLowerCase() === SUPER_ADMIN_EMAIL;
}

export const access = queryGeneric({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    return {
      isSuperAdmin: isSuperAdmin(identity),
      needsVerification: identity?.email?.toLowerCase() === SUPER_ADMIN_EMAIL && !identity.emailVerified,
    };
  },
});

export const trackAccount = mutationGeneric({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity?.email) return;
    const previous = await ctx.db.query("members").withIndex("by_subject", q => q.eq("subject", identity.tokenIdentifier)).first();
    const now = Date.now();
    if (previous) {
      if (now - previous.lastSeen > 60 * 60 * 1000 || previous.email !== identity.email) {
        await ctx.db.patch(previous._id, { email: identity.email, name: identity.name ?? "", lastSeen: now });
      }
    } else {
      await ctx.db.insert("members", { subject: identity.tokenIdentifier, email: identity.email, name: identity.name ?? "", lastSeen: now });
    }
  },
});

export const enter = mutationGeneric({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!isSuperAdmin(identity) || !identity) throw new Error("Super admin access required.");
    await ctx.db.insert("adminVisits", { subject: identity.tokenIdentifier, email: identity.email!, at: Date.now() });
  },
});

export const dashboard = queryGeneric({
  args: {},
  handler: async (ctx) => {
    if (!isSuperAdmin(await ctx.auth.getUserIdentity())) throw new Error("Super admin access required.");
    const members = await ctx.db.query("members").take(1001);
    const avatars = await ctx.db.query("avatars").take(1001);
    const visits = await ctx.db.query("adminVisits").order("desc").take(50);
    const limited = members.length > 1000 || avatars.length > 1000;
    const files = await Promise.all(avatars.slice(0, 1000).map(async a => {
      const metadata = await ctx.db.system.get("_storage", a.storageId);
      return { createdAt: a._creationTime, size: metadata?.size ?? 0 };
    }));
    return {
      limited,
      members: members.slice(0, 1000).map(m => ({ id: m._id, name: m.name, email: m.email, createdAt: m._creationTime, lastSeen: m.lastSeen })),
      files,
      visits: visits.map(v => ({ email: v.email, at: v.at })),
    };
  },
});
