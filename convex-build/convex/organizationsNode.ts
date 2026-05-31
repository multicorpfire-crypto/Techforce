"use node";

import { v } from "convex/values";
import { action } from "./_generated/server";
import { api } from "./_generated/api";
import { randomBytes } from "crypto";

// Generate a secure invitation token
export const createInvitation = action({
  args: {
    organizationId: v.id("organizations"),
    orgName:        v.string(),
    email:          v.string(),
    role:           v.string(),
    invitedBy:      v.string(),
    invitedByName:  v.string(),
  },
  handler: async (ctx, args): Promise<{ token: string; inviteUrl: string }> => {
    const token = randomBytes(24).toString("hex");
    await ctx.runMutation(api.organizations.invite, {
      ...args,
      token,
    });

    const baseUrl = process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "https://convex-build.vercel.app";
    const inviteUrl = `${baseUrl}/join?token=${token}`;

    return { token, inviteUrl };
  },
});

// Accept an invitation and create the user account
export const acceptInvitation = action({
  args: {
    token:    v.string(),
    name:     v.string(),
    password: v.string(),
  },
  handler: async (ctx, { token, name, password }): Promise<{ success: boolean; message: string }> => {
    const { createHash } = await import("crypto");

    const inv = await ctx.runQuery(api.organizations.getInvitationByToken, { token });
    if (!inv) return { success: false, message: "Invitation not found" };
    if (inv.status !== "pending") return { success: false, message: "Invitation is no longer valid" };
    if (inv.expiresAt < Date.now()) return { success: false, message: "Invitation has expired" };

    const passwordHash = createHash("sha256")
      .update("tfpro_2024_multicorp_" + password + "_secure")
      .digest("hex");

    const userId = await ctx.runMutation(api.users._createUser, {
      name,
      email:          inv.email,
      passwordHash,
      role:           inv.role,
      status:         "active",
      organizationId: inv.organizationId,
      createdAt:      Date.now(),
      approvedBy:     inv.invitedByName,
    });

    await ctx.runMutation(api.organizations.acceptInvitation, {
      token,
      acceptedUserId: String(userId),
    });

    return { success: true, message: `Welcome! Account created for ${name}` };
  },
});
