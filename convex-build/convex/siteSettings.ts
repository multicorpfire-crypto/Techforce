import { v } from "convex/values";
import { query, mutation } from "./_generated/server";

async function getOrInit(ctx: any) {
  const existing = await ctx.db.query("siteSettings").first();
  if (existing) return existing;
  const id = await ctx.db.insert("siteSettings", { key: "main", demoMode: false });
  return ctx.db.get(id);
}

export const get = query({
  args: {},
  handler: async (ctx) => {
    const s = await ctx.db.query("siteSettings").first();
    return s ?? { demoMode: false, demoToken: undefined as string | undefined, landingContent: undefined as string | undefined };
  },
});

export const setDemoMode = mutation({
  args: { enabled: v.boolean() },
  handler: async (ctx, args) => {
    const s = await getOrInit(ctx);
    await ctx.db.patch(s._id, { demoMode: args.enabled });
  },
});

export const generateDemoToken = mutation({
  args: {},
  handler: async (ctx) => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
    let token = "";
    for (let i = 0; i < 24; i++) token += chars[Math.floor(Math.random() * chars.length)];
    const s = await getOrInit(ctx);
    await ctx.db.patch(s._id, { demoToken: token });
    return token;
  },
});

export const revokeDemoToken = mutation({
  args: {},
  handler: async (ctx) => {
    const s = await ctx.db.query("siteSettings").first();
    if (s) await ctx.db.patch(s._id, { demoToken: undefined });
  },
});

export const getLandingContent = query({
  args: {},
  handler: async (ctx) => {
    const s = await ctx.db.query("siteSettings").first();
    return s?.landingContent ?? null;
  },
});

export const saveLandingContent = mutation({
  args: { content: v.string() },
  handler: async (ctx, args) => {
    const s = await getOrInit(ctx);
    await ctx.db.patch(s._id, { landingContent: args.content });
  },
});
