import { v } from "convex/values";
import { query, mutation } from "./_generated/server";

export const list = query({
  args: { organizationId: v.optional(v.id("organizations")) },
  handler: async (ctx, { organizationId }) => {
    const all = await ctx.db.query("employees").collect();
    if (organizationId !== undefined) {
      return all.filter((e: any) => e.organizationId === organizationId);
    }
    return all.filter((e: any) => !e.organizationId);
  },
});

export const get = query({
  args: { id: v.id("employees") },
  handler: async (ctx, { id }) => {
    return await ctx.db.get(id);
  },
});

export const create = mutation({
  args: {
    name:                v.string(),
    role:                v.string(),
    salary:              v.number(),
    billableRate:        v.number(),
    homeZip:             v.string(),
    certifications:      v.array(v.string()),
    allowedShopDays:     v.number(),
    shopDaysUsedYtd:     v.optional(v.number()),
    allowedTrainingDays: v.optional(v.number()),
    trainingDaysUsedYtd: v.optional(v.number()),
    utilizationPct:      v.optional(v.number()),
    isActive:            v.optional(v.boolean()),
    hourlyRate:          v.optional(v.number()),
    hoursPerDay:         v.optional(v.number()),
    organizationId:      v.optional(v.id("organizations")),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("employees", {
      name:                args.name,
      role:                args.role,
      salary:              args.salary,
      billableRate:        args.billableRate,
      homeZip:             args.homeZip,
      certifications:      args.certifications,
      allowedShopDays:     args.allowedShopDays,
      shopDaysUsedYtd:     args.shopDaysUsedYtd     ?? 0,
      allowedTrainingDays: args.allowedTrainingDays ?? 3,
      trainingDaysUsedYtd: args.trainingDaysUsedYtd ?? 0,
      utilizationPct:      args.utilizationPct      ?? 0,
      isActive:            args.isActive             ?? true,
      hourlyRate:          args.hourlyRate,
      hoursPerDay:         args.hoursPerDay          ?? 8,
      organizationId:      args.organizationId,
    });
  },
});

export const update = mutation({
  args: {
    id:                  v.id("employees"),
    name:                v.optional(v.string()),
    role:                v.optional(v.string()),
    salary:              v.optional(v.number()),
    billableRate:        v.optional(v.number()),
    homeZip:             v.optional(v.string()),
    certifications:      v.optional(v.array(v.string())),
    allowedShopDays:     v.optional(v.number()),
    shopDaysUsedYtd:     v.optional(v.number()),
    allowedTrainingDays: v.optional(v.number()),
    trainingDaysUsedYtd: v.optional(v.number()),
    utilizationPct:      v.optional(v.number()),
    isActive:            v.optional(v.boolean()),
    hourlyRate:          v.optional(v.number()),
    hoursPerDay:         v.optional(v.number()),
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

export const remove = mutation({
  args: { id: v.id("employees") },
  handler: async (ctx, { id }) => {
    await ctx.db.delete(id);
  },
});

export const getSchedule = query({
  args: { id: v.id("employees"), date: v.optional(v.string()) },
  handler: async (ctx, { id, date }) => {
    const emp  = await ctx.db.get(id);
    const jobs = await ctx.db
      .query("jobs")
      .withIndex("by_employee", q => q.eq("employeeId", id))
      .collect();
    const filtered = date ? jobs.filter(j => j.scheduledDate === date) : jobs;

    // Only join customers from the same org — prevents cross-org data joins
    const allCustomers = await ctx.db.query("customers").collect();
    const orgCustomers = emp?.organizationId
      ? allCustomers.filter((c: any) => c.organizationId === emp.organizationId)
      : allCustomers.filter((c: any) => !c.organizationId);
    const custMap = Object.fromEntries(orgCustomers.map(c => [String(c._id), c]));

    return filtered.map(j => ({
      ...j,
      customerName:    custMap[String(j.customerId)]?.name    ?? "Unknown",
      customerAddress: custMap[String(j.customerId)]?.address ?? "",
    }));
  },
});
