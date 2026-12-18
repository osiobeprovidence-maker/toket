import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const getTickets = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("tickets").collect();
  },
});

export const createTicket = mutation({
  args: {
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
  },
  handler: async (ctx, ticket) => {
    return await ctx.db.insert("tickets", ticket);
  },
});

export const updateTicket = mutation({
  args: {
    id: v.id("tickets"),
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
  },
  handler: async (ctx, { id, ...updates }) => {
    return await ctx.db.patch(id, updates);
  },
});

export const deleteTicket = mutation({
  args: {
    id: v.id("tickets"),
  },
  handler: async (ctx, { id }) => {
    return await ctx.db.delete(id);
  },
});
