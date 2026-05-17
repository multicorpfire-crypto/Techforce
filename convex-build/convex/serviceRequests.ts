import { v } from "convex/values";
import { query, mutation } from "./_generated/server";

export const list = query({
  args: { customerId: v.optional(v.id("customers")), status: v.optional(v.string()) },
  handler: async (ctx, { customerId, status }) => {
    let reqs;
    if (customerId) {
      reqs = await ctx.db.query("serviceRequests").withIndex("by_customer", (q) => q.eq("customerId", customerId)).collect();
      if (status) reqs = reqs.filter((r: any) => r.status === status);
    } else {
      reqs = await ctx.db.query("serviceRequests").order("desc").take(500);
      if (status) reqs = (reqs as any[]).filter((r: any) => r.status === status);
    }
    const customers = await ctx.db.query("customers").collect();
    const custMap = Object.fromEntries(customers.map((c: any) => [c._id, c]));
    return (reqs as any[]).map((r: any) => ({ ...r, customerName: custMap[r.customerId]?.name ?? "Unknown" }));
  },
});

export const create = mutation({
  args: {
    customerId: v.id("customers"),
    serviceType: v.string(),
    urgency: v.optional(v.string()),
    description: v.optional(v.string()),
    locationName: v.optional(v.string()),
    preferredDate: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("serviceRequests", {
      customerId: args.customerId,
      serviceType: args.serviceType,
      urgency: args.urgency ?? "normal",
      description: args.description,
      locationName: args.locationName,
      preferredDate: args.preferredDate,
      status: "pending",
    });
  },
});

export const update = mutation({
  args: {
    id: v.id("serviceRequests"),
    status: v.optional(v.string()),
    fulfilledJobId: v.optional(v.id("jobs")),
    managerNote: v.optional(v.string()),
    locationName: v.optional(v.string()),
    preferredDate: v.optional(v.string()),
  },
  handler: async (ctx, { id, ...fields }) => {
    const patch: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(fields)) {
      if (val !== undefined) patch[k] = val;
    }
    await ctx.db.patch(id, patch);
    return await ctx.db.get(id);
  },
});

export const cancel = mutation({
  args: { id: v.id("serviceRequests") },
  handler: async (ctx, { id }) => {
    const req = await ctx.db.get(id);
    if (!req) throw new Error("Request not found");
    if (req.status !== "pending") throw new Error("Only pending requests can be cancelled");
    await ctx.db.patch(id, { status: "cancelled" });
  },
});
