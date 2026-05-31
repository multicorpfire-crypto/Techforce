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
  args: {
    webhookId:      v.optional(v.id("webhooks")),
    limit:          v.optional(v.number()),
    organizationId: v.optional(v.id("organizations")),
  },
  handler: async (ctx, { webhookId, limit, organizationId }) => {
    if (webhookId) {
      // Verify the webhook belongs to the caller's org before returning its events
      const hook = await ctx.db.get(webhookId);
      if (!hook) return [];
      if (organizationId !== undefined && hook.organizationId !== organizationId) return [];
      return await ctx.db
        .query("webhookEvents")
        .withIndex("by_webhook", q => q.eq("webhookId", webhookId))
        .order("desc")
        .take(limit ?? 50);
    }
    // No webhookId: return recent events for all of this org's webhooks
    const hooks = await ctx.db.query("webhooks").collect();
    const orgHooks = organizationId !== undefined
      ? (organizationId
          ? hooks.filter(h => h.organizationId === organizationId)
          : hooks.filter(h => !h.organizationId))
      : hooks;
    const hookIds = new Set(orgHooks.map(h => String(h._id)));

    const all = await ctx.db.query("webhookEvents").order("desc").take(500);
    return all.filter(e => hookIds.has(String(e.webhookId))).slice(0, limit ?? 100);
  },
});

export const getStats = query({
  args: { organizationId: v.optional(v.id("organizations")) },
  handler: async (ctx, { organizationId }) => {
    const allHooks = await ctx.db.query("webhooks").collect();
    const hooks = organizationId !== undefined
      ? (organizationId
          ? allHooks.filter(h => h.organizationId === organizationId)
          : allHooks.filter(h => !h.organizationId))
      : allHooks;

    const hookIds = new Set(hooks.map(h => String(h._id)));
    const allEvents = await ctx.db.query("webhookEvents").order("desc").take(500);
    const events = allEvents.filter(e => hookIds.has(String(e.webhookId)));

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
    id:             v.id("webhooks"),
    name:           v.optional(v.string()),
    url:            v.optional(v.string()),
    events:         v.optional(v.array(v.string())),
    isActive:       v.optional(v.boolean()),
    organizationId: v.optional(v.id("organizations")),
  },
  handler: async (ctx, { id, organizationId, ...patch }) => {
    const hook = await ctx.db.get(id);
    if (!hook) throw new Error("Webhook not found");
    // Ownership check: reject if caller's org doesn't match the webhook's org
    if (organizationId !== undefined && hook.organizationId !== organizationId) {
      throw new Error("Unauthorized: webhook belongs to a different organization");
    }
    const clean: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(patch)) {
      if (val !== undefined) clean[k] = val;
    }
    await ctx.db.patch(id, clean);
  },
});

export const remove = mutation({
  args: {
    id:             v.id("webhooks"),
    organizationId: v.optional(v.id("organizations")),
  },
  handler: async (ctx, { id, organizationId }) => {
    const hook = await ctx.db.get(id);
    if (!hook) throw new Error("Webhook not found");
    // Ownership check
    if (organizationId !== undefined && hook.organizationId !== organizationId) {
      throw new Error("Unauthorized: webhook belongs to a different organization");
    }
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
