import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const list = query({
  args: { organizationId: v.optional(v.id("organizations")) },
  handler: async (ctx, { organizationId }) => {
    let keys = await ctx.db.query("apiKeys").collect();
    if (organizationId !== undefined) {
      keys = organizationId
        ? keys.filter(k => k.organizationId === organizationId)
        : keys.filter(k => !k.organizationId);
    }
    return keys
      .sort((a, b) => (b._creationTime ?? 0) - (a._creationTime ?? 0))
      .map(k => ({
        _id:            k._id,
        name:           k.name,
        keyPrefix:      k.keyPrefix,
        permissions:    k.permissions,
        createdBy:      k.createdBy,
        organizationId: k.organizationId,
        lastUsedAt:     k.lastUsedAt,
        isActive:       k.isActive,
        expiresAt:      k.expiresAt,
        callCount:      k.callCount,
      }));
  },
});

export const getByHash = query({
  args: { keyHash: v.string() },
  handler: async (ctx, { keyHash }) => {
    return await ctx.db
      .query("apiKeys")
      .withIndex("by_hash", q => q.eq("keyHash", keyHash))
      .first();
  },
});

export const getStats = query({
  args: { organizationId: v.optional(v.id("organizations")) },
  handler: async (ctx, { organizationId }) => {
    const allKeys = await ctx.db.query("apiKeys").collect();
    const keys = organizationId !== undefined
      ? (organizationId
          ? allKeys.filter(k => k.organizationId === organizationId)
          : allKeys.filter(k => !k.organizationId))
      : allKeys;
    return {
      total:      keys.length,
      active:     keys.filter(k => k.isActive).length,
      revoked:    keys.filter(k => !k.isActive).length,
      totalCalls: keys.reduce((s, k) => s + (k.callCount ?? 0), 0),
    };
  },
});

export const _insert = mutation({
  args: {
    name:           v.string(),
    keyHash:        v.string(),
    keyPrefix:      v.string(),
    permissions:    v.array(v.string()),
    createdBy:      v.string(),
    organizationId: v.optional(v.id("organizations")),
    isActive:       v.boolean(),
    callCount:      v.number(),
    expiresAt:      v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("apiKeys", args);
  },
});

export const revoke = mutation({
  args: {
    id:             v.id("apiKeys"),
    revokedBy:      v.string(),
    organizationId: v.optional(v.id("organizations")),
  },
  handler: async (ctx, { id, revokedBy, organizationId }) => {
    const key = await ctx.db.get(id);
    if (!key) throw new Error("API key not found");
    // Ownership check
    if (organizationId !== undefined && key.organizationId !== organizationId) {
      throw new Error("Unauthorized: key belongs to a different organization");
    }
    await ctx.db.patch(id, { isActive: false });
    await ctx.db.insert("auditLog", {
      userName:       revokedBy,
      action:         "api_key.revoked",
      targetType:     "apiKey",
      targetId:       String(id),
      details:        `API key "${key.name}" (${key.keyPrefix}…) revoked`,
      severity:       "warning",
      timestamp:      Date.now(),
      organizationId: key.organizationId,
    });
  },
});

export const deleteKey = mutation({
  args: {
    id:             v.id("apiKeys"),
    deletedBy:      v.string(),
    organizationId: v.optional(v.id("organizations")),
  },
  handler: async (ctx, { id, deletedBy, organizationId }) => {
    const key = await ctx.db.get(id);
    if (!key) throw new Error("API key not found");
    // Ownership check
    if (organizationId !== undefined && key.organizationId !== organizationId) {
      throw new Error("Unauthorized: key belongs to a different organization");
    }
    await ctx.db.insert("auditLog", {
      userName:       deletedBy,
      action:         "api_key.deleted",
      targetType:     "apiKey",
      targetId:       String(id),
      details:        `API key "${key.name}" (${key.keyPrefix}…) permanently deleted`,
      severity:       "critical",
      timestamp:      Date.now(),
      organizationId: key.organizationId,
    });
    await ctx.db.delete(id);
  },
});

export const recordUsage = mutation({
  args: { id: v.id("apiKeys") },
  handler: async (ctx, { id }) => {
    const key = await ctx.db.get(id);
    if (!key) return;
    await ctx.db.patch(id, {
      lastUsedAt: Date.now(),
      callCount:  (key.callCount ?? 0) + 1,
    });
  },
});
