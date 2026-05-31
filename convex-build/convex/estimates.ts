import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const list = query({
  args: {
    status: v.optional(v.string()),
    organizationId: v.optional(v.id("organizations")),
  },
  handler: async (ctx, { status, organizationId }) => {
    if (organizationId) {
      let all = await ctx.db.query("estimates").withIndex("by_org", q => q.eq("organizationId", organizationId)).collect();
      if (status) all = all.filter((e: any) => e.status === status);
      return all.sort((a: any, b: any) => b._creationTime - a._creationTime);
    }
    const all = status
      ? await ctx.db.query("estimates").withIndex("by_status", q => q.eq("status", status)).collect()
      : await ctx.db.query("estimates").order("desc").collect();
    return all;
  },
});

export const get = query({
  args: { id: v.id("estimates") },
  handler: async (ctx, { id }) => ctx.db.get(id),
});

export const create = mutation({
  args: {
    customerId: v.id("customers"),
    customerName: v.string(),
    contactName: v.optional(v.string()),
    locationId: v.optional(v.id("customerLocations")),
    locationName: v.optional(v.string()),
    locationAddress: v.optional(v.string()),
    sfEstimateId: v.optional(v.string()),
    assignedToId: v.optional(v.id("employees")),
    assignedToName: v.optional(v.string()),
    lineItems: v.array(v.object({
      id: v.string(),
      service: v.string(),
      description: v.string(),
      qty: v.number(),
      unitPrice: v.number(),
    })),
    notes: v.optional(v.string()),
    taxPct: v.number(),
    validUntil: v.optional(v.string()),
    organizationId: v.optional(v.id("organizations")),
  },
  handler: async (ctx, args) => {
    return ctx.db.insert("estimates", { ...args, status: "draft" });
  },
});

export const update = mutation({
  args: {
    id: v.id("estimates"),
    customerId: v.optional(v.id("customers")),
    customerName: v.optional(v.string()),
    contactName: v.optional(v.string()),
    locationId: v.optional(v.id("customerLocations")),
    locationName: v.optional(v.string()),
    locationAddress: v.optional(v.string()),
    assignedToId: v.optional(v.id("employees")),
    assignedToName: v.optional(v.string()),
    lineItems: v.optional(v.array(v.object({
      id: v.string(),
      service: v.string(),
      description: v.string(),
      qty: v.number(),
      unitPrice: v.number(),
    }))),
    notes: v.optional(v.string()),
    taxPct: v.optional(v.number()),
    validUntil: v.optional(v.string()),
  },
  handler: async (ctx, { id, ...patch }) => {
    await ctx.db.patch(id, patch);
  },
});

export const updateStatus = mutation({
  args: {
    id: v.id("estimates"),
    status: v.string(),
    sentDate: v.optional(v.string()),
    acceptedDate: v.optional(v.string()),
    convertedJobId: v.optional(v.id("jobs")),
  },
  handler: async (ctx, { id, status, sentDate, acceptedDate, convertedJobId }) => {
    const patch: Record<string, unknown> = { status };
    if (sentDate !== undefined) patch.sentDate = sentDate;
    if (acceptedDate !== undefined) patch.acceptedDate = acceptedDate;
    if (convertedJobId !== undefined) patch.convertedJobId = convertedJobId;
    await ctx.db.patch(id, patch);
  },
});

export const remove = mutation({
  args: { id: v.id("estimates") },
  handler: async (ctx, { id }) => {
    await ctx.db.delete(id);
  },
});
