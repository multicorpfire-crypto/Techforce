import { v } from "convex/values";
import { query, mutation } from "./_generated/server";

// NFPA-compliant default intervals per service type keyword
export const NFPA_DEFAULTS: Record<string, { intervalType: string; nfpaCode: string; label: string }> = {
  "suppression":          { intervalType: "biannual", nfpaCode: "NFPA 17A",  label: "Every 6 months" },
  "kitchen suppression":  { intervalType: "biannual", nfpaCode: "NFPA 17A",  label: "Every 6 months" },
  "hood suppression":     { intervalType: "biannual", nfpaCode: "NFPA 17A",  label: "Every 6 months" },
  "hood":                 { intervalType: "biannual", nfpaCode: "NFPA 17A",  label: "Every 6 months" },
  "extinguisher":         { intervalType: "annual",   nfpaCode: "NFPA 10",   label: "Annual" },
  "fire extinguisher":    { intervalType: "annual",   nfpaCode: "NFPA 10",   label: "Annual" },
  "sprinkler":            { intervalType: "annual",   nfpaCode: "NFPA 25",   label: "Annual" },
  "fire alarm":           { intervalType: "annual",   nfpaCode: "NFPA 72",   label: "Annual" },
  "alarm":                { intervalType: "annual",   nfpaCode: "NFPA 72",   label: "Annual" },
  "backflow":             { intervalType: "annual",   nfpaCode: "State/Local", label: "Annual" },
  "hood cleaning":        { intervalType: "quarterly", nfpaCode: "NFPA 96",  label: "Quarterly" },
  "emergency lighting":   { intervalType: "annual",   nfpaCode: "NFPA 101",  label: "Annual" },
  "exit light":           { intervalType: "annual",   nfpaCode: "NFPA 101",  label: "Annual" },
  "standpipe":            { intervalType: "annual",   nfpaCode: "NFPA 25",   label: "Annual" },
  "clean agent":          { intervalType: "biannual", nfpaCode: "NFPA 2001", label: "Every 6 months" },
};

export function getNfpaDefault(serviceType: string) {
  const lower = serviceType.toLowerCase();
  for (const [key, val] of Object.entries(NFPA_DEFAULTS)) {
    if (lower.includes(key)) return val;
  }
  return null;
}

function calcNextOccurrence(startDate: string, intervalType: string, customDays?: number): string {
  const d = new Date(startDate + "T12:00:00");
  switch (intervalType) {
    case "monthly":   d.setMonth(d.getMonth() + 1); break;
    case "quarterly": d.setMonth(d.getMonth() + 3); break;
    case "biannual":
    case "6months":   d.setMonth(d.getMonth() + 6); break;
    case "annual":
    case "1year":     d.setFullYear(d.getFullYear() + 1); break;
    case "custom":    if (customDays) d.setDate(d.getDate() + customDays); break;
  }
  return d.toISOString().slice(0, 10);
}

export const list = query({
  args: { organizationId: v.optional(v.id("organizations")) },
  handler: async (ctx, { organizationId }) => {
    if (!organizationId) return [];
    const schedules = await ctx.db.query("recurringSchedules")
      .withIndex("by_org", (q: any) => q.eq("organizationId", organizationId))
      .collect();
    const [customers, employees] = await Promise.all([
      ctx.db.query("customers").withIndex("by_org", (q: any) => q.eq("organizationId", organizationId)).collect(),
      ctx.db.query("employees").withIndex("by_org", (q: any) => q.eq("organizationId", organizationId)).collect(),
    ]);
    const custMap = Object.fromEntries(customers.map((c: any) => [c._id, c]));
    const empMap  = Object.fromEntries(employees.map((e: any) => [e._id, e]));
    return schedules.map((s: any) => ({
      ...s,
      customerName:  custMap[s.customerId]?.name ?? "Unknown",
      customerAddress: custMap[s.customerId]?.address ?? null,
      employeeName:  s.employeeId ? (empMap[s.employeeId]?.name ?? null) : null,
    }));
  },
});

// Returns schedules whose nextOccurrence is within the next `days` days
export const dueSoon = query({
  args: { days: v.optional(v.number()) },
  handler: async (ctx, { days = 30 }) => {
    const schedules = await ctx.db.query("recurringSchedules").collect();
    const customers = await ctx.db.query("customers").collect();
    const custMap   = Object.fromEntries(customers.map((c: any) => [c._id, c]));
    const today     = new Date();
    const horizon   = new Date(); horizon.setDate(horizon.getDate() + days);
    const todayStr  = today.toISOString().slice(0, 10);
    const horizonStr = horizon.toISOString().slice(0, 10);
    return schedules
      .filter((s: any) => s.status === "active" && s.nextOccurrence >= todayStr && s.nextOccurrence <= horizonStr)
      .map((s: any) => ({
        ...s,
        customerName: custMap[s.customerId]?.name ?? "Unknown",
        daysUntilDue: Math.ceil((new Date(s.nextOccurrence).getTime() - today.getTime()) / 86400000),
      }))
      .sort((a: any, b: any) => a.nextOccurrence.localeCompare(b.nextOccurrence));
  },
});

