import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  eventUploads: defineTable({owner:v.string(),eventId:v.id("experienceEvents"),storageId:v.id("_storage")}).index("by_storage",["storageId"]),
  experienceEvents: defineTable({ name:v.string(), date:v.string(), time:v.string(), venue:v.string(), zone:v.string(), organizer:v.string(), guide:v.string(), mapUrl:v.string() }).index("by_organizer",["organizer"]),
  eventPasses: defineTable({ eventId:v.id("experienceEvents"), owner:v.string(), ticketId:v.string(), scanCode:v.string(), admitted:v.boolean(), admittedAt:v.optional(v.number()), confirmedAt:v.optional(v.number()), shared:v.boolean(), visible:v.boolean(), completed:v.array(v.string()), dismissed:v.array(v.string()) })
    .index("by_event_owner",["eventId","owner"]).index("by_owner_ticket",["owner","ticketId"]).index("by_code",["scanCode"]).index("by_event",["eventId"]),
  eventProfiles: defineTable({owner:v.string(),name:v.string(),visible:v.boolean(),interests:v.array(v.string())}).index("by_owner",["owner"]),
  eventFollows: defineTable({owner:v.string(),target:v.string()}).index("by_pair",["owner","target"]).index("by_target",["target"]),
  eventConnections: defineTable({owner:v.string(),target:v.string(),accepted:v.optional(v.boolean())}).index("by_pair",["owner","target"]).index("by_target",["target"]),
  eventPosts: defineTable({eventId:v.id("experienceEvents"),owner:v.string(),author:v.string(),kind:v.string(),caption:v.string(),storageId:v.optional(v.id("_storage")),tags:v.optional(v.array(v.string())),createdAt:v.number()}).index("by_owner",["owner"]).index("by_event",["eventId"]).index("by_storage",["storageId"]),
  eventReactions: defineTable({postId:v.id("eventPosts"),owner:v.string()}).index("by_owner",["owner"]).index("by_post",["postId"]).index("by_pair",["postId","owner"]),
  eventComments: defineTable({postId:v.id("eventPosts"),owner:v.string(),author:v.string(),text:v.string()}).index("by_owner",["owner"]).index("by_post",["postId"]),
  eventAnnouncements: defineTable({eventId:v.id("experienceEvents"),text:v.string()}).index("by_event",["eventId"]),
  eventAlerts: defineTable({owner:v.string(),eventId:v.id("experienceEvents"),key:v.string(),title:v.string(),body:v.string(),createdAt:v.number()}).index("by_owner",["owner"]),
  eventMessages: defineTable({from:v.string(),to:v.string(),eventId:v.id("experienceEvents"),text:v.string()}).index("by_pair",["from","to"]),

  mobileAuthCodes: defineTable({ code: v.string(), challenge: v.string(), googleToken: v.string(), expires: v.number() }).index("by_code", ["code"]).index("by_expires", ["expires"]),
  notificationPrefs: defineTable({ owner: v.string(), zone: v.string(), dayBefore:v.optional(v.boolean()), eventDay:v.optional(v.boolean()) }).index("by_owner", ["owner"]),
  pushSubscriptions: defineTable({ owner: v.string(), endpoint: v.string(), p256dh: v.string(), auth: v.string() }).index("by_owner", ["owner"]).index("by_endpoint", ["endpoint"]),
  eventNotifications: defineTable({ owner: v.string(), ticketId: v.string(), eventDate: v.string(), title: v.string(), body: v.string(), read: v.boolean(), kind:v.optional(v.string()) }).index("by_owner", ["owner"]).index("by_event", ["owner", "ticketId", "eventDate"]).index("by_kind",["owner","ticketId","eventDate","kind"]),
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
