import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  mobileAuthCodes: defineTable({ code: v.string(), challenge: v.string(), googleToken: v.string(), expires: v.number() }).index("by_code", ["code"]).index("by_expires", ["expires"]),
  notificationPrefs: defineTable({ owner: v.string(), zone: v.string() }).index("by_owner", ["owner"]),
  pushSubscriptions: defineTable({ owner: v.string(), endpoint: v.string(), p256dh: v.string(), auth: v.string() }).index("by_owner", ["owner"]).index("by_endpoint", ["endpoint"]),
  eventNotifications: defineTable({ owner: v.string(), ticketId: v.string(), eventDate: v.string(), title: v.string(), body: v.string(), read: v.boolean() }).index("by_owner", ["owner"]).index("by_event", ["owner", "ticketId", "eventDate"]),
  walletTickets: defineTable({
    owner: v.string(),
    ticketId: v.string(),
    details: v.any(),
    storageId: v.optional(v.id("_storage")),
    deleted: v.boolean(),
  }).index("by_owner_ticket", ["owner", "ticketId"])
    .index("by_owner", ["owner"])
    .index("by_storage", ["storageId"]),
  members: defineTable({ subject: v.string(), email: v.string(), name: v.string(), lastSeen: v.number() })
    .index("by_subject", ["subject"]),
  adminVisits: defineTable({ subject: v.string(), email: v.string(), at: v.number() }),
  avatars: defineTable({ owner: v.string(), storageId: v.id("_storage") })
    .index("by_owner", ["owner"])
    .index("by_storage", ["storageId"]),
  tickets: defineTable({
    eventName: v.string(),
    eventDate: v.string(),
    eventTime: v.string(),
    venue: v.string(),
    city: v.string(),
    ticketType: v.string(),
    ticketHolder: v.string(),
    bookingReference: v.string(),
    coverImageUrl: v.optional(v.string()),
    originalFile: v.optional(v.any()),
    attended: v.boolean(),
    createdAt: v.string(),
    updatedAt: v.string(),
    isSample: v.optional(v.boolean()),
  })
    .index("by_created_at", ["createdAt"])
    .index("by_event_date", ["eventDate"]),
});
