import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { Id } from "./_generated/dataModel";

export const list = query({
  args: {
    customerId: v.optional(v.id("customers")),
    locationId: v.optional(v.id("customerLocations")),
    organizationId: v.optional(v.id("organizations")),
    condition: v.optional(v.string()),
  },
  handler: async (ctx, { customerId, locationId, organizationId, condition }) => {
    let rows: any[];
    if (customerId) {
      rows = await ctx.db.query("equipment").withIndex("by_customer", q => q.eq("customerId", customerId)).collect();
    } else if (locationId) {
      rows = await ctx.db.query("equipment").withIndex("by_location", q => q.eq("locationId", locationId)).collect();
    } else if (organizationId) {
      rows = await ctx.db.query("equipment").withIndex("by_org", q => q.eq("organizationId", organizationId)).collect();
    } else {
      rows = await ctx.db.query("equipment").order("desc").collect();
    }
    if (condition) rows = rows.filter(r => r.condition === condition);
    return rows.sort((a, b) => {
      const aDate = a.nextInspectionDue ?? "";
      const bDate = b.nextInspectionDue ?? "";
      return aDate.localeCompare(bDate);
    });
  },
});

export const get = query({
  args: { id: v.id("equipment") },
  handler: async (ctx, { id }) => ctx.db.get(id),
});

export const getStats = query({
  args: {
    customerId: v.optional(v.id("customers")),
    organizationId: v.optional(v.id("organizations")),
  },
  handler: async (ctx, { customerId, organizationId }) => {
    let rows: any[];
    if (customerId) {
      rows = await ctx.db.query("equipment").withIndex("by_customer", q => q.eq("customerId", customerId)).collect();
    } else if (organizationId) {
      rows = await ctx.db.query("equipment").withIndex("by_org", q => q.eq("organizationId", organizationId)).collect();
    } else {
      rows = await ctx.db.query("equipment").collect();
    }
    const today = new Date().toISOString().slice(0, 10);
    const in30 = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
    const overdue = rows.filter(r => r.nextInspectionDue && r.nextInspectionDue < today).length;
    const dueSoon = rows.filter(r => r.nextInspectionDue && r.nextInspectionDue >= today && r.nextInspectionDue <= in30).length;
    const condemned = rows.filter(r => r.condition === "Condemned").length;
    const fair = rows.filter(r => r.condition === "Fair").length;
    const good = rows.filter(r => r.condition === "Good" || r.condition === "Excellent").length;
    return { total: rows.length, overdue, dueSoon, condemned, fair, good };
  },
});

export const create = mutation({
  args: {
    customerId: v.id("customers"),
    locationId: v.optional(v.id("customerLocations")),
    customerName: v.optional(v.string()),
    locationName: v.optional(v.string()),
    locationAddress: v.optional(v.string()),
    equipmentType: v.string(),
    agentType: v.optional(v.string()),
    size: v.optional(v.string()),
    pressureType: v.optional(v.string()),
    manufacturer: v.optional(v.string()),
    modelNumber: v.optional(v.string()),
    serialNumber: v.optional(v.string()),
    manufactureDate: v.optional(v.string()),
    lastInspectionDate: v.optional(v.string()),
    nextInspectionDue: v.optional(v.string()),
    last6YearService: v.optional(v.string()),
    lastHydroTest: v.optional(v.string()),
    condition: v.optional(v.string()),
    floorLocationDetail: v.optional(v.string()),
    barcode: v.optional(v.string()),
    notes: v.optional(v.string()),
    sfEquipmentId: v.optional(v.string()),
    organizationId: v.optional(v.id("organizations")),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("equipment", args);
  },
});

export const update = mutation({
  args: {
    id: v.id("equipment"),
    locationId: v.optional(v.id("customerLocations")),
    locationName: v.optional(v.string()),
    locationAddress: v.optional(v.string()),
    equipmentType: v.optional(v.string()),
    agentType: v.optional(v.string()),
    size: v.optional(v.string()),
    pressureType: v.optional(v.string()),
    manufacturer: v.optional(v.string()),
    modelNumber: v.optional(v.string()),
    serialNumber: v.optional(v.string()),
    manufactureDate: v.optional(v.string()),
    lastInspectionDate: v.optional(v.string()),
    nextInspectionDue: v.optional(v.string()),
    last6YearService: v.optional(v.string()),
    lastHydroTest: v.optional(v.string()),
    condition: v.optional(v.string()),
    floorLocationDetail: v.optional(v.string()),
    barcode: v.optional(v.string()),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, { id, ...patch }) => {
    await ctx.db.patch(id, patch);
  },
});

export const remove = mutation({
  args: { id: v.id("equipment") },
  handler: async (ctx, { id }) => {
    await ctx.db.delete(id);
  },
});

export const bulkCreate = mutation({
  args: {
    items: v.array(v.object({
      customerId: v.id("customers"),
      locationId: v.optional(v.id("customerLocations")),
      customerName: v.optional(v.string()),
      locationName: v.optional(v.string()),
      locationAddress: v.optional(v.string()),
      equipmentType: v.string(),
      agentType: v.optional(v.string()),
      size: v.optional(v.string()),
      pressureType: v.optional(v.string()),
      manufacturer: v.optional(v.string()),
      modelNumber: v.optional(v.string()),
      serialNumber: v.optional(v.string()),
      manufactureDate: v.optional(v.string()),
      lastInspectionDate: v.optional(v.string()),
      nextInspectionDue: v.optional(v.string()),
      last6YearService: v.optional(v.string()),
      lastHydroTest: v.optional(v.string()),
      condition: v.optional(v.string()),
      floorLocationDetail: v.optional(v.string()),
      barcode: v.optional(v.string()),
      notes: v.optional(v.string()),
      sfEquipmentId: v.optional(v.string()),
      organizationId: v.optional(v.id("organizations")),
    })),
  },
  handler: async (ctx, { items }) => {
    let count = 0;
    for (const item of items) {
      await ctx.db.insert("equipment", item);
      count++;
    }
    return { created: count };
  },
});
