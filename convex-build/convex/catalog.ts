import { v } from "convex/values";
import { query, mutation } from "./_generated/server";

export const get = query({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db.query("catalogState").collect();
    return rows[0]?.data ?? null;
  },
});

export const save = mutation({
  args: { data: v.string() },
  handler: async (ctx, { data }) => {
    const rows = await ctx.db.query("catalogState").collect();
    if (rows[0]) {
      await ctx.db.patch(rows[0]._id, { data });
    } else {
      await ctx.db.insert("catalogState", { data });
    }
  },
});
