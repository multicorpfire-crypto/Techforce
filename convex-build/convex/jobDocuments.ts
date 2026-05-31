import { v } from "convex/values";
import { query, mutation } from "./_generated/server";

export const list = query({
  args: { jobId: v.id("jobs"), docType: v.optional(v.string()) },
  handler: async (ctx, { jobId, docType }) => {
    const docs = await ctx.db
      .query("jobDocuments")
      .withIndex("by_job", q => q.eq("jobId", jobId))
      .collect();
    if (docType) return docs.filter(d => (d.docType ?? "document") === docType);
    return docs;
  },
});

export const listPhotos = query({
  args: { jobId: v.id("jobs") },
  handler: async (ctx, { jobId }) => {
    const docs = await ctx.db
      .query("jobDocuments")
      .withIndex("by_job", q => q.eq("jobId", jobId))
      .collect();
    return docs.filter(d => d.docType === "photo");
  },
});

export const listDocuments = query({
  args: { jobId: v.id("jobs") },
  handler: async (ctx, { jobId }) => {
    const docs = await ctx.db
      .query("jobDocuments")
      .withIndex("by_job", q => q.eq("jobId", jobId))
      .collect();
    return docs.filter(d => !d.docType || d.docType === "document");
  },
});

export const add = mutation({
  args: {
    jobId:      v.id("jobs"),
    name:       v.string(),
    fileType:   v.string(),
    dataUrl:    v.string(),
    uploadedBy: v.optional(v.string()),
    fileSize:   v.optional(v.number()),
    docType:    v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("jobDocuments", {
      jobId:      args.jobId,
      name:       args.name,
      fileType:   args.fileType,
      dataUrl:    args.dataUrl,
      uploadedAt: Date.now(),
      uploadedBy: args.uploadedBy,
      fileSize:   args.fileSize,
      docType:    args.docType ?? "document",
    });
  },
});

export const remove = mutation({
  args: { id: v.id("jobDocuments") },
  handler: async (ctx, { id }) => {
    await ctx.db.delete(id);
  },
});
