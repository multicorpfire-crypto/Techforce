import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const clockIn = mutation({
  args: {
    employeeId: v.id("employees"),
    empName: v.string(),
    location: v.optional(v.string()),
    timestamp: v.optional(v.string()),
  },
  handler: async (ctx, { employeeId, empName, location, timestamp }) => {
    const now = timestamp ?? new Date().toISOString();
    const date = now.slice(0, 10);
    return await ctx.db.insert("timeEntries", {
      employeeId,
      empName,
      type: "in",
      timestamp: now,
      date,
      location,
    });
  },
});

export const clockOut = mutation({
  args: {
    employeeId: v.id("employees"),
    empName: v.string(),
    location: v.optional(v.string()),
    timestamp: v.optional(v.string()),
  },
  handler: async (ctx, { employeeId, empName, location, timestamp }) => {
    const now = timestamp ?? new Date().toISOString();
    const date = now.slice(0, 10);
    return await ctx.db.insert("timeEntries", {
      employeeId,
      empName,
      type: "out",
      timestamp: now,
      date,
      location,
    });
  },
});

export const listByEmployee = query({
  args: { employeeId: v.id("employees") },
  handler: async (ctx, { employeeId }) => {
    const entries = await ctx.db
      .query("timeEntries")
      .withIndex("by_employee", q => q.eq("employeeId", employeeId))
      .collect();
    return entries.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  },
});

export const listAll = query({
  args: {},
  handler: async (ctx) => {
    const entries = await ctx.db.query("timeEntries").collect();
    return entries.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  },
});

export const listToday = query({
  args: {},
  handler: async (ctx) => {
    const today = new Date().toISOString().slice(0, 10);
    const entries = await ctx.db
      .query("timeEntries")
      .withIndex("by_date", q => q.eq("date", today))
      .collect();
    return entries.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  },
});

export const listByDateRange = query({
  args: { startDate: v.string(), endDate: v.string() },
  handler: async (ctx, { startDate, endDate }) => {
    const entries = await ctx.db.query("timeEntries").collect();
    return entries
      .filter(e => e.date >= startDate && e.date <= endDate)
      .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  },
});

export const getLastEntry = query({
  args: { employeeId: v.id("employees") },
  handler: async (ctx, { employeeId }) => {
    const entries = await ctx.db
      .query("timeEntries")
      .withIndex("by_employee", q => q.eq("employeeId", employeeId))
      .collect();
    if (!entries.length) return null;
    return entries.sort((a, b) => b.timestamp.localeCompare(a.timestamp))[0];
  },
});

// Idempotent seed — inserts historical entries only if Convex has none yet
export const seedEntries = mutation({
  args: {
    entries: v.array(v.object({
      employeeId: v.id("employees"),
      empName: v.string(),
      type: v.union(v.literal("in"), v.literal("out")),
      timestamp: v.string(),
      location: v.optional(v.string()),
    })),
  },
  handler: async (ctx, { entries }) => {
    const existing = await ctx.db.query("timeEntries").first();
    if (existing) return { seeded: false, count: 0 };
    let count = 0;
    for (const e of entries) {
      await ctx.db.insert("timeEntries", {
        ...e,
        date: e.timestamp.slice(0, 10),
      });
      count++;
    }
    return { seeded: true, count };
  },
});
