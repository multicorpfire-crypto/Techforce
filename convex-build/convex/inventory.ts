import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const list = query({
  args: {
    category: v.optional(v.string()),
    customerId: v.optional(v.id("customers")),
    locationId: v.optional(v.id("customerLocations")),
    organizationId: v.optional(v.id("organizations")),
  },
  handler: async (ctx, { category, customerId, locationId, organizationId }) => {
    let rows: any[];
    if (customerId) {
      rows = await ctx.db.query("inventory").withIndex("by_customer", q => q.eq("customerId", customerId)).collect();
    } else if (locationId) {
      rows = await ctx.db.query("inventory").withIndex("by_location", q => q.eq("locationId", locationId)).collect();
    } else if (organizationId) {
      rows = await ctx.db.query("inventory").withIndex("by_org", q => q.eq("organizationId", organizationId)).collect();
    } else {
      rows = await ctx.db.query("inventory").order("desc").collect();
    }
    if (category) rows = rows.filter(r => r.category === category);
    return rows.sort((a, b) => a.name.localeCompare(b.name));
  },
});

export const get = query({
  args: { id: v.id("inventory") },
  handler: async (ctx, { id }) => ctx.db.get(id),
});

export const create = mutation({
  args: {
    name: v.string(),
    sku: v.optional(v.string()),
    category: v.string(),
    description: v.optional(v.string()),
    quantity: v.number(),
    unitCost: v.number(),
    unitPrice: v.optional(v.number()),
    reorderPoint: v.optional(v.number()),
    supplier: v.optional(v.string()),
    partNumber: v.optional(v.string()),
    customerId: v.optional(v.id("customers")),
    locationId: v.optional(v.id("customerLocations")),
    sfInventoryId: v.optional(v.string()),
    notes: v.optional(v.string()),
    organizationId: v.optional(v.id("organizations")),
  },
  handler: async (ctx, args) => {
    return ctx.db.insert("inventory", args);
  },
});

export const update = mutation({
  args: {
    id: v.id("inventory"),
    name: v.optional(v.string()),
    sku: v.optional(v.string()),
    category: v.optional(v.string()),
    description: v.optional(v.string()),
    quantity: v.optional(v.number()),
    unitCost: v.optional(v.number()),
    unitPrice: v.optional(v.number()),
    reorderPoint: v.optional(v.number()),
    supplier: v.optional(v.string()),
    partNumber: v.optional(v.string()),
    customerId: v.optional(v.id("customers")),
    locationId: v.optional(v.id("customerLocations")),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, { id, ...patch }) => {
    await ctx.db.patch(id, patch);
  },
});

export const remove = mutation({
  args: { id: v.id("inventory") },
  handler: async (ctx, { id }) => {
    await ctx.db.delete(id);
  },
});
