import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const list = query({
  args: { organizationId: v.optional(v.id("organizations")) },
  handler: async (ctx, { organizationId }) => {
    let hooks = await ctx.db.query("webhooks").collect();
    if (organizationId !== undefined) {
      hooks = organizationId
        ? hooks.filter(h => h.organizationId === organizationId)
        : hooks.filter(h => !h.organizationId);
    }
    return hooks.sort((a, b) => (b._creationTime ?? 0) - (a._creationTime ?? 0));
  },
});

export const listEvents = query({
  args: { webhookId: v.optional(v.id("webhooks")), limit: v.optional(v.number()) },
  handler: async (ctx, { webhookId, limit }) => {
    if (webhookId) {
      return await ctx.db
        .query("webhookEvents")
        .withIndex("by_webhook", q => q.eq("webhookId", webhookId))
        .order("desc")
        .take(limit ?? 50);
    }
    return await ctx.db.query("webhookEvents").order("desc").take(limit ?? 100);
  },
});

export const getStats = query({
  args: {},
  handler: async (ctx) => {
    const hooks  = await ctx.db.query("webhooks").collect();
    const events = await ctx.db.query("webhookEvents").order("desc").take(200);
    return {
      total:     hooks.length,
      active:    hooks.filter(h => h.isActive).length,
      delivered: events.filter(e => e.status === "success").length,
      failed:    events.filter(e => e.status === "failed").length,
      recent:    events.slice(0, 10),
    };
  },
});

export const _get = query({
  args: { id: v.id("webhooks") },
  handler: async (ctx, { id }) => ctx.db.get(id),
});

export const create = mutation({
  args: {
    name:           v.string(),
    url:            v.string(),
    events:         v.array(v.string()),
    secret:         v.string(),
    createdBy:      v.string(),
    organizationId: v.optional(v.id("organizations")),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("webhooks", {
      ...args,
      isActive:     true,
      successCount: 0,
      failureCount: 0,
    });
  },
});

export const update = mutation({
  args: {
    id:       v.id("webhooks"),
    name:     v.optional(v.string()),
    url:      v.optional(v.string()),
    events:   v.optional(v.array(v.string())),
    isActive: v.optional(v.boolean()),
  },
  handler: async (ctx, { id, ...patch }) => {
    const clean: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(patch)) {
      if (val !== undefined) clean[k] = val;
    }
    await ctx.db.patch(id, clean);
  },
});

export const remove = mutation({
  args: { id: v.id("webhooks") },
  handler: async (ctx, { id }) => {
    const events = await ctx.db
      .query("webhookEvents")
      .withIndex("by_webhook", q => q.eq("webhookId", id))
      .collect();
    for (const e of events) await ctx.db.delete(e._id);
    await ctx.db.delete(id);
  },
});

export const _recordEvent = mutation({
  args: {
    webhookId:    v.id("webhooks"),
    event:        v.string(),
    payload:      v.string(),
    status:       v.string(),
    responseCode: v.optional(v.number()),
    responseBody: v.optional(v.string()),
    attemptedAt:  v.number(),
    errorMessage: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("webhookEvents")
      .withIndex("by_webhook", q => q.eq("webhookId", args.webhookId))
      .order("desc")
      .take(501);
    if (existing.length >= 500) await ctx.db.delete(existing[existing.length - 1]._id);
    await ctx.db.insert("webhookEvents", args);
  },
});

export const _updateCounts = mutation({
  args: { id: v.id("webhooks"), success: v.boolean() },
  handler: async (ctx, { id, success }) => {
    const hook = await ctx.db.get(id);
    if (!hook) return;
    await ctx.db.patch(id, {
      lastTriggeredAt: Date.now(),
      successCount: (hook.successCount ?? 0) + (success ? 1 : 0),
      failureCount: (hook.failureCount ?? 0) + (success ? 0 : 1),
    });
  },
});
