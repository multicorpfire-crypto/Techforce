import { v } from "convex/values";
import { query, mutation } from "./_generated/server";

export const list = query({
  args: { jobId: v.id("jobs") },
  handler: async (ctx, { jobId }) => {
    return await ctx.db.query("jobDocuments").withIndex("by_job", q => q.eq("jobId", jobId)).collect();
  },
});

export const add = mutation({
  args: {
    jobId: v.id("jobs"),
    name: v.string(),
    fileType: v.string(),
    dataUrl: v.string(),
    uploadedBy: v.optional(v.string()),
    fileSize: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("jobDocuments", {
      jobId: args.jobId,
      name: args.name,
      fileType: args.fileType,
      dataUrl: args.dataUrl,
      uploadedAt: Date.now(),
      uploadedBy: args.uploadedBy,
      fileSize: args.fileSize,
    });
  },
});

export const remove = mutation({
  args: { id: v.id("jobDocuments") },
  handler: async (ctx, { id }) => {
    await ctx.db.delete(id);
  },
});
