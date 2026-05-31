import { v } from "convex/values";
import { query, mutation } from "./_generated/server";

export const list = query({
  args: { organizationId: v.optional(v.id("organizations")) },
  handler: async (ctx, { organizationId }) => {
    const all = await ctx.db.query("openJobs").collect();
    const openJobs = organizationId !== undefined
      ? all.filter((j: any) => j.organizationId === organizationId)
      : all.filter((j: any) => !j.organizationId);
    const employees = await ctx.db.query("employees").collect();
    const customers = await ctx.db.query("customers").collect();
    const empMap = Object.fromEntries(employees.map((e: any) => [e._id, e]));
    const custMap = Object.fromEntries(customers.map((c: any) => [c._id, c]));
    return openJobs.map((oj: any) => ({
      ...oj,
      assignedEmployeeName: oj.assignedEmployeeId ? (empMap[oj.assignedEmployeeId]?.name ?? null) : null,
      coTechnicianNames: (oj.coTechnicianIds ?? []).map((id: string) => empMap[id]?.name ?? "Unknown"),
      customerName: oj.customerId ? (custMap[oj.customerId]?.name ?? null) : null,
    }));
  },
});

export const create = mutation({
  args: {
    title: v.string(),
    clientName: v.string(),
    clientAddress: v.optional(v.string()),
    zipCode: v.optional(v.string()),
    certRequired: v.optional(v.string()),
    priority: v.optional(v.string()),
    customerId: v.optional(v.id("customers")),
    notes:          v.optional(v.string()),
    organizationId: v.optional(v.id("organizations")),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("openJobs", {
      title:         args.title,
      clientName:    args.clientName,
      clientAddress: args.clientAddress,
      zipCode:       args.zipCode,
      certRequired:  args.certRequired ?? "any",
      priority:      args.priority ?? "medium",
      customerId:    args.customerId,
      notes:         args.notes,
      organizationId: args.organizationId,
    });
  },
});

