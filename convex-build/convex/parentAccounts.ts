import { v } from "convex/values";
import { query, mutation } from "./_generated/server";

export const list = query({
  args: { organizationId: v.optional(v.id("organizations")) },
  handler: async (ctx, { organizationId }) => {
    if (!organizationId) return [];
    const all = await ctx.db
      .query("parentAccounts")
      .withIndex("by_org", (q) => q.eq("organizationId", organizationId))
      .collect();
    return all;
  },
});

export const get = query({
  args: { id: v.id("parentAccounts") },
  handler: async (ctx, { id }) => ctx.db.get(id),
});

export const create = mutation({
  args: {
    name:           v.string(),
    contactName:    v.optional(v.string()),
    contactPhone:   v.optional(v.string()),
    contactEmail:   v.optional(v.string()),
    website:        v.optional(v.string()),
    industry:       v.optional(v.string()),
    notes:          v.optional(v.string()),
    organizationId: v.optional(v.id("organizations")),
  },
  handler: async (ctx, args) => {
    if (!args.organizationId) throw new Error("organizationId is required");
    return await ctx.db.insert("parentAccounts", {
      name:           args.name,
      contactName:    args.contactName,
      contactPhone:   args.contactPhone,
      contactEmail:   args.contactEmail,
      website:        args.website,
      industry:       args.industry,
      notes:          args.notes,
      organizationId: args.organizationId,
    });
  },
});

export const update = mutation({
  args: {
    id:           v.id("parentAccounts"),
    name:         v.optional(v.string()),
    contactName:  v.optional(v.string()),
    contactPhone: v.optional(v.string()),
    contactEmail: v.optional(v.string()),
    website:      v.optional(v.string()),
    industry:     v.optional(v.string()),
    notes:        v.optional(v.string()),
  },
  handler: async (ctx, { id, ...fields }) => {
    const patch: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(fields)) {
      if (v !== undefined) patch[k] = v;
    }
    await ctx.db.patch(id, patch);
    return ctx.db.get(id);
  },
});

export const remove = mutation({
  args: { id: v.id("parentAccounts") },
  handler: async (ctx, { id }) => {
    // Unlink any customers that reference this parent
    const children = await ctx.db
      .query("customers")
      .withIndex("by_parent", (q) => q.eq("parentAccountId", id))
      .collect();
    for (const c of children) {
      await ctx.db.patch(c._id, { parentAccountId: undefined });
    }
    await ctx.db.delete(id);
  },
});

export const listWithChildren = query({
  args: { organizationId: v.optional(v.id("organizations")) },
  handler: async (ctx, { organizationId }) => {
    if (!organizationId) return [];
    const parents = await ctx.db
      .query("parentAccounts")
      .withIndex("by_org", (q) => q.eq("organizationId", organizationId))
      .collect();
    const customers = await ctx.db
      .query("customers")
      .withIndex("by_org", (q) => q.eq("organizationId", organizationId))
      .collect();

    const parentMap = new Map(parents.map((p) => [String(p._id), p]));
    const childrenByParent: Record<string, any[]> = {};
    const unassigned: any[] = [];

    for (const c of customers) {
      if (c.parentAccountId && parentMap.has(String(c.parentAccountId))) {
        const key = String(c.parentAccountId);
        if (!childrenByParent[key]) childrenByParent[key] = [];
        childrenByParent[key].push(c);
      } else {
        unassigned.push(c);
      }
    }

    return {
      parents: parents.map((p) => ({
        ...p,
        children: childrenByParent[String(p._id)] ?? [],
      })),
      unassigned,
    };
  },
});
