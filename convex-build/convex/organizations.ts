import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

// ─── Queries ─────────────────────────────────────────────────────────────────

export const list = query({
  args: { status: v.optional(v.string()), plan: v.optional(v.string()) },
  handler: async (ctx, { status, plan }) => {
    let orgs = await ctx.db.query("organizations").collect();
    if (status) orgs = orgs.filter(o => o.status === status);
    if (plan)   orgs = orgs.filter(o => o.plan === plan);
    return orgs.sort((a, b) => b.createdAt - a.createdAt);
  },
});

export const get = query({
  args: { id: v.id("organizations") },
  handler: async (ctx, { id }) => ctx.db.get(id),
});

export const getByOwner = query({
  args: { ownerUserId: v.string() },
  handler: async (ctx, { ownerUserId }) => {
    return await ctx.db
      .query("organizations")
      .withIndex("by_owner", q => q.eq("ownerUserId", ownerUserId))
      .first();
  },
});

export const getStats = query({
  args: {},
  handler: async (ctx) => {
    const orgs = await ctx.db.query("organizations").collect();
    const now  = Date.now();
    return {
      total:      orgs.length,
      active:     orgs.filter(o => o.status === "active").length,
      trial:      orgs.filter(o => o.status === "trial").length,
      suspended:  orgs.filter(o => o.status === "suspended").length,
      byPlan: {
        free:       orgs.filter(o => o.plan === "free").length,
        starter:    orgs.filter(o => o.plan === "starter").length,
        pro:        orgs.filter(o => o.plan === "pro").length,
        enterprise: orgs.filter(o => o.plan === "enterprise").length,
      },
      newThisMonth: orgs.filter(o => o.createdAt > now - 30 * 86_400_000).length,
      mrr: orgs
        .filter(o => o.status === "active")
        .reduce((s, o) => s + (o.monthlyRevenue ?? 0), 0),
    };
  },
});

export const getMembers = query({
  args: { organizationId: v.id("organizations") },
  handler: async (ctx, { organizationId }) => {
    const users = await ctx.db
      .query("users")
      .withIndex("by_org", q => q.eq("organizationId", organizationId))
      .collect();
    return users.map(u => ({
      _id:         u._id,
      name:        u.name,
      email:       u.email,
      role:        u.role,
      status:      u.status,
      isOrgOwner:  u.isOrgOwner,
      lastLoginAt: u.lastLoginAt,
      createdAt:   u.createdAt,
    }));
  },
});

export const listInvitations = query({
  args: { organizationId: v.id("organizations") },
  handler: async (ctx, { organizationId }) => {
    return await ctx.db
      .query("invitations")
      .withIndex("by_org", q => q.eq("organizationId", organizationId))
      .order("desc")
      .collect();
  },
});

export const getInvitationByToken = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    return await ctx.db
      .query("invitations")
      .withIndex("by_token", q => q.eq("token", token))
      .first();
  },
});

// ─── Mutations ────────────────────────────────────────────────────────────────

export const create = mutation({
  args: {
    name:          v.string(),
    ownerUserId:   v.optional(v.string()),
    plan:          v.string(),
    billingEmail:  v.optional(v.string()),
    phone:         v.optional(v.string()),
    address:       v.optional(v.string()),
    website:       v.optional(v.string()),
    industry:      v.optional(v.string()),
    monthlyRevenue: v.optional(v.number()),
    notes:         v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const slug = args.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    return await ctx.db.insert("organizations", {
      ...args,
      slug,
      status:    "active",
      createdAt: Date.now(),
    });
  },
});

export const update = mutation({
  args: {
    id:             v.id("organizations"),
    name:           v.optional(v.string()),
    plan:           v.optional(v.string()),
    status:         v.optional(v.string()),
    billingEmail:   v.optional(v.string()),
    phone:          v.optional(v.string()),
    address:        v.optional(v.string()),
    website:        v.optional(v.string()),
    industry:       v.optional(v.string()),
    maxUsers:       v.optional(v.number()),
    monthlyRevenue: v.optional(v.number()),
    notes:          v.optional(v.string()),
    suspendReason:  v.optional(v.string()),
  },
  handler: async (ctx, { id, ...patch }) => {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(patch)) {
      if (v !== undefined) clean[k] = v;
    }
    if (patch.status === "suspended") clean.suspendedAt = Date.now();
    await ctx.db.patch(id, clean);
  },
});

export const remove = mutation({
  args: { id: v.id("organizations"), deletedBy: v.string() },
  handler: async (ctx, { id, deletedBy }) => {
    const org = await ctx.db.get(id);
    if (!org) throw new Error("Organization not found");

    // Clear org from all users
    const members = await ctx.db
      .query("users")
      .withIndex("by_org", q => q.eq("organizationId", id))
      .collect();
    for (const m of members) {
      await ctx.db.patch(m._id, { organizationId: undefined });
    }

    // Cancel pending invitations
    const invites = await ctx.db
      .query("invitations")
      .withIndex("by_org", q => q.eq("organizationId", id))
      .collect();
    for (const inv of invites) await ctx.db.delete(inv._id);

    await ctx.db.insert("auditLog", {
      userName:   deletedBy,
      action:     "organization.deleted",
      targetType: "organization",
      targetId:   String(id),
      details:    `Organization "${org.name}" deleted`,
      severity:   "critical",
      timestamp:  Date.now(),
    });

    await ctx.db.delete(id);
  },
});

export const invite = mutation({
  args: {
    organizationId: v.id("organizations"),
    orgName:        v.string(),
    email:          v.string(),
    role:           v.string(),
    invitedBy:      v.string(),
    invitedByName:  v.string(),
    token:          v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("invitations")
      .withIndex("by_email", q => q.eq("email", args.email))
      .collect();
    const active = existing.find(i => i.organizationId === args.organizationId && i.status === "pending");
    if (active) throw new Error("An active invitation already exists for this email.");

    return await ctx.db.insert("invitations", {
      ...args,
      status:    "pending",
      expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000, // 7 days
    });
  },
});

export const cancelInvitation = mutation({
  args: { id: v.id("invitations") },
  handler: async (ctx, { id }) => {
    await ctx.db.patch(id, { status: "cancelled" });
  },
});

export const acceptInvitation = mutation({
  args: {
    token:         v.string(),
    acceptedUserId: v.string(),
  },
  handler: async (ctx, { token, acceptedUserId }) => {
    const inv = await ctx.db
      .query("invitations")
      .withIndex("by_token", q => q.eq("token", token))
      .first();
    if (!inv) throw new Error("Invitation not found");
    if (inv.status !== "pending") throw new Error("Invitation is no longer valid");
    if (inv.expiresAt < Date.now()) throw new Error("Invitation has expired");

    await ctx.db.patch(inv._id, {
      status:         "accepted",
      acceptedAt:     Date.now(),
      acceptedUserId,
    });
    return inv;
  },
});

export const linkOwner = mutation({
  args: { id: v.id("organizations"), ownerUserId: v.string() },
  handler: async (ctx, { id, ownerUserId }) => {
    await ctx.db.patch(id, { ownerUserId });
  },
});
