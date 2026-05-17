import { v } from "convex/values";
import { query, mutation } from "./_generated/server";

const DEFAULT_SERVICE_TYPES = [
  { key: "hood_suppression_inspection", label: "Hood Suppression Inspection" },
  { key: "hood_suppression_service",    label: "Hood Suppression Service" },
  { key: "extinguisher_annual",         label: "Extinguisher Annual" },
  { key: "sprinkler_annual_test",       label: "Sprinkler Annual Test" },
  { key: "fire_alarm_inspection",       label: "Fire Alarm Inspection" },
  { key: "exit_light_inspection",       label: "Exit Light Inspection" },
  { key: "full_fire_safety_inspection", label: "Full Fire Safety Inspection" },
  { key: "standpipe_test",             label: "Standpipe Test" },
  { key: "kitchen_hood_cleaning",      label: "Kitchen Hood Cleaning" },
  { key: "backflow_testing",           label: "Backflow Testing" },
  { key: "emergency_service",          label: "Emergency Service" },
  { key: "kitchen_suppression",        label: "Kitchen Suppression" },
  { key: "alarm_inspection",           label: "Alarm Inspection" },
];

export const list = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("serviceTypes").withIndex("by_order").order("asc").collect();
  },
});

export const listActive = query({
  args: {},
  handler: async (ctx) => {
    const all = await ctx.db.query("serviceTypes").withIndex("by_order").order("asc").collect();
    return all.filter((s: any) => s.isActive);
  },
});

export const seed = mutation({
  args: {},
  handler: async (ctx) => {
    const existing = await ctx.db.query("serviceTypes").collect();
    if (existing.length > 0) return existing.length;
    for (let i = 0; i < DEFAULT_SERVICE_TYPES.length; i++) {
      const { key, label } = DEFAULT_SERVICE_TYPES[i];
      await ctx.db.insert("serviceTypes", { key, label, order: i, isActive: true });
    }
    return DEFAULT_SERVICE_TYPES.length;
  },
});

export const create = mutation({
  args: {
    label: v.string(),
    description: v.optional(v.string()),
  },
  handler: async (ctx, { label, description }) => {
    const key = label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
    const existing = await ctx.db.query("serviceTypes").withIndex("by_key", q => q.eq("key", key)).first();
    if (existing) throw new Error("A service type with this key already exists");
    const all = await ctx.db.query("serviceTypes").collect();
    const order = all.length;
    return await ctx.db.insert("serviceTypes", { key, label, order, isActive: true, description });
  },
});

export const update = mutation({
  args: {
    id: v.id("serviceTypes"),
    label: v.optional(v.string()),
    isActive: v.optional(v.boolean()),
    description: v.optional(v.string()),
    order: v.optional(v.number()),
  },
  handler: async (ctx, { id, ...fields }) => {
    const patch: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(fields)) {
      if (v !== undefined) patch[k] = v;
    }
    await ctx.db.patch(id, patch);
  },
});

export const remove = mutation({
  args: { id: v.id("serviceTypes") },
  handler: async (ctx, { id }) => {
    await ctx.db.delete(id);
  },
});

export const reorder = mutation({
  args: { ids: v.array(v.id("serviceTypes")) },
  handler: async (ctx, { ids }) => {
    for (let i = 0; i < ids.length; i++) {
      await ctx.db.patch(ids[i], { order: i });
    }
  },
});
