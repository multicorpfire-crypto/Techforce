import { v } from "convex/values";
import { query, mutation } from "./_generated/server";
import { api } from "./_generated/api";

async function enrichJob(ctx: any, job: any) {
  const customer = await ctx.db.get(job.customerId);
  let employeeName: string | null = null;
  if (job.employeeId) {
    const emp = await ctx.db.get(job.employeeId);
    employeeName = emp?.name ?? null;
  }
  // Resolve additional technician names
  let additionalTechnicianNames: string[] = [];
  if (job.additionalEmployeeIds && job.additionalEmployeeIds.length > 0) {
    const names = await Promise.all(
      job.additionalEmployeeIds.map(async (eid: any) => {
        const emp = await ctx.db.get(eid);
        return emp?.name ?? null;
      })
    );
    additionalTechnicianNames = names.filter(Boolean) as string[];
  }
  return {
    ...job,
    customerName: customer?.name ?? "Unknown",
    customerAddress: customer?.address ?? "",
    customerContactName: customer?.contactName ?? "",
    customerContactPhone: customer?.contactPhone ?? "",
    customerContactEmail: customer?.contactEmail ?? "",
    employeeName,
    additionalTechnicianNames,
  };
}

export const list = query({
  args: {
    status:         v.optional(v.string()),
    employeeId:     v.optional(v.id("employees")),
    date:           v.optional(v.string()),
    organizationId: v.optional(v.id("organizations")),
  },
  handler: async (ctx, args) => {
    // Use indexes for single-field filters to avoid full table scans
    let jobs: any[];
    if (args.status && !args.employeeId && !args.date) {
      jobs = await ctx.db.query("jobs").withIndex("by_status", (q) => q.eq("status", args.status!)).collect();
    } else if (args.employeeId && !args.status && !args.date) {
      jobs = await ctx.db.query("jobs").withIndex("by_employee", (q) => q.eq("employeeId", args.employeeId!)).collect();
    } else if (args.date && !args.status && !args.employeeId) {
      jobs = await ctx.db.query("jobs").withIndex("by_date", (q) => q.eq("scheduledDate", args.date!)).collect();
    } else if (args.employeeId) {
      // employeeId + optional status/date: use employee index, filter remainder in memory
      jobs = await ctx.db.query("jobs").withIndex("by_employee", (q) => q.eq("employeeId", args.employeeId!)).collect();
      if (args.status) jobs = jobs.filter((j: any) => j.status === args.status);
      if (args.date) jobs = jobs.filter((j: any) => j.scheduledDate === args.date);
    } else {
      // No usable single index — bounded scan (prevents unbounded reads as data grows)
      jobs = await ctx.db.query("jobs").order("desc").take(500);
      if (args.status) jobs = jobs.filter((j: any) => j.status === args.status);
      if (args.date) jobs = jobs.filter((j: any) => j.scheduledDate === args.date);
    }
    if (args.organizationId !== undefined) {
      jobs = jobs.filter((j: any) => j.organizationId === args.organizationId);
    } else {
      jobs = jobs.filter((j: any) => !(j as any).organizationId);
    }
    const customers = await ctx.db.query("customers").collect();
    const employees = await ctx.db.query("employees").collect();
    const custMap = Object.fromEntries(customers.map((c: any) => [c._id, c]));
    const empMap = Object.fromEntries(employees.map((e: any) => [e._id, e]));
    return jobs.map((j: any) => {
      const additionalTechnicianNames = (j.additionalEmployeeIds ?? [])
        .map((eid: any) => empMap[eid]?.name ?? null)
        .filter(Boolean);
      return {
        ...j,
        customerName: custMap[j.customerId]?.name ?? "Unknown",
        customerAddress: custMap[j.customerId]?.address ?? "",
        customerContactName: custMap[j.customerId]?.contactName ?? "",
        customerContactPhone: custMap[j.customerId]?.contactPhone ?? "",
        customerContactEmail: custMap[j.customerId]?.contactEmail ?? "",
        employeeName: j.employeeId ? (empMap[j.employeeId]?.name ?? null) : null,
        additionalTechnicianNames,
        revenue: Number(j.revenue) || Number(j.amount) || 0,
      };
    });
  },
});

