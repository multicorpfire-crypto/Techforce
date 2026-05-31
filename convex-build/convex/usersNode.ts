"use node";
import { v } from "convex/values";
import { action } from "./_generated/server";
import { api } from "./_generated/api";
import { createHash } from "crypto";

function hashPassword(password: string): string {
  return createHash("sha256")
    .update("tfpro_2024_multicorp_" + password + "_secure")
    .digest("hex");
}

export const signup = action({
  args: {
    name:        v.string(),
    email:       v.string(),
    password:    v.string(),
    role:        v.string(),
    companyName: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<{ success: boolean; error?: string; userId?: string }> => {
    const email = args.email.toLowerCase().trim();
    if (!email || !args.password || !args.name) {
      return { success: false, error: "All fields are required." };
    }
    if (args.password.length < 6) {
      return { success: false, error: "Password must be at least 6 characters." };
    }

    const existing = await ctx.runQuery(api.users._getByEmail, { email });
    if (existing) {
      return { success: false, error: "An account with this email already exists." };
    }

    const hash = hashPassword(args.password);
    const role = ["manager", "supervisor", "technician", "customer"].includes(args.role)
      ? args.role : "technician";

    const userId = await ctx.runMutation(api.users._createUser, {
      name:         args.name.trim(),
      email,
      passwordHash: hash,
      role,
      status:       "pending",
      createdAt:    Date.now(),
    });

    // For company registrations (manager role with company name), auto-create the org
    // and link the owner. The user remains "pending" until the super admin approves.
    if (role === "manager" && args.companyName?.trim()) {
      const orgId = await ctx.runMutation(api.organizations.create, {
        name:         args.companyName.trim(),
        plan:         "free",
        billingEmail: email,
      });
      await ctx.runMutation(api.users.updateOrg, {
        id:             userId,
        organizationId: orgId,
        isOrgOwner:     true,
      });
    }

    await ctx.runMutation(api.auditLog.add, {
      userName:   args.name,
      action:     "user.signup",
      targetType: "user",
      targetId:   String(userId),
      details:    args.companyName
        ? `Company registration: "${args.companyName.trim()}" — awaiting super-admin approval`
        : `New ${role} account requested approval`,
      severity:   "info",
      timestamp:  Date.now(),
    });

    return { success: true, userId: String(userId) };
  },
});

export const login = action({
  args: {
    email:    v.string(),
    password: v.string(),
  },
  handler: async (ctx, args): Promise<{
    success: boolean;
    error?: string;
    user?: { id: string; name: string; email: string; role: string; organizationId?: string };
  }> => {
    const email = args.email.toLowerCase().trim();
    const user = await ctx.runQuery(api.users._getByEmail, { email });

    if (!user) return { success: false, error: "Invalid email or password." };
    if (user.status === "pending") {
      return { success: false, error: "Your account is pending approval. Please wait for an admin to activate it." };
    }
    if (user.status === "suspended") {
      return { success: false, error: "Your account has been suspended. Contact your administrator." };
    }
    if (user.status !== "active") {
      return { success: false, error: "Account is not active." };
    }

    const hash = hashPassword(args.password);
    if (hash !== user.passwordHash) {
      return { success: false, error: "Invalid email or password." };
    }

    await ctx.runMutation(api.users._updateLastLogin, { id: user._id });

    return {
      success: true,
      user: {
        id:             String(user._id),
        name:           user.name,
        email:          user.email,
        role:           user.role,
        organizationId: user.organizationId ? String(user.organizationId) : undefined,
      },
    };
  },
});

export const seedSuperAdmin = action({
  args: {},
  handler: async (ctx): Promise<{ created: boolean; message: string }> => {
    const email = "admin@multicorp.com";
    const existing = await ctx.runQuery(api.users._getByEmail, { email });
    if (existing) return { created: false, message: "Superadmin already exists." };

    const hash = hashPassword("Admin@2024");
    await ctx.runMutation(api.users._createUser, {
      name:         "System Administrator",
      email,
      passwordHash: hash,
      role:         "superadmin",
      status:       "active",
      createdAt:    Date.now(),
      approvedBy:   "system",
    });

    return { created: true, message: "Superadmin created. Email: admin@multicorp.com / Password: Admin@2024" };
  },
});