export const create = mutation({
  args: {
    customerId:       v.id("customers"),
    employeeId:       v.optional(v.id("employees")),
    serviceType:      v.string(),
    intervalType:     v.string(),
    customDays:       v.optional(v.number()),
    startDate:        v.string(),
    revenue:          v.optional(v.number()),
    notes:            v.optional(v.string()),
    autoSchedule:     v.optional(v.boolean()),
    promptDaysBefore: v.optional(v.number()),
    locationAddress:  v.optional(v.string()),
    nfpaCode:         v.optional(v.string()),
    organizationId:   v.optional(v.id("organizations")),
  },
  handler: async (ctx, args) => {
    if (!args.organizationId) throw new Error("organizationId is required");
    const nfpa = getNfpaDefault(args.serviceType);
    const nextOccurrence = calcNextOccurrence(args.startDate, args.intervalType, args.customDays);
    return await ctx.db.insert("recurringSchedules", {
      customerId:       args.customerId,
      employeeId:       args.employeeId,
      serviceType:      args.serviceType,
      intervalType:     args.intervalType,
      customDays:       args.customDays,
      startDate:        args.startDate,
      nextOccurrence,
      status:           "active",
      revenue:          args.revenue ?? 0,
      notes:            args.notes,
      autoSchedule:     args.autoSchedule ?? true,
      promptDaysBefore: args.promptDaysBefore ?? 14,
      locationAddress:  args.locationAddress,
      nfpaCode:         args.nfpaCode ?? nfpa?.nfpaCode,
      organizationId:   args.organizationId,
    });
  },
});

// Bulk-create recurring schedules from imported job rows.
// Looks up customers by name; skips rows where customer can't be found.
export const bulkCreateFromImport = mutation({
  args: {
    jobs: v.array(v.object({
      customerName:   v.string(),
      serviceType:    v.string(),
      scheduledDate:  v.optional(v.string()),
      revenue:        v.optional(v.number()),
      notes:          v.optional(v.string()),
      locationAddress: v.optional(v.string()),
    })),
    config: v.object({
      intervalType:     v.string(),
      customDays:       v.optional(v.number()),
      autoSchedule:     v.boolean(),
      promptDaysBefore: v.number(),
    }),
    organizationId: v.optional(v.id("organizations")),
  },
  handler: async (ctx, { jobs, config, organizationId }) => {
    const allCustomers = await ctx.db.query("customers").collect();
    const customers = allCustomers.filter((c: any) => c.organizationId === organizationId);
    const custByName = new Map(customers.map((c: any) => [c.name.toLowerCase().trim(), c._id]));

    const today = new Date().toISOString().slice(0, 10);
    let created = 0;
    let skipped = 0;

    for (const job of jobs) {
      const custId = custByName.get(job.customerName.toLowerCase().trim());
      if (!custId) { skipped++; continue; }

      const startDate = job.scheduledDate ?? today;
      const nfpa      = getNfpaDefault(job.serviceType);
      const nextOccurrence = calcNextOccurrence(startDate, config.intervalType, config.customDays);

      await ctx.db.insert("recurringSchedules", {
        customerId:       custId,
        serviceType:      job.serviceType,
        intervalType:     config.intervalType,
        customDays:       config.customDays,
        startDate,
        nextOccurrence,
        status:           "active",
        revenue:          job.revenue ?? 0,
        notes:            job.notes,
        autoSchedule:     config.autoSchedule,
        promptDaysBefore: config.promptDaysBefore,
        locationAddress:  job.locationAddress,
        nfpaCode:         nfpa?.nfpaCode,
        organizationId,
      });
      created++;
    }
    return { created, skipped };
  },
});

export const update = mutation({
  args: {
    id:               v.id("recurringSchedules"),
    employeeId:       v.optional(v.id("employees")),
    serviceType:      v.optional(v.string()),
    intervalType:     v.optional(v.string()),
    customDays:       v.optional(v.number()),
    revenue:          v.optional(v.number()),
    notes:            v.optional(v.string()),
    autoSchedule:     v.optional(v.boolean()),
    promptDaysBefore: v.optional(v.number()),
    locationAddress:  v.optional(v.string()),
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
  args: { id: v.id("recurringSchedules") },
  handler: async (ctx, { id }) => {
    await ctx.db.delete(id);
  },
});

export const pause = mutation({
  args: { id: v.id("recurringSchedules") },
  handler: async (ctx, { id }) => {
    await ctx.db.patch(id, { status: "paused" });
    return await ctx.db.get(id);
  },
});

export const resume = mutation({
  args: { id: v.id("recurringSchedules") },
  handler: async (ctx, { id }) => {
    await ctx.db.patch(id, { status: "active" });
    return await ctx.db.get(id);
  },
});

// Advance nextOccurrence to the next cycle (called after a job is completed)
export const advanceNext = mutation({
  args: { id: v.id("recurringSchedules") },
  handler: async (ctx, { id }) => {
    const s = await ctx.db.get(id);
    if (!s) throw new Error("Schedule not found");
    const next = calcNextOccurrence(s.nextOccurrence, s.intervalType, s.customDays ?? undefined);
    await ctx.db.patch(id, { nextOccurrence: next });
    return await ctx.db.get(id);
  },
});