export const get = query({
  args: { id: v.id("jobs") },
  handler: async (ctx, { id }) => {
    const job = await ctx.db.get(id);
    if (!job) return null;
    return await enrichJob(ctx, job);
  },
});

export const listReturns = query({
  args: { organizationId: v.optional(v.id("organizations")) },
  handler: async (ctx, { organizationId }) => {
    const [returnJobs, willReturnJobs] = await Promise.all([
      ctx.db.query("jobs").withIndex("by_status", (q) => q.eq("status", "return")).collect(),
      ctx.db.query("jobs").withIndex("by_status", (q) => q.eq("status", "will_return")).collect(),
    ]);
    let returns = [...returnJobs, ...willReturnJobs];
    if (organizationId !== undefined) {
      returns = returns.filter((j: any) => j.organizationId === organizationId);
    } else {
      returns = returns.filter((j: any) => !j.organizationId);
    }
    const customers = await ctx.db.query("customers").collect();
    const employees = await ctx.db.query("employees").collect();
    const custMap = Object.fromEntries(customers.map((c: any) => [c._id, c]));
    const empMap = Object.fromEntries(employees.map((e: any) => [e._id, e]));
    return returns.map((j: any) => ({
      ...j,
      customerName: custMap[j.customerId]?.name ?? "Unknown",
      customerAddress: custMap[j.customerId]?.address ?? "",
      employeeName: j.employeeId ? (empMap[j.employeeId]?.name ?? null) : null,
    }));
  },
});

export const listReschedules = query({
  args: { organizationId: v.optional(v.id("organizations")) },
  handler: async (ctx, { organizationId }) => {
    let reschedules = await ctx.db.query("jobs").withIndex("by_status", (q) => q.eq("status", "reschedule")).collect();
    if (organizationId !== undefined) {
      reschedules = reschedules.filter((j: any) => j.organizationId === organizationId);
    } else {
      reschedules = reschedules.filter((j: any) => !j.organizationId);
    }
    const customers = await ctx.db.query("customers").collect();
    const employees = await ctx.db.query("employees").collect();
    const custMap = Object.fromEntries(customers.map((c: any) => [c._id, c]));
    const empMap = Object.fromEntries(employees.map((e: any) => [e._id, e]));
    return reschedules.map((j: any) => ({
      ...j,
      customerName: custMap[j.customerId]?.name ?? "Unknown",
      customerAddress: custMap[j.customerId]?.address ?? "",
      employeeName: j.employeeId ? (empMap[j.employeeId]?.name ?? null) : null,
    }));
  },
});

export const create = mutation({
  args: {
    customerId: v.id("customers"),
    employeeId: v.optional(v.id("employees")),
    additionalEmployeeIds: v.optional(v.array(v.id("employees"))),
    locationId: v.optional(v.id("customerLocations")),
    locationName: v.optional(v.string()),
    serviceType: v.string(),
    status: v.optional(v.string()),
    priority: v.optional(v.string()),
    scheduledDate: v.optional(v.string()),
    dueDate: v.optional(v.string()),
    scheduledTime: v.optional(v.string()),
    revenue: v.optional(v.number()),
    quantity: v.optional(v.number()),
    notes: v.optional(v.string()),
    certificationRequired: v.optional(v.string()),
    organizationId:        v.optional(v.id("organizations")),
    jobName:               v.optional(v.string()),
    recurringFrequency:    v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // Try to get revenue from customer pricing if not provided
    let revenue = args.revenue ?? 0;
    if (!args.revenue) {
      const pricing = await ctx.db.query("customerPricing").withIndex("by_customer", (q: any) => q.eq("customerId", args.customerId)).collect();
      const match = pricing.find((p: any) => p.serviceType === args.serviceType);
      if (match) revenue = match.customerRate;
    }
    const newId = await ctx.db.insert("jobs", {
      customerId: args.customerId,
      employeeId: args.employeeId,
      locationId: args.locationId,
      locationName: args.locationName,
      serviceType: args.serviceType,
      status: args.status ?? "pending",
      priority: args.priority ?? "medium",
      scheduledDate: args.scheduledDate,
      dueDate: args.dueDate,
      scheduledTime: args.scheduledTime,
      revenue,
      quantity: args.quantity ?? 1,
      notes: args.notes,
      requiresFollowUp: false,
      followUpConfirmed: false,
      certificationRequired: args.certificationRequired ?? "any",
      organizationId:        args.organizationId,
      jobName:               args.jobName,
      recurringFrequency:    args.recurringFrequency,
    });

    // Fire outbound webhook asynchronously
    await ctx.scheduler.runAfter(0, api.webhooksNode.dispatch, {
      event:   "job.created",
      payload: JSON.stringify({
        id:          String(newId),
        customerId:  String(args.customerId),
        serviceType: args.serviceType,
        status:      args.status ?? "pending",
        priority:    args.priority ?? "medium",
        revenue,
        scheduledDate: args.scheduledDate ?? null,
        employeeId:  args.employeeId ? String(args.employeeId) : null,
      }),
    });

    await ctx.scheduler.runAfter(0, api.activityFeed.add, {
      type:           "job",
      description:    `New job created: ${args.serviceType.replace(/_/g, " ")}`,
      entityId:       String(newId),
      entityType:     "job",
      organizationId: args.organizationId,
    });

    return newId;
  },
});

