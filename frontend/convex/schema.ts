import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  wrappedLinks: defineTable({owner:v.string(),eventId:v.id("experienceEvents"),revision:v.number(),token:v.string(),enabled:v.boolean()}).index("by_token",["token"]).index("by_owner_event",["owner","eventId"]),
  playBetaEvents: defineTable({owner:v.string(),eventId:v.id("experienceEvents"),experienceId:v.id("sharedExperiences"),fingerprint:v.optional(v.string()),mode:v.union(v.literal("solo"),v.literal("friends")),deleted:v.boolean()}).index("by_owner",["owner"]).index("by_owner_fingerprint",["owner","fingerprint"]).index("by_event",["eventId"]),
  wrappedRuns: defineTable({eventId:v.id("experienceEvents"),revision:v.number(),state:v.union(v.literal("building"),v.literal("notifying"),v.literal("ready"),v.literal("failed")),cursor:v.union(v.string(),v.null()),updatedAt:v.number(),completedAt:v.optional(v.number()),attempts:v.optional(v.number())}).index("by_event_revision",["eventId","revision"]),
  wrappedStories: defineTable({eventId:v.id("experienceEvents"),owner:v.string(),ticketId:v.string(),revision:v.number(),state:v.union(v.literal("ready"),v.literal("unavailable")),generatedAt:v.number(),data:v.any(),highlight:v.optional(v.string()),notificationCreatedAt:v.optional(v.number())}).index("by_event_owner_revision",["eventId","owner","revision"]).index("by_event_revision",["eventId","revision"]),
  wrappedScores: defineTable({eventId:v.id("experienceEvents"),owner:v.string(),revision:v.number(),activities:v.number(),memories:v.number(),groups:v.array(v.object({id:v.string(),activities:v.number(),shared:v.number()}))}).index("by_event_revision",["eventId","revision"]).index("by_event_owner_revision",["eventId","owner","revision"]),
  sharedExperiences: defineTable({eventId:v.id("experienceEvents"),owner:v.string(),title:v.string()}).index("by_owner",["owner"]).index("by_event",["eventId"]),
  experienceMembers: defineTable({experienceId:v.id("sharedExperiences"),owner:v.string(),name:v.string(),avatar:v.optional(v.string())}).index("by_group",["experienceId"]).index("by_pair",["experienceId","owner"]).index("by_owner",["owner"]),
  experienceInvites: defineTable({token:v.string(),from:v.string(),target:v.optional(v.string()),experienceId:v.optional(v.id("sharedExperiences")),status:v.string(),acceptedBy:v.optional(v.string()),createdAt:v.number()}).index("by_token",["token"]).index("by_group",["experienceId"]).index("by_target",["target"]).index("by_from",["from"]).index("by_accepted",["acceptedBy"]),
  experienceChallenges: defineTable({experienceId:v.id("sharedExperiences"),number:v.number(),category:v.string(),prompt:v.string(),method:v.string(),phase:v.string(),revealedBy:v.optional(v.string()),revealedAt:v.optional(v.number())}).index("by_group",["experienceId"]).index("by_number",["experienceId","number"]),
  challengeProgress: defineTable({experienceId:v.id("sharedExperiences"),challengeId:v.id("experienceChallenges"),owner:v.string(),startedAt:v.number(),completedAt:v.optional(v.number()),response:v.optional(v.string()),mediaId:v.optional(v.id("experienceMedia"))}).index("by_group",["experienceId"]).index("by_pair",["challengeId","owner"]).index("by_owner",["owner"]),
  experienceMedia: defineTable({experienceId:v.id("sharedExperiences"),owner:v.string(),storageId:v.id("_storage"),visibility:v.string(),caption:v.string(),purpose:v.optional(v.literal("poster")),challengeId:v.optional(v.id("experienceChallenges")),mime:v.string(),createdAt:v.number()}).index("by_group",["experienceId"]).index("by_storage",["storageId"]).index("by_owner",["owner"]),
  contactDirectory: defineTable({owner:v.string(),phone:v.string(),name:v.string()}).index("by_phone",["phone"]).index("by_owner",["owner"]),
  contactLookups: defineTable({owner:v.string(),at:v.number()}).index("by_owner",["owner"]),

  eventUploads: defineTable({owner:v.string(),eventId:v.id("experienceEvents"),storageId:v.id("_storage")}).index("by_storage",["storageId"]),
  experienceEvents: defineTable({ name:v.string(), date:v.string(), time:v.string(), venue:v.string(), zone:v.string(), organizer:v.string(), guide:v.string(), mapUrl:v.string(),description:v.optional(v.string()),coverUrl:v.optional(v.string()),beta:v.optional(v.boolean()),demo:v.optional(v.boolean()),endAt:v.optional(v.number()),checkInOpensAt:v.optional(v.number()),checkInClosesAt:v.optional(v.number()),status:v.optional(v.union(v.literal("scheduled"),v.literal("cancelled"))),wrappedRevision:v.optional(v.number()) }).index("by_organizer",["organizer"]).index("by_demo",["demo"]),
  eventPasses: defineTable({ eventId:v.id("experienceEvents"), owner:v.string(), ticketId:v.string(), scanCode:v.string(), admitted:v.boolean(), admittedAt:v.optional(v.number()), confirmedAt:v.optional(v.number()), attendanceStatus:v.optional(v.union(v.literal("confirmed"))),attendanceMethod:v.optional(v.union(v.literal("user_confirmed"),v.literal("venue_qr"),v.literal("organizer"),v.literal("ticket_scanner"))),verificationStatus:v.optional(v.union(v.literal("user_confirmed"),v.literal("venue_verified"))),attendanceConfirmedAt:v.optional(v.number()),playStartedAt:v.optional(v.number()),playMode:v.optional(v.union(v.literal("solo"),v.literal("friends"))), shared:v.boolean(), visible:v.boolean(), completed:v.array(v.string()), dismissed:v.array(v.string()),activityTimes:v.optional(v.record(v.string(),v.number())) })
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
  chatConversations: defineTable({key:v.string(),kind:v.union(v.literal("direct"),v.literal("event")),participants:v.array(v.string()),eventId:v.optional(v.id("experienceEvents")),createdAt:v.number(),updatedAt:v.number(),lastMessage:v.optional(v.string())}).index("by_key",["key"]),
  chatMemberships: defineTable({conversationId:v.id("chatConversations"),owner:v.string(),joinedAt:v.number()}).index("by_owner",["owner"]).index("by_pair",["conversationId","owner"]),
  chatMessages: defineTable({conversationId:v.id("chatConversations"),sender:v.string(),text:v.string(),storageId:v.optional(v.id("_storage")),mediaType:v.optional(v.union(v.literal("image"),v.literal("video"))),statusReference:v.optional(v.object({id:v.string(),preview:v.string()})),createdAt:v.number(),readBy:v.array(v.string())}).index("by_conversation",["conversationId"]).index("by_sender",["sender"]),
  chatRequests: defineTable({from:v.string(),to:v.string(),text:v.string(),createdAt:v.number(),status:v.union(v.literal("pending"),v.literal("accepted"),v.literal("declined"))}).index("by_to",["to"]).index("by_from",["from"]).index("by_pair",["from","to"]),
  chatPreferences: defineTable({owner:v.string(),whoCanMessage:v.union(v.literal("connections"),v.literal("everyone"),v.literal("nobody")),readReceipts:v.boolean(),messageNotifications:v.optional(v.boolean()),groupNotifications:v.optional(v.boolean())}).index("by_owner",["owner"]),
  chatBlocks: defineTable({owner:v.string(),target:v.string(),createdAt:v.number()}).index("by_owner",["owner"]).index("by_pair",["owner","target"]),
  chatStatuses: defineTable({owner:v.string(),text:v.string(),storageId:v.optional(v.id("_storage")),mediaType:v.optional(v.union(v.literal("image"),v.literal("video"))),background:v.optional(v.string()),textColor:v.optional(v.string()),alignment:v.optional(v.union(v.literal("left"),v.literal("center"),v.literal("right"))),audience:v.union(v.literal("connections"),v.literal("selected"),v.literal("exclude")),people:v.array(v.string()),createdAt:v.number(),expiresAt:v.number()}).index("by_owner",["owner"]).index("by_expiry",["expiresAt"]),
  chatStatusViews: defineTable({statusId:v.id("chatStatuses"),owner:v.string(),viewedAt:v.number(),reaction:v.optional(v.string())}).index("by_status",["statusId"]).index("by_pair",["statusId","owner"]).index("by_owner",["owner"]),
  circles: defineTable({name:v.string(),description:v.string(),type:v.union(v.literal("event"),v.literal("friends")),eventId:v.optional(v.id("experienceEvents")),owner:v.string(),discoverable:v.boolean(),allowInvites:v.boolean(),coordinationEnabled:v.optional(v.boolean()),avatarStorageId:v.optional(v.id("_storage")),createdAt:v.number()}).index("by_owner",["owner"]).index("by_discoverable",["discoverable"]),
  circleMembers: defineTable({circleId:v.id("circles"),owner:v.string(),role:v.union(v.literal("owner"),v.literal("admin"),v.literal("member")),joinedAt:v.number(),canShareLocation:v.boolean(),batteryPct:v.optional(v.number()),lastReadAt:v.optional(v.number())}).index("by_circle",["circleId"]).index("by_owner",["owner"]).index("by_pair",["circleId","owner"]),
  circleInvitations: defineTable({circleId:v.id("circles"),code:v.string(),createdBy:v.string(),target:v.optional(v.string()),expiresAt:v.number(),uses:v.number(),maxUses:v.number(),revoked:v.boolean()}).index("by_code",["code"]).index("by_circle",["circleId"]).index("by_target",["target"]),
  circleLocations: defineTable({circleId:v.id("circles"),owner:v.string(),lat:v.number(),lon:v.number(),accuracy:v.optional(v.number()),updatedAt:v.number(),expiresAt:v.number(),sharing:v.boolean()}).index("by_circle",["circleId"]).index("by_pair",["circleId","owner"]),
  circleMeetingPoints: defineTable({circleId:v.id("circles"),name:v.string(),description:v.string(),lat:v.number(),lon:v.number(),createdBy:v.string(),expiresAt:v.optional(v.number()),imageStorageId:v.optional(v.id("_storage")),meetAt:v.optional(v.number())}).index("by_circle",["circleId"]),
  circleResources: defineTable({circleId:v.id("circles"),owner:v.string(),name:v.string(),available:v.boolean(),updatedAt:v.number()}).index("by_circle",["circleId"]).index("by_owner",["owner"]),
  circleMemberStatus: defineTable({circleId:v.id("circles"),owner:v.string(),text:v.string(),updatedAt:v.number()}).index("by_circle",["circleId"]).index("by_pair",["circleId","owner"]),
  circleMessages: defineTable({circleId:v.id("circles"),owner:v.string(),text:v.string(),kind:v.union(v.literal("text"),v.literal("meeting")),storageId:v.optional(v.id("_storage")),mediaType:v.optional(v.union(v.literal("image"),v.literal("video"),v.literal("file"))),fileName:v.optional(v.string()),meetingPointId:v.optional(v.id("circleMeetingPoints")),createdAt:v.number(),replyTo:v.optional(v.id("circleMessages")),forwarded:v.optional(v.boolean()),reactions:v.optional(v.array(v.object({owner:v.string(),emoji:v.string()})))}).index("by_circle",["circleId"]),

  mobileAuthCodes: defineTable({ code: v.string(), challenge: v.string(), googleToken: v.string(), expires: v.number() }).index("by_code", ["code"]).index("by_expires", ["expires"]),
  notificationPrefs: defineTable({ owner: v.string(), zone: v.string(), dayBefore:v.optional(v.boolean()), eventDay:v.optional(v.boolean()), ticketNotifications:v.optional(v.boolean()), likesComments:v.optional(v.boolean()), socialInteractions:v.optional(v.boolean()), announcements:v.optional(v.boolean()), pushNotifications:v.optional(v.boolean()), emailNotifications:v.optional(v.boolean()) }).index("by_owner", ["owner"]),
  inboxActivityReads: defineTable({owner:v.string(),activityId:v.string(),readAt:v.number()}).index("by_owner_activity",["owner","activityId"]).index("by_owner",["owner"]),
  pushSubscriptions: defineTable({ owner: v.string(), endpoint: v.string(), p256dh: v.string(), auth: v.string() }).index("by_owner", ["owner"]).index("by_endpoint", ["endpoint"]),
  eventNotifications: defineTable({ pushState:v.optional(v.union(v.literal("pending"),v.literal("sent"),v.literal("failed"),v.literal("skipped"))),pushAttempts:v.optional(v.number()),destination:v.optional(v.string()), owner: v.string(), ticketId: v.string(), eventDate: v.string(), title: v.string(), body: v.string(), read: v.boolean(), kind:v.optional(v.string()), channel:v.optional(v.string()), deleted:v.optional(v.boolean()), eventId:v.optional(v.id("experienceEvents")) }).index("by_owner", ["owner"]).index("by_event", ["owner", "ticketId", "eventDate"]).index("by_kind",["owner","ticketId","eventDate","kind"]),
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
