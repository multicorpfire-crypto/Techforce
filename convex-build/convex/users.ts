import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

// ─── Internal mutations (called by usersNode actions) ─────────────────────────

export const _createUser = mutation({
  args: {
    name:           v.string(),
    email:          v.string(),
    passwordHash:   v.string(),
    role:           v.string(),
    status:         v.string(),
    organizationId: v.optional(v.id("organizations")),
    createdAt:      v.number(),
    approvedBy:     v.optional(v.string()),
    isOrgOwner:     v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("users", args);
  },
});

export const _updateLastLogin = mutation({
  args: { id: v.id("users") },
  handler: async (ctx, { id }) => {
    await ctx.db.patch(id, { lastLoginAt: Date.now() });
  },
});

export const _getByEmail = query({
  args: { email: v.string() },
  handler: async (ctx, { email }) => {
    return await ctx.db
      .query("users")
      .withIndex("by_email", q => q.eq("email", email))
      .first();
  },
});

// ─── Queries ──────────────────────────────────────────────────────────────────

export const list = query({
  args: {
    status:         v.optional(v.string()),
    role:           v.optional(v.string()),
    organizationId: v.optional(v.id("organizations")),
  },
  handler: async (ctx, { status, role, organizationId }) => {
    let users = await ctx.db.query("users").collect();
    if (status)         users = users.filter(u => u.status === status);
    if (role)           users = users.filter(u => u.role === role);
    if (organizationId) users = users.filter(u => u.organizationId === organizationId);
    return users
      .sort((a, b) => b.createdAt - a.createdAt)
      .map(u => ({
        _id:            u._id,
        name:           u.name,
        email:          u.email,
        role:           u.role,
        status:         u.status,
        organizationId: u.organizationId,
        isOrgOwner:     u.isOrgOwner,
        createdAt:      u.createdAt,
        lastLoginAt:    u.lastLoginAt,
        approvedBy:     u.approvedBy,
      }));
  },
});

export const hasSuperAdmin = query({
  args: {},
  handler: async (ctx) => {
    const admin = await ctx.db
      .query("users")
      .withIndex("by_role", q => q.eq("role", "superadmin"))
      .first();
    return !!admin;
  },
});

export const getStats = query({
  args: { organizationId: v.optional(v.id("organizations")) },
  handler: async (ctx, { organizationId }) => {
    const allUsers = await ctx.db.query("users").collect();
    const all = organizationId !== undefined
      ? (organizationId
          ? allUsers.filter(u => u.organizationId === organizationId)
          : allUsers.filter(u => !u.organizationId))
      : allUsers;
    const now = Date.now();
    return {
      total:     all.length,
      active:    all.filter(u => u.status === "active").length,
      pending:   all.filter(u => u.status === "pending").length,
      suspended: all.filter(u => u.status === "suspended").length,
      byRole: {
        superadmin: all.filter(u => u.role === "superadmin").length,
        manager:    all.filter(u => u.role === "manager").length,
        supervisor: all.filter(u => u.role === "supervisor").length,
        technician: all.filter(u => u.role === "technician").length,
        customer:   all.filter(u => u.role === "customer").length,
      },
      activeRecently: all.filter(u => u.lastLoginAt && u.lastLoginAt > now - 30 * 24 * 60 * 60 * 1000).length,
      newThisWeek:    all.filter(u => u.createdAt > now - 7 * 24 * 60 * 60 * 1000).length,
      withOrg:        allUsers.filter(u => u.organizationId).length,
    };
  },
});

// ─── Admin mutations ──────────────────────────────────────────────────────────

export const approve = mutation({
  args: { id: v.id("users"), approvedBy: v.string() },
  handler: async (ctx, { id, approvedBy }) => {
    const user = await ctx.db.get(id);
    if (!user) throw new Error("User not found");
    await ctx.db.patch(id, { status: "active", approvedBy });
  },
});

export const suspend = mutation({
  args: { id: v.id("users"), reason: v.optional(v.string()) },
  handler: async (ctx, { id }) => {
    const user = await ctx.db.get(id);
    if (!user) throw new Error("User not found");
    if (user.role === "superadmin") throw new Error("Cannot suspend superadmin.");
    await ctx.db.patch(id, { status: "suspended" });
  },
});

export const reactivate = mutation({
  args: { id: v.id("users") },
  handler: async (ctx, { id }) => {
    await ctx.db.patch(id, { status: "active" });
  },
});

export const deleteUser = mutation({
  args: { id: v.id("users"), deletedBy: v.string() },
  handler: async (ctx, { id, deletedBy }) => {
    const user = await ctx.db.get(id);
    if (!user) throw new Error("User not found");
    if (user.role === "superadmin") throw new Error("Cannot delete superadmin account.");

    const conversations = await ctx.db
      .query("conversations")
      .withIndex("by_role", q => q.eq("ownerRole", user.role))
      .collect();
    for (const conv of conversations) {
      const messages = await ctx.db
        .query("messages")
        .withIndex("by_conversation", q => q.eq("conversationId", conv._id))
        .collect();
      for (const msg of messages) await ctx.db.delete(msg._id);
      await ctx.db.delete(conv._id);
    }

    await ctx.db.insert("auditLog", {
      userId:     String(id),
      userName:   deletedBy,
      action:     "user.deleted",
      targetType: "user",
      targetId:   String(id),
      details:    `Deleted account for ${user.name} (${user.email}) — role: ${user.role}`,
      severity:   "critical",
      timestamp:  Date.now(),
    });

    await ctx.db.delete(id);
  },
});

export const updateRole = mutation({
  args: { id: v.id("users"), role: v.string(), updatedBy: v.string() },
  handler: async (ctx, { id, role, updatedBy }) => {
    const user = await ctx.db.get(id);
    if (!user) throw new Error("User not found");
    if (user.role === "superadmin") throw new Error("Cannot change superadmin role.");
    const valid = ["manager", "supervisor", "technician", "customer"];
    if (!valid.includes(role)) throw new Error("Invalid role.");
    await ctx.db.patch(id, { role });
    await ctx.db.insert("auditLog", {
      userName:   updatedBy,
      action:     "user.role_changed",
      targetType: "user",
      targetId:   String(id),
      details:    `${user.name}'s role changed from ${user.role} to ${role}`,
      severity:   "warning",
      timestamp:  Date.now(),
    });
  },
});

export const updateOrg = mutation({
  args: {
    id:             v.id("users"),
    organizationId: v.optional(v.id("organizations")),
    isOrgOwner:     v.optional(v.boolean()),
  },
  handler: async (ctx, { id, organizationId, isOrgOwner }) => {
    const patch: Record<string, unknown> = {};
    if (organizationId !== undefined) patch.organizationId = organizationId;
    if (isOrgOwner     !== undefined) patch.isOrgOwner = isOrgOwner;
    await ctx.db.patch(id, patch);
  },
});
