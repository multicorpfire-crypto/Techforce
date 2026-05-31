import { v } from "convex/values";
import { query, mutation } from "./_generated/server";

export const list = query({
  args: {
    customerId:     v.optional(v.id("customers")),
    status:         v.optional(v.string()),
    organizationId: v.optional(v.id("organizations")),
  },
  handler: async (ctx, { customerId, status, organizationId }) => {
    let reqs: any[];
    if (customerId) {
      reqs = await ctx.db.query("serviceRequests").withIndex("by_customer", q => q.eq("customerId", customerId)).collect();
      if (status) reqs = reqs.filter(r => r.status === status);
    } else {
      reqs = await ctx.db.query("serviceRequests").order("desc").take(500) as any[];
      if (status) reqs = reqs.filter(r => r.status === status);
    }

    if (organizationId !== undefined) {
      reqs = organizationId
        ? reqs.filter(r => r.organizationId === organizationId)
        : reqs.filter(r => !r.organizationId);
    }

    const customers = await ctx.db.query("customers").collect();
    const custMap = Object.fromEntries(customers.map(c => [String(c._id), c]));
    return reqs.map(r => ({ ...r, customerName: custMap[String(r.customerId)]?.name ?? "Unknown" }));
  },
});

export const create = mutation({
  args: {
    customerId:     v.id("customers"),
    serviceType:    v.string(),
    description:    v.optional(v.string()),
    urgency:        v.optional(v.string()),
    priority:       v.optional(v.string()),
    locationName:   v.optional(v.string()),
    preferredDate:  v.optional(v.string()),
    contactName:    v.optional(v.string()),
    contactPhone:   v.optional(v.string()),
    organizationId: v.optional(v.id("organizations")),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("serviceRequests", {
      customerId:     args.customerId,
      serviceType:    args.serviceType,
      urgency:        args.urgency ?? args.priority ?? "normal",
      description:    args.description,
      locationName:   args.locationName,
      preferredDate:  args.preferredDate,
      contactName:    args.contactName,
      contactPhone:   args.contactPhone,
      status:         "pending",
      organizationId: args.organizationId,
    });
  },
});

export const update = mutation({
  args: {
    id:             v.id("serviceRequests"),
    status:         v.optional(v.string()),
    fulfilledJobId: v.optional(v.id("jobs")),
    managerNote:    v.optional(v.string()),
    locationName:   v.optional(v.string()),
    preferredDate:  v.optional(v.string()),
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
