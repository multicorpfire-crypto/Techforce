import { v } from "convex/values";
import { query, mutation } from "./_generated/server";

export const getByUser = query({
  args: { userId: v.string() },
  handler: async (ctx, args) => {
    return ctx.db
      .query("reportSchedules")
      .withIndex("by_user", q => q.eq("userId", args.userId))
      .first();
  },
});

export const save = mutation({
  args: {
    userId:         v.string(),
    userEmail:      v.string(),
    recipientEmail: v.string(),
    frequency:      v.string(),
    reportType:     v.string(),
    dayOfWeek:      v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("reportSchedules")
      .withIndex("by_user", q => q.eq("userId", args.userId))
      .first();
    if (existing) {
      await ctx.db.patch(existing._id, args);
    } else {
      await ctx.db.insert("reportSchedules", { ...args, createdAt: Date.now() });
    }
  },
});

export const remove = mutation({
  args: { userId: v.string() },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("reportSchedules")
      .withIndex("by_user", q => q.eq("userId", args.userId))
      .first();
    if (existing) await ctx.db.delete(existing._id);
  },
});

export const listAll = query({
  args: {},
  handler: async (ctx) => {
    return ctx.db.query("reportSchedules").collect();
  },
});
