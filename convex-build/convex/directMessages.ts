import { v } from "convex/values";
import { query, mutation } from "./_generated/server";

function makeThreadId(a: string, b: string) {
  return [a, b].sort().join("|");
}

export const send = mutation({
  args: {
    fromName: v.string(),
    fromRole: v.string(),
    toName: v.string(),
    toRole: v.string(),
    content: v.string(),
  },
  handler: async (ctx, args) => {
    const threadId = makeThreadId(args.fromName, args.toName);
    return await ctx.db.insert("directMessages", {
      threadId,
      fromName: args.fromName,
      fromRole: args.fromRole,
      toName: args.toName,
      toRole: args.toRole,
      content: args.content,
      readByReceiver: false,
    });
  },
});

export const listThreads = query({
  args: { myName: v.string() },
  handler: async (ctx, { myName }) => {
    const all = await ctx.db.query("directMessages").collect();
    const mine = all.filter((m: any) => m.fromName === myName || m.toName === myName);
    const threadMap = new Map<string, any>();
    for (const msg of mine) {
      const existing = threadMap.get(msg.threadId);
      if (!existing || msg._creationTime > existing._creationTime) {
        threadMap.set(msg.threadId, msg);
      }
    }
    return Array.from(threadMap.values()).sort(
      (a: any, b: any) => b._creationTime - a._creationTime,
    );
  },
});

export const getThread = query({
  args: { threadId: v.string() },
  handler: async (ctx, { threadId }) => {
    return await ctx.db
      .query("directMessages")
      .withIndex("by_thread", (q) => q.eq("threadId", threadId))
      .order("asc")
      .collect();
  },
});

export const markRead = mutation({
  args: { threadId: v.string(), myName: v.string() },
  handler: async (ctx, { threadId, myName }) => {
    const msgs = await ctx.db
      .query("directMessages")
      .withIndex("by_thread", (q) => q.eq("threadId", threadId))
      .collect();
    for (const msg of msgs) {
      if (msg.toName === myName && !msg.readByReceiver) {
        await ctx.db.patch(msg._id, { readByReceiver: true });
      }
    }
  },
});

export const countUnread = query({
  args: { myName: v.string() },
  handler: async (ctx, { myName }) => {
    const msgs = await ctx.db
      .query("directMessages")
      .withIndex("by_recipient", (q) => q.eq("toName", myName))
      .collect();
    return msgs.filter((m: any) => !m.readByReceiver).length;
  },
});