export const update = mutation({
  args: {
    id: v.id("jobs"),
    employeeId: v.optional(v.id("employees")),
    additionalEmployeeIds: v.optional(v.array(v.id("employees"))),
    customerId: v.optional(v.id("customers")),
    locationId: v.optional(v.id("customerLocations")),
    locationName: v.optional(v.string()),
    serviceType: v.optional(v.string()),
    status: v.optional(v.string()),
    priority: v.optional(v.string()),
    scheduledDate: v.optional(v.string()),
    dueDate: v.optional(v.string()),
    scheduledTime: v.optional(v.string()),
    revenue: v.optional(v.number()),
    quantity: v.optional(v.number()),
    notes: v.optional(v.string()),
    nonComplianceReason: v.optional(v.string()),
    requiresFollowUp: v.optional(v.boolean()),
    followUpConfirmed: v.optional(v.boolean()),
    returnReason: v.optional(v.string()),
    rescheduleReason: v.optional(v.string()),
    jobName: v.optional(v.string()),
    recurringFrequency: v.optional(v.string()),
  },
  handler: async (ctx, { id, ...fields }) => {
    const job = await ctx.db.get(id);
    if (!job) throw new Error("Job not found");

    const patch: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(fields)) {
      if (val !== undefined) patch[k] = val;
    }

    const wasCompleted = job.status === "completed";
    const isNowCompleted = fields.status === "completed" && !wasCompleted;

    // Auto-create invoice when completing
    if (isNowCompleted) {
      const customer = await ctx.db.get(job.customerId);
      const effectiveRevenue = fields.revenue ?? job.revenue ?? 0;
      if (customer && effectiveRevenue > 0) {
        const now = new Date();
        const num = `MC-${now.getFullYear()}-${String(Math.floor(Math.random() * 9000) + 1000).padStart(4, "0")}`;
        await ctx.db.insert("invoices", {
          invoiceNumber: num,
          customerId:    job.customerId,
          jobId:         id,
          techId:        fields.employeeId ?? job.employeeId,
          lineItems:     [{ service: job.serviceType, quantity: job.quantity ?? 1, rate: effectiveRevenue, total: effectiveRevenue }],
          totalAmount:   effectiveRevenue,
          status:        "draft",
          generatedAt:   now.toISOString(),
          scheduledDate: job.scheduledDate,
        });
      }
    }

    await ctx.db.patch(id, patch);

    // Fire outbound webhook asynchronously
    const prevStatus = job.status;
    const newStatus  = fields.status ?? prevStatus;
    const event = isNowCompleted ? "job.completed"
      : fields.status && fields.status !== prevStatus ? "job.status_changed"
      : "job.updated";
    await ctx.scheduler.runAfter(0, api.webhooksNode.dispatch, {
      event,
      payload: JSON.stringify({
        id:             String(id),
        status:         newStatus,
        previousStatus: prevStatus,
        customerId:     String(job.customerId),
        employeeId:     fields.employeeId ? String(fields.employeeId) : (job.employeeId ? String(job.employeeId) : null),
        revenue:        fields.revenue ?? job.revenue ?? 0,
      }),
    });

    if (fields.status && fields.status !== prevStatus) {
      await ctx.scheduler.runAfter(0, api.activityFeed.add, {
        type:           isNowCompleted ? "invoice" : "job",
        description:    isNowCompleted
          ? `Job completed — invoice auto-generated`
          : `Job status changed to ${newStatus.replace(/_/g, " ")}`,
        entityId:       String(id),
        entityType:     "job",
        organizationId: (job as any).organizationId,
      });
    }

    return await enrichJob(ctx, await ctx.db.get(id));
  },
});