export const update = mutation({
  args: {
    id: v.id("openJobs"),
    title: v.optional(v.string()),
    clientName: v.optional(v.string()),
    clientAddress: v.optional(v.string()),
    zipCode: v.optional(v.string()),
    certRequired: v.optional(v.string()),
    priority: v.optional(v.string()),
    customerId: v.optional(v.id("customers")),
    assignedEmployeeId: v.optional(v.id("employees")),
    notes: v.optional(v.string()),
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
  args: { id: v.id("openJobs") },
  handler: async (ctx, { id }) => {
    await ctx.db.delete(id);
  },
});

// Auto-assign: match open jobs to eligible employees by cert + shop day availability
export const autoAssign = mutation({
  args: {},
  handler: async (ctx) => {
    const [openJobs, employees] = await Promise.all([
      ctx.db.query("openJobs").collect(),
      ctx.db.query("employees").collect(),
    ]);
    let assigned = 0;
    // Track remaining shop days per employee so we don't over-allocate in one pass
    const shopDaysLeft: Record<string, number> = {};
    for (const e of employees) {
      shopDaysLeft[String(e._id)] = Math.max(0, (e.allowedShopDays ?? 0) - (e.shopDaysUsedYtd ?? 0));
    }
    const assignments: Array<{
      jobId: string; jobTitle: string;
      employeeId: string; employeeName: string;
      certRequired: string; priority: string; reason: string;
    }> = [];
    for (const oj of openJobs) {
      if (oj.assignedEmployeeId) continue;
      const certRequired = (oj as any).certRequired ?? "any";
      const priority     = (oj as any).priority ?? "medium";
      const eligible = employees.filter((e: any) => {
        if (!e.isActive) return false;
        if (shopDaysLeft[String(e._id)] <= 0) return false;
        if (certRequired === "any") return true;
        return (e.certifications ?? []).includes(certRequired);
      });
      if (eligible.length === 0) continue;
      // Prefer the employee with the most remaining shop days (load balancing)
      const sorted = [...eligible].sort((a, b) =>
        (shopDaysLeft[String(b._id)] ?? 0) - (shopDaysLeft[String(a._id)] ?? 0),
      );
      const pick = sorted[0];
      await ctx.db.patch(oj._id, { assignedEmployeeId: pick._id });
      shopDaysLeft[String(pick._id)] = Math.max(0, (shopDaysLeft[String(pick._id)] ?? 1) - 1);
      assigned++;
      // Build human-readable reasoning from actual assignment factors
      const reasons: string[] = [];
      if (certRequired !== "any") reasons.push(`Certified for ${certRequired}`);
      if (sorted.length === 1) reasons.push("Only qualified technician available");
      else if (shopDaysLeft[String(pick._id)] >= sorted.at(-1)! ? (shopDaysLeft[String(sorted.at(-1)!._id)] ?? 0) : 0)
        reasons.push(`Most available shop days (${(shopDaysLeft[String(pick._id)] ?? 0) + 1} remaining)`);
      if (priority === "urgent" || priority === "high") reasons.push(`High-priority job fast-tracked`);
      if (reasons.length === 0) reasons.push("Best availability match");
      assignments.push({
        jobId:        String(oj._id),
        jobTitle:     (oj as any).title ?? (oj as any).clientName ?? "Job",
        employeeId:   String(pick._id),
        employeeName: (pick as any).name ?? "Technician",
        certRequired,
        priority,
        reason:       reasons.join(" · "),
      });
    }
    return { assigned, assignments };
  },
});

// Emergency assign: give all unassigned open jobs to one employee
export const emergencyAssign = mutation({
  args: { employeeId: v.id("employees") },
  handler: async (ctx, { employeeId }) => {
    const openJobs = await ctx.db.query("openJobs").collect();
    let assigned = 0;
    for (const oj of openJobs) {
      if (!oj.assignedEmployeeId) {
        await ctx.db.patch(oj._id, { assignedEmployeeId: employeeId });
        assigned++;
      }
    }
    return { assigned };
  },
});

// Fill shop days: assign jobs up to each tech's remaining shop day allowance
export const fillShopDays = mutation({
  args: {},
  handler: async (ctx) => {
    const [openJobs, employees] = await Promise.all([
      ctx.db.query("openJobs").collect(),
      ctx.db.query("employees").collect(),
    ]);
    const unassigned = openJobs.filter((oj: any) => !oj.assignedEmployeeId);
    let assigned = 0;
    let jobIndex = 0;
    for (const emp of employees) {
      if (!emp.isActive) continue;
      const remaining = emp.allowedShopDays - emp.shopDaysUsedYtd;
      for (let i = 0; i < remaining && jobIndex < unassigned.length; i++, jobIndex++) {
        await ctx.db.patch(unassigned[jobIndex]._id, { assignedEmployeeId: emp._id });
        assigned++;
      }
    }
    return { assigned };
  },
});

// Bulk-create open jobs from imported rows (no FK resolution needed — uses names)
export const bulkCreate = mutation({
  args: {
    jobs: v.array(v.object({
      title:        v.string(),
      clientName:   v.string(),
      clientAddress: v.optional(v.string()),
      zipCode:      v.optional(v.string()),
      certRequired: v.optional(v.string()),
      priority:     v.optional(v.string()),
      notes:        v.optional(v.string()),
    })),
    organizationId: v.optional(v.id("organizations")),
  },
  handler: async (ctx, { jobs, organizationId }) => {
    // Try to link customer IDs by name — scoped to this org
    const allCustomers = await ctx.db.query("customers").collect();
    const customers = organizationId !== undefined
      ? allCustomers.filter((c: any) => c.organizationId === organizationId)
      : allCustomers.filter((c: any) => !c.organizationId);
    const custByName = new Map(customers.map((c: any) => [c.name.toLowerCase().trim(), c._id]));
    let created = 0;
    for (const job of jobs) {
      const custId = custByName.get(job.clientName.toLowerCase().trim());
      await ctx.db.insert("openJobs", {
        title:         job.title,
        clientName:    job.clientName,
        clientAddress: job.clientAddress,
        zipCode:       job.zipCode,
        certRequired:  job.certRequired ?? "any",
        priority:      job.priority ?? "medium",
        customerId:    custId,
        notes:         job.notes,
        organizationId,
      });
      created++;
    }
    return { created };
  },
});

export const search = query({
  args: {
    customerId:  v.optional(v.id("customers")),
    serviceType: v.optional(v.string()),
    zipCode:     v.optional(v.string()),
    dueMonth:    v.optional(v.string()),
    titleSearch: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    let openJobs = await ctx.db.query("openJobs").collect();
    const employees = await ctx.db.query("employees").collect();
    const customers = await ctx.db.query("customers").collect();
    const empMap    = Object.fromEntries(employees.map((e: any) => [e._id, e]));
    const custMap   = Object.fromEntries(customers.map((c: any) => [c._id, c]));

    if (args.customerId)  openJobs = openJobs.filter((j: any) => j.customerId === args.customerId);
    if (args.zipCode)     openJobs = openJobs.filter((j: any) => (j.zipCode ?? "").includes(args.zipCode!) || (j.clientAddress ?? "").includes(args.zipCode!));
    if (args.serviceType) openJobs = openJobs.filter((j: any) => j.title.toLowerCase().includes(args.serviceType!.toLowerCase()));
    if (args.titleSearch) {
      const q = args.titleSearch.toLowerCase();
      openJobs = openJobs.filter((j: any) =>
        j.title.toLowerCase().includes(q) ||
        (j.clientName ?? "").toLowerCase().includes(q) ||
        (j.clientAddress ?? "").toLowerCase().includes(q)
      );
    }

    return openJobs.map((oj: any) => ({
      ...oj,
      assignedEmployeeName: oj.assignedEmployeeId ? (empMap[oj.assignedEmployeeId]?.name ?? null) : null,
      coTechnicianNames: (oj.coTechnicianIds ?? []).map((id: string) => empMap[id]?.name ?? "Unknown"),
      customerName: oj.customerId ? (custMap[oj.customerId]?.name ?? null) : null,
    }));
  },
});
