import { mutationGeneric, queryGeneric, internalMutationGeneric, internalQueryGeneric, makeFunctionReference } from "convex/server";
import { v } from "convex/values";

const ref = (name: string) => makeFunctionReference(name) as any;
const day = (now: number, zone: string) => {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(new Date(now));
    const get = (type: string) => parts.find(p => p.type === type)?.value ?? "";
    return { date: get("year") + "-" + get("month") + "-" + get("day"), hour: Number(get("hour")) };
  } catch { return { date: new Date(now).toISOString().slice(0,10), hour: new Date(now).getUTCHours() }; }
};

export const configure = mutationGeneric({
  args: { zone: v.string(), subscription: v.optional(v.object({ endpoint: v.string(), p256dh: v.string(), auth: v.string() })), remove: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const user = await ctx.auth.getUserIdentity();
    if (!user) throw new Error("Sign in first.");
    const owner = user.tokenIdentifier;
    const zone = args.zone.length < 100 ? args.zone : "UTC";
    const pref = await ctx.db.query("notificationPrefs").withIndex("by_owner", q => q.eq("owner", owner)).first();
    if (pref) await ctx.db.patch(pref._id, { zone }); else await ctx.db.insert("notificationPrefs", { owner, zone });
    if (args.subscription) {
      const s = args.subscription;
      const url = new URL(s.endpoint);
      if (url.protocol !== "https:" || !/(^|\.)(googleapis\.com|mozilla\.com|apple\.com|notify\.windows\.com|windows\.com)$/.test(url.hostname) || s.endpoint.length > 2048 || s.p256dh.length > 200 || s.auth.length > 100) throw new Error("Unsupported push service.");
      const old = await ctx.db.query("pushSubscriptions").withIndex("by_endpoint", q => q.eq("endpoint", s.endpoint)).first();
      if (old && old.owner !== owner) throw new Error("Subscription belongs to another account.");
      if (old) await ctx.db.patch(old._id, s); else await ctx.db.insert("pushSubscriptions", { owner, ...s });
    }
    if (args.remove) {
      const old = await ctx.db.query("pushSubscriptions").withIndex("by_endpoint", q => q.eq("endpoint", args.remove!)).first();
      if (old?.owner === owner) await ctx.db.delete(old._id);
    }
  },
});

export const list = queryGeneric({
  args: {}, handler: async ctx => {
    const user = await ctx.auth.getUserIdentity();
    if (!user) return [];
    return await ctx.db.query("eventNotifications").withIndex("by_owner", q => q.eq("owner", user.tokenIdentifier)).order("desc").take(100);
  },
});
export const read = mutationGeneric({
  args: { id: v.id("eventNotifications") }, handler: async (ctx, { id }) => {
    const user = await ctx.auth.getUserIdentity();
    const row = await ctx.db.get(id);
    if (user && row?.owner === user.tokenIdentifier) await ctx.db.patch(id, { read: true });
  },
});
export const publicKey = queryGeneric({ args: {}, handler: async () => process.env.VAPID_PUBLIC_KEY ?? "" });

export const sweep = internalMutationGeneric({
  args: { cursor: v.union(v.string(), v.null()) },
  handler: async (ctx, { cursor }) => {
    const page = await ctx.db.query("walletTickets").paginate({ cursor, numItems: 100 });
    const now = Date.now();
    for (const ticket of page.page) {
      const d = ticket.details;
      if (ticket.deleted || !d || d.attended || d.isSample || !/^\d{4}-\d{2}-\d{2}$/.test(d.eventDate ?? "")) continue;
      const linked = await ctx.db.query("eventPasses").withIndex("by_owner_ticket", q => q.eq("owner",ticket.owner).eq("ticketId",ticket.ticketId)).first();
      if (linked) continue;
      const pref = await ctx.db.query("notificationPrefs").withIndex("by_owner", q => q.eq("owner", ticket.owner)).first();
      const local = day(now, pref?.zone ?? "UTC");
      const tomorrow = new Date(Date.parse(local.date + "T00:00:00Z") + 86400000).toISOString().slice(0,10);
      if (pref?.dayBefore === false || local.hour < 9 || d.eventDate !== tomorrow) continue;
      const existing = await ctx.db.query("eventNotifications").withIndex("by_event", q => q.eq("owner", ticket.owner).eq("ticketId", ticket.ticketId).eq("eventDate", d.eventDate)).first();
      if (existing) continue;
      const id = await ctx.db.insert("eventNotifications", { owner: ticket.owner, ticketId: ticket.ticketId, eventDate: d.eventDate, title: "Your event is tomorrow", body: String(d.eventName || "Your event") + (d.venue ? " · " + d.venue : "") + (d.eventTime ? " · " + d.eventTime : ""), read: false });
      await ctx.scheduler.runAfter(0, ref("push:send"), { id });
    }
    if (!page.isDone) await ctx.scheduler.runAfter(0, ref("notifications:sweep"), { cursor: page.continueCursor });
  },
});

export const delivery = internalQueryGeneric({
  args: { id: v.id("eventNotifications") }, handler: async (ctx, { id }) => {
    const row = await ctx.db.get(id);
    if (!row) return null;
    const subscriptions = await ctx.db.query("pushSubscriptions").withIndex("by_owner", q => q.eq("owner", row.owner)).collect();
    return { title: row.title, body: row.body, subscriptions };
  },
});
export const prune = internalMutationGeneric({
  args: { id: v.id("pushSubscriptions") }, handler: async (ctx, { id }) => { if (await ctx.db.get(id)) await ctx.db.delete(id); },
});
