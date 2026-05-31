"use node";
import { v } from "convex/values";
import { action } from "./_generated/server";
import { api } from "./_generated/api";
import { createHash, randomBytes } from "crypto";

function hashKey(rawKey: string): string {
  return createHash("sha256").update(rawKey).digest("hex");
}

export const create = action({
  args: {
    name:        v.string(),
    permissions: v.array(v.string()),
    createdBy:   v.string(),
    expiresAt:   v.optional(v.number()),
  },
  handler: async (ctx, args): Promise<{ rawKey: string; keyPrefix: string; id: string }> => {
    const raw     = "tfp_live_" + randomBytes(24).toString("hex");
    const prefix  = raw.slice(0, 16);
    const keyHash = hashKey(raw);

    const id = await ctx.runMutation(api.apiKeys._insert, {
      name:        args.name,
      keyHash,
      keyPrefix:   prefix,
      permissions: args.permissions,
      createdBy:   args.createdBy,
      isActive:    true,
      callCount:   0,
      expiresAt:   args.expiresAt,
    });

    await ctx.runMutation(api.auditLog.add, {
      userName:   args.createdBy,
      action:     "api_key.created",
      targetType: "apiKey",
      targetId:   String(id),
      details:    `API key "${args.name}" created with permissions: ${args.permissions.join(", ")}`,
      severity:   "info",
      timestamp:  Date.now(),
    });

    return { rawKey: raw, keyPrefix: prefix, id: String(id) };
  },
});

export const createForOrg = action({
  args: {
    name:           v.string(),
    permissions:    v.array(v.string()),
    createdBy:      v.string(),
    organizationId: v.id("organizations"),
    expiresAt:      v.optional(v.number()),
  },
  handler: async (ctx, args): Promise<{ rawKey: string; keyPrefix: string; id: string }> => {
    const raw     = "tfp_live_" + randomBytes(24).toString("hex");
    const prefix  = raw.slice(0, 16);
    const keyHash = hashKey(raw);

    const id = await ctx.runMutation(api.apiKeys._insert, {
      name:           args.name,
      keyHash,
      keyPrefix:      prefix,
      permissions:    args.permissions,
      createdBy:      args.createdBy,
      organizationId: args.organizationId,
      isActive:       true,
      callCount:      0,
      expiresAt:      args.expiresAt,
    });

    await ctx.runMutation(api.auditLog.add, {
      userName:   args.createdBy,
      action:     "api_key.created",
      targetType: "apiKey",
      targetId:   String(id),
      details:    `Org API key "${args.name}" created with permissions: ${args.permissions.join(", ")}`,
      severity:   "info",
      timestamp:  Date.now(),
    });

    return { rawKey: raw, keyPrefix: prefix, id: String(id) };
  },
});

export const validate = action({
  args: { rawKey: v.string() },
  handler: async (ctx, { rawKey }): Promise<{
    valid: boolean; keyId?: string; permissions?: string[]; organizationId?: string; error?: string;
  }> => {
    const keyHash = hashKey(rawKey);
    const key = await ctx.runQuery(api.apiKeys.getByHash, { keyHash });
    if (!key) return { valid: false, error: "Invalid API key" };
    if (!key.isActive) return { valid: false, error: "API key has been revoked" };
    if (key.expiresAt && key.expiresAt < Date.now()) {
      return { valid: false, error: "API key has expired" };
    }
    await ctx.runMutation(api.apiKeys.recordUsage, { id: key._id });
    return {
      valid:          true,
      keyId:          String(key._id),
      permissions:    key.permissions,
      organizationId: key.organizationId ? String(key.organizationId) : undefined,
    };
  },
});
