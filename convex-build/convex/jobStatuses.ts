import { v } from "convex/values";
import { query, mutation } from "./_generated/server";

const DEFAULTS = [
  { key: "pending",     label: "Pending",      color: "text-amber-700",  bgColor: "bg-amber-50",   borderColor: "border-amber-200",  isSystem: true,  order: 1,  description: "Job is awaiting assignment or start" },
  { key: "in_progress", label: "In Progress",  color: "text-blue-700",   bgColor: "bg-blue-50",    borderColor: "border-blue-200",   isSystem: true,  order: 2,  description: "Technician is actively on this job" },
  { key: "completed",   label: "Completed",    color: "text-green-700",  bgColor: "bg-green-50",   borderColor: "border-green-200",  isSystem: true,  order: 3,  description: "Job has been completed" },
  { key: "return",      label: "Return Visit", color: "text-red-700",    bgColor: "bg-red-50",     borderColor: "border-red-200",    isSystem: true,  order: 4,  description: "Technician needs to return to finish" },
  { key: "will_return", label: "Will Return",  color: "text-orange-700", bgColor: "bg-orange-50",  borderColor: "border-orange-200", isSystem: true,  order: 5,  description: "Customer confirmed tech will return" },
  { key: "reschedule",  label: "Reschedule",   color: "text-purple-700", bgColor: "bg-purple-50",  borderColor: "border-purple-200", isSystem: true,  order: 6,  description: "Job needs to be rescheduled" },
  { key: "emergency",   label: "Emergency",    color: "text-red-800",    bgColor: "bg-red-100",    borderColor: "border-red-400",    isSystem: false, order: 7,  description: "Urgent — requires immediate response" },
  { key: "drop_off",    label: "Drop Off",     color: "text-teal-700",   bgColor: "bg-teal-50",    borderColor: "border-teal-200",   isSystem: false, order: 8,  description: "Equipment drop-off only" },
  { key: "private_job", label: "Private Job",  color: "text-indigo-700", bgColor: "bg-indigo-50",  borderColor: "border-indigo-200", isSystem: false, order: 9,  description: "Private or off-book job" },
];

export const list = query({
  args: {},
  handler: async (ctx) => {
    const statuses = await ctx.db.query("jobStatuses").withIndex("by_order").collect();
    return statuses.filter((s: any) => s.isActive);
  },
});

export const listAll = query({
  args: {},
  handler: async (ctx) => {
    return ctx.db.query("jobStatuses").withIndex("by_order").collect();
  },
});

export const seed = mutation({
  args: {},
  handler: async (ctx) => {
    const existing = await ctx.db.query("jobStatuses").collect();
    if (existing.length > 0) return { seeded: false };
    for (const s of DEFAULTS) {
      await ctx.db.insert("jobStatuses", { ...s, isActive: true });
    }
    return { seeded: true };
  },
});

export const create = mutation({
  args: {
    key: v.string(),
    label: v.string(),
    color: v.string(),
    bgColor: v.string(),
    borderColor: v.string(),
    description: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db.query("jobStatuses").withIndex("by_key", q => q.eq("key", args.key)).first();
    if (existing) throw new Error(`Status key "${args.key}" already exists`);
    const all = await ctx.db.query("jobStatuses").withIndex("by_order").collect();
    const maxOrder = all.reduce((m: number, s: any) => Math.max(m, s.order), 0);
    return ctx.db.insert("jobStatuses", {
      ...args,
      isSystem: false,
      isActive: true,
      order: maxOrder + 1,
    });
  },
});

export const update = mutation({
  args: {
    id: v.id("jobStatuses"),
    label: v.optional(v.string()),
    color: v.optional(v.string()),
    bgColor: v.optional(v.string()),
    borderColor: v.optional(v.string()),
    description: v.optional(v.string()),
    isActive: v.optional(v.boolean()),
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
  args: { id: v.id("jobStatuses") },
  handler: async (ctx, { id }) => {
    const s = await ctx.db.get(id);
    if (!s) throw new Error("Status not found");
    if ((s as any).isSystem) throw new Error("Cannot delete a system status");
    await ctx.db.delete(id);
  },
});