export const remove = mutation({
  args: { id: v.id("jobs") },
  handler: async (ctx, { id }) => {
    await ctx.db.delete(id);
  },
});

export const confirmFollowup = mutation({
  args: { id: v.id("jobs") },
  handler: async (ctx, { id }) => {
    await ctx.db.patch(id, { followUpConfirmed: true });
  },
});

export const search = query({
  args: {
    customerId:     v.optional(v.id("customers")),
    serviceType:    v.optional(v.string()),
    zipCode:        v.optional(v.string()),
    dueMonth:       v.optional(v.string()),
    locationSearch: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // Use by_customer index when customerId is provided; otherwise bounded scan
    let jobs: any[];
    if (args.customerId) {
      jobs = await ctx.db.query("jobs").withIndex("by_customer", (q) => q.eq("customerId", args.customerId!)).collect();
    } else {
      jobs = await ctx.db.query("jobs").order("desc").take(500);
    }

    const customers = await ctx.db.query("customers").collect();
    const employees = await ctx.db.query("employees").collect();
    const custMap   = Object.fromEntries(customers.map((c: any) => [c._id, c]));
    const empMap    = Object.fromEntries(employees.map((e: any) => [e._id, e]));

    if (args.customerId)  jobs = jobs.filter((j: any) => j.customerId === args.customerId);
    if (args.serviceType) jobs = jobs.filter((j: any) => j.serviceType === args.serviceType);
    if (args.dueMonth) {
      jobs = jobs.filter((j: any) => {
        const d = j.scheduledDate ?? j.dueDate ?? "";
        return d.startsWith(args.dueMonth!);
      });
    }
    if (args.zipCode) {
      jobs = jobs.filter((j: any) => {
        const addr = (custMap[j.customerId]?.address ?? "") + " " + (j.locationName ?? "");
        return addr.includes(args.zipCode!);
      });
    }
    if (args.locationSearch) {
      const q = args.locationSearch.toLowerCase();
      jobs = jobs.filter((j: any) => {
        const loc = (j.locationName ?? "") + " " + (custMap[j.customerId]?.address ?? "");
        return loc.toLowerCase().includes(q);
      });
    }

    return jobs.map((j: any) => ({
      ...j,
      customerName:        custMap[j.customerId]?.name ?? "Unknown",
      customerAddress:     custMap[j.customerId]?.address ?? "",
      customerContactName: custMap[j.customerId]?.contactName ?? "",
      customerContactPhone:custMap[j.customerId]?.contactPhone ?? "",
      employeeName:        j.employeeId ? (empMap[j.employeeId]?.name ?? null) : null,
    }));
  },
});

export const listByCustomer = query({
  args: {
    customerId:     v.id("customers"),
    organizationId: v.optional(v.id("organizations")),
  },
  handler: async (ctx, { customerId, organizationId }) => {
    let jobs = await ctx.db
      .query("jobs")
      .withIndex("by_customer", (q) => q.eq("customerId", customerId))
      .collect();
    if (organizationId !== undefined) {
      jobs = jobs.filter((j: any) => j.organizationId === organizationId || j.organizationId === undefined);
    }
    const empMap: Record<string, any> = {};
    const empIds = [...new Set(jobs.map((j: any) => j.employeeId).filter(Boolean))];
    await Promise.all(empIds.map(async (eid) => { const e = await ctx.db.get(eid as any); if (e) empMap[String(eid)] = e; }));
    return jobs
      .sort((a: any, b: any) => {
        const da = a.scheduledDate ?? ""; const db2 = b.scheduledDate ?? "";
        return da < db2 ? 1 : da > db2 ? -1 : 0;
      })
      .map((j: any) => ({ ...j, employeeName: j.employeeId ? (empMap[String(j.employeeId)]?.name ?? null) : null }));
  },
});
