import { v } from "convex/values";
import { query, mutation } from "./_generated/server";
import { api } from "./_generated/api";

export const list = query({
  args: {
    customerId:     v.optional(v.id("customers")),
    status:         v.optional(v.string()),
    jobId:          v.optional(v.id("jobs")),
    organizationId: v.optional(v.id("organizations")),
  },
  handler: async (ctx, { customerId, status, jobId, organizationId }) => {
    if (!organizationId) return [];
    let invoices = await ctx.db.query("invoices").collect();
    invoices = invoices.filter((i: any) => i.organizationId === organizationId);
    if (customerId) invoices = invoices.filter((i: any) => i.customerId === customerId);
    if (status)     invoices = invoices.filter((i: any) => i.status === status);
    if (jobId)      invoices = invoices.filter((i: any) => i.jobId === jobId);
    const customers = await ctx.db.query("customers").collect();
    const employees = await ctx.db.query("employees").collect();
    const custMap = Object.fromEntries(customers.map((c: any) => [c._id, c]));
    const empMap = Object.fromEntries(employees.map((e: any) => [e._id, e]));
    return invoices
      .sort((a: any, b: any) => (b._creationTime ?? 0) - (a._creationTime ?? 0))
      .map((i: any) => ({
        ...i,
        customerName: custMap[i.customerId]?.name ?? "Unknown",
        customerAddress: custMap[i.customerId]?.address ?? "",
        techName: i.techId ? (empMap[i.techId]?.name ?? null) : null,
      }));
  },
});

export const get = query({
  args: { id: v.id("invoices") },
  handler: async (ctx, { id }) => {
    const inv = await ctx.db.get(id);
    if (!inv) return null;
    const customer = await ctx.db.get(inv.customerId);
    const tech = inv.techId ? await ctx.db.get(inv.techId) : null;
    return { ...inv, customerName: customer?.name ?? "Unknown", techName: tech?.name ?? null };
  },
});

export const create = mutation({
  args: {
    customerId: v.id("customers"),
    jobId: v.optional(v.id("jobs")),
    techId: v.optional(v.id("employees")),
    lineItems: v.array(v.object({
      service: v.string(),
      partNo: v.optional(v.string()),
      quantity: v.number(),
      rate: v.number(),
      total: v.number(),
    })),
    totalAmount: v.number(),
    status: v.optional(v.string()),
    notes: v.optional(v.string()),
    customerAddress: v.optional(v.string()),
    poNumber: v.optional(v.string()),
    scheduledDate:  v.optional(v.string()),
    organizationId: v.optional(v.id("organizations")),
  },
  handler: async (ctx, args) => {
    if (!args.organizationId) throw new Error("organizationId is required");
    const now = new Date();
    const num = `MC-${now.getFullYear()}-${String(Math.floor(Math.random() * 9000) + 1000).padStart(4, "0")}`;
    const id = await ctx.db.insert("invoices", {
      invoiceNumber:   num,
      customerId:      args.customerId,
      jobId:           args.jobId,
      techId:          args.techId,
      lineItems:       args.lineItems,
      totalAmount:     args.totalAmount,
      status:          args.status ?? "draft",
      notes:           args.notes,
      customerAddress: args.customerAddress,
      poNumber:        args.poNumber,
      scheduledDate:   args.scheduledDate,
      generatedAt:     now.toISOString(),
      organizationId:  args.organizationId,
    });
    await ctx.scheduler.runAfter(0, api.activityFeed.add, {
      type: "invoice",
      description: `Invoice ${num} created ($${args.totalAmount?.toFixed(2) ?? "0.00"})`,
      entityId: String(id),
      entityType: "invoice",
      organizationId: args.organizationId,
    });
    return id;
  },
});

export const update = mutation({
  args: {
    id: v.id("invoices"),
    status: v.optional(v.string()),
    techId: v.optional(v.id("employees")),
    lineItems: v.optional(v.array(v.object({
      service: v.string(),
      partNo: v.optional(v.string()),
      quantity: v.number(),
      rate: v.number(),
      total: v.number(),
    }))),
    totalAmount: v.optional(v.number()),
    notes: v.optional(v.string()),
    customerAddress: v.optional(v.string()),
    poNumber: v.optional(v.string()),
  },
  handler: async (ctx, { id, ...fields }) => {
    const patch: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(fields)) {
      if (val !== undefined) patch[k] = val;
    }
    // Stamp paidAt when marking paid
    if (fields.status === "paid") patch.paidAt = new Date().toISOString();
    await ctx.db.patch(id, patch);
    if (fields.status) {
      const inv = await ctx.db.get(id);
      await ctx.scheduler.runAfter(0, api.activityFeed.add, {
        type: "invoice",
        description: `Invoice ${(inv as any)?.invoiceNumber ?? id} marked ${fields.status}`,
        entityId: String(id),
        entityType: "invoice",
        organizationId: (inv as any)?.organizationId,
      });
    }
    return await ctx.db.get(id);
  },
});

export const getTemplate = query({
  args: {},
  handler: async (ctx) => {
    const templates = await ctx.db.query("invoiceTemplate").collect();
    return templates[0] ?? {
      companyName: "Multicorp Fire Protection Services",
      address: "9693 Gerwig Lane, Columbia, MD 21046",
      phone: "(410) 876-5000",
      logoUrl: null,
    };
  },
});

export const saveDefaultLineItems = mutation({
  args: {
    items: v.array(v.object({ description: v.string(), partNo: v.optional(v.string()) })),
  },
  handler: async (ctx, { items }) => {
    const templates = await ctx.db.query("invoiceTemplate").collect();
    if (templates[0]) {
      await ctx.db.patch(templates[0]._id, { defaultLineItems: items });
    } else {
      await ctx.db.insert("invoiceTemplate", {
        companyName: "Multicorp Fire Protection Services",
        address: "9693 Gerwig Lane, Columbia, MD 21046",
        phone: "(410) 876-5000",
        defaultLineItems: items,
      });
    }
  },
});

export const remove = mutation({
  args: { id: v.id("invoices") },
  handler: async (ctx, { id }) => {
    await ctx.db.delete(id);
  },
});

export const updateTemplate = mutation({
  args: {
    companyName: v.optional(v.string()),
    address: v.optional(v.string()),
    phone: v.optional(v.string()),
    logoUrl: v.optional(v.string()),
    defaultLineItems: v.optional(v.array(v.object({ description: v.string(), partNo: v.optional(v.string()) }))),
  },
  handler: async (ctx, args) => {
    const templates = await ctx.db.query("invoiceTemplate").collect();
    if (templates[0]) {
      await ctx.db.patch(templates[0]._id, args);
    } else {
      await ctx.db.insert("invoiceTemplate", {
        companyName: args.companyName ?? "Multicorp Fire Protection Services",
        address: args.address ?? "9693 Gerwig Lane, Columbia, MD 21046",
        phone: args.phone ?? "(410) 876-5000",
        logoUrl: args.logoUrl,
      });
    }
  },
});
