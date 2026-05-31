import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const add = mutation({
  args: {
    userId:     v.optional(v.string()),
    userName:   v.string(),
    action:     v.string(),
    targetType: v.optional(v.string()),
    targetId:   v.optional(v.string()),
    details:    v.optional(v.string()),
    severity:   v.string(),
    timestamp:  v.number(),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("auditLog", args);
  },
});

export const list = query({
  args: {
    limit:    v.optional(v.number()),
    severity: v.optional(v.string()),
    action:   v.optional(v.string()),
  },
  handler: async (ctx, { limit, severity, action }) => {
    let entries = await ctx.db
      .query("auditLog")
      .withIndex("by_timestamp")
      .order("desc")
      .take(limit ?? 200);
    if (severity) entries = entries.filter(e => e.severity === severity);
    if (action)   entries = entries.filter(e => e.action.includes(action));
    return entries;
  },
});

export const getStats = query({
  args: {},
  handler: async (ctx) => {
    const recent = await ctx.db
      .query("auditLog")
      .withIndex("by_timestamp")
      .order("desc")
      .take(500);
    const now = Date.now();
    const oneDayAgo  = now - 24 * 60 * 60 * 1000;
    const oneWeekAgo = now - 7  * 24 * 60 * 60 * 1000;
    return {
      total:      recent.length,
      today:      recent.filter(e => e.timestamp > oneDayAgo).length,
      thisWeek:   recent.filter(e => e.timestamp > oneWeekAgo).length,
      critical:   recent.filter(e => e.severity === "critical").length,
      warning:    recent.filter(e => e.severity === "warning").length,
    };
  },
});
