import { v } from "convex/values";
import { query, mutation } from "./_generated/server";

export const list = query({
  args: {
    organizationId: v.optional(v.id("organizations")),
    limit:          v.optional(v.number()),
  },
  handler: async (ctx, { organizationId, limit }) => {
    if (!organizationId) return [];
    const items = await ctx.db
      .query("activityFeed")
      .withIndex("by_org", (q) => q.eq("organizationId", organizationId))
      .order("desc")
      .take(limit ?? 50);
    return items;
  },
});

export const add = mutation({
  args: {
    type:           v.string(),
    description:    v.string(),
    entityId:       v.optional(v.string()),
    entityType:     v.optional(v.string()),
    organizationId: v.optional(v.id("organizations")),
  },
  handler: async (ctx, args) => {
    if (!args.organizationId) throw new Error("organizationId is required");
    return await ctx.db.insert("activityFeed", {
      type:           args.type,
      description:    args.description,
      entityId:       args.entityId,
      entityType:     args.entityType,
      organizationId: args.organizationId,
      createdAt:      Date.now(),
    });
  },
});

export const clearOld = mutation({
  args: { olderThanMs: v.number() },
  handler: async (ctx, { olderThanMs }) => {
    const cutoff = Date.now() - olderThanMs;
    const old = await ctx.db.query("activityFeed").collect();
    const toDelete = old.filter((item) => item.createdAt < cutoff);
    await Promise.all(toDelete.map((item) => ctx.db.delete(item._id)));
    return toDelete.length;
  },
});

export const clearAll = mutation({
  args: { organizationId: v.optional(v.id("organizations")) },
  handler: async (ctx, { organizationId }) => {
    const items = await ctx.db
      .query("activityFeed")
      .withIndex("by_org", (q) => q.eq("organizationId", organizationId))
      .collect();
    await Promise.all(items.map((item) => ctx.db.delete(item._id)));
    return items.length;
  },
});
