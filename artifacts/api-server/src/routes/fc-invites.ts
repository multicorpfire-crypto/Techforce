import { Router } from "express";
import { db } from "@workspace/db";
import { fcInvitesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  CreateInviteBody,
  AcceptInviteBody,
  AcceptInviteParams,
} from "@workspace/api-zod";
import crypto from "crypto";

const router = Router();

router.get("/auth/me", async (req, res) => {
  // No real session — return minimal user from query params
  // The frontend manages auth via localStorage
  res.status(401).json({ error: "No session" });
});

router.post("/auth/login", async (req, res) => {
  // Simplified: accept any credentials and return a session user
  const { email, password } = req.body;
  res.json({
    id: 1,
    name: "Manager",
    email: email ?? "manager@fieldcommand.com",
    role: "manager",
    employeeId: null,
    customerId: null,
    avatarInitials: "MG",
  });
});

router.post("/auth/logout", async (_req, res) => {
  res.json({ success: true });
});

router.get("/auth/invites", async (_req, res) => {
  const invites = await db.select().from(fcInvitesTable).orderBy(fcInvitesTable.createdAt);
  res.json(invites.map(i => ({
    id: i.id,
    email: i.email,
    role: i.role,
    status: i.status,
    token: i.token,
    linkedId: i.linkedId ?? null,
    linkedName: i.linkedName ?? null,
    createdAt: i.createdAt.toISOString(),
  })));
});

router.post("/auth/invites", async (req, res) => {
  const body = CreateInviteBody.parse(req.body);
  const token = crypto.randomBytes(24).toString("hex");
  const [invite] = await db.insert(fcInvitesTable).values({
    email: body.email,
    role: body.role,
    status: "pending",
    token,
    linkedId: body.linkedId ?? null,
  }).returning();
  res.status(201).json({
    id: invite.id,
    email: invite.email,
    role: invite.role,
    status: invite.status,
    token: invite.token,
    linkedId: invite.linkedId ?? null,
    linkedName: invite.linkedName ?? null,
    createdAt: invite.createdAt.toISOString(),
  });
});

router.post("/auth/invites/:token/accept", async (req, res) => {
  const { token } = AcceptInviteParams.parse({ token: req.params.token });
  const body = AcceptInviteBody.parse(req.body);
  const [invite] = await db.select().from(fcInvitesTable).where(eq(fcInvitesTable.token, token));
  if (!invite) return res.status(404).json({ error: "Invite not found" });
  if (invite.status !== "pending") return res.status(400).json({ error: "Invite already used" });
  await db.update(fcInvitesTable).set({ status: "accepted" }).where(eq(fcInvitesTable.id, invite.id));
  return res.json({
    id: invite.id,
    name: body.name,
    email: invite.email,
    role: invite.role,
    employeeId: invite.role !== "customer" ? invite.linkedId : null,
    customerId: invite.role === "customer" ? invite.linkedId : null,
    avatarInitials: body.name.substring(0, 2).toUpperCase(),
  });
});

export default router;
