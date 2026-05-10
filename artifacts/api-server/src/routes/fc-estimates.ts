import { Router } from "express";
import { db } from "@workspace/db";
import { fcEstimatesTable, fcCustomersTable, fcJobsTable, fcActivityTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  CreateEstimateBody,
  UpdateEstimateBody,
  GetEstimateParams,
  DeleteEstimateParams,
  ListEstimatesQueryParams,
  ConvertEstimateToJobParams,
} from "@workspace/api-zod";

const router = Router();

type LineItemInput = { service: string; description?: string; qty: number; unitPrice: number };

function calcTotals(lineItems: LineItemInput[], taxPct: number) {
  const items = lineItems.map((li, i) => ({
    id: i + 1,
    service: li.service,
    description: li.description ?? "",
    qty: li.qty,
    unitPrice: li.unitPrice,
    total: li.qty * li.unitPrice,
  }));
  const subtotal = items.reduce((sum, li) => sum + li.total, 0);
  const total = subtotal * (1 + taxPct / 100);
  return { items, subtotal, total };
}

function formatEstimate(e: typeof fcEstimatesTable.$inferSelect, customerName: string) {
  return {
    id: e.id,
    customerId: e.customerId,
    customerName,
    contact: e.contact ?? "",
    techName: e.techName,
    status: e.status,
    created: e.created,
    validUntil: e.validUntil,
    sentDate: e.sentDate ?? null,
    acceptedDate: e.acceptedDate ?? null,
    lineItems: e.lineItems,
    subtotal: Number(e.subtotal),
    taxPct: Number(e.taxPct),
    total: Number(e.total),
    notes: e.notes ?? "",
    convertedJobId: e.convertedJobId ?? null,
  };
}

router.get("/estimates", async (req, res) => {
  const params = ListEstimatesQueryParams.parse(req.query);
  const customers = await db.select().from(fcCustomersTable);
  const customerMap = Object.fromEntries(customers.map(c => [c.id, c.name]));
  let estimates = await db.select().from(fcEstimatesTable).orderBy(fcEstimatesTable.createdAt);
  if (params.status) estimates = estimates.filter(e => e.status === params.status);
  if (params.customerId) estimates = estimates.filter(e => e.customerId === params.customerId);
  res.json(estimates.map(e => formatEstimate(e, customerMap[e.customerId] ?? "Unknown")));
});

router.post("/estimates", async (req, res) => {
  const body = CreateEstimateBody.parse(req.body);
  const today = new Date().toISOString().split("T")[0];
  const lineItemsInput = (body.lineItems ?? []) as LineItemInput[];
  const { items, subtotal, total } = calcTotals(lineItemsInput, body.taxPct ?? 6);
  const [row] = await db.insert(fcEstimatesTable).values({
    customerId: body.customerId,
    contact: body.contact ?? null,
    techName: body.techName,
    status: "draft",
    created: today,
    validUntil: body.validUntil,
    lineItems: items,
    subtotal: String(subtotal),
    taxPct: String(body.taxPct ?? 6),
    total: String(total),
    notes: body.notes ?? null,
  }).returning();
  const [customer] = await db.select().from(fcCustomersTable).where(eq(fcCustomersTable.id, body.customerId));
  await db.insert(fcActivityTable).values({
    type: "estimate_created",
    description: `Estimate created for ${customer?.name ?? "customer"}`,
    actorName: body.techName,
    actorRole: "manager",
    linkedId: row.id,
    linkedType: "estimate",
  });
  res.status(201).json(formatEstimate(row, customer?.name ?? "Unknown"));
});

router.get("/estimates/:id", async (req, res) => {
  const { id } = GetEstimateParams.parse({ id: Number(req.params.id) });
  const [row] = await db.select().from(fcEstimatesTable).where(eq(fcEstimatesTable.id, id));
  if (!row) return res.status(404).json({ error: "Estimate not found" });
  const [customer] = await db.select().from(fcCustomersTable).where(eq(fcCustomersTable.id, row.customerId));
  return res.json(formatEstimate(row, customer?.name ?? "Unknown"));
});

router.patch("/estimates/:id", async (req, res) => {
  const { id } = GetEstimateParams.parse({ id: Number(req.params.id) });
  const body = UpdateEstimateBody.parse(req.body);
  const updates: Record<string, unknown> = {};
  if (body.status !== undefined) updates.status = body.status;
  if (body.techName !== undefined) updates.techName = body.techName;
  if (body.validUntil !== undefined) updates.validUntil = body.validUntil;
  if (body.taxPct !== undefined) updates.taxPct = String(body.taxPct);
  if (body.notes !== undefined) updates.notes = body.notes;
  if (body.lineItems !== undefined) {
    const { items, subtotal, total } = calcTotals(body.lineItems as LineItemInput[], body.taxPct ?? 6);
    updates.lineItems = items;
    updates.subtotal = String(subtotal);
    updates.total = String(total);
  }
  const [row] = await db.update(fcEstimatesTable).set(updates).where(eq(fcEstimatesTable.id, id)).returning();
  if (!row) return res.status(404).json({ error: "Estimate not found" });
  const [customer] = await db.select().from(fcCustomersTable).where(eq(fcCustomersTable.id, row.customerId));
  return res.json(formatEstimate(row, customer?.name ?? "Unknown"));
});

router.delete("/estimates/:id", async (req, res) => {
  const { id } = DeleteEstimateParams.parse({ id: Number(req.params.id) });
  await db.delete(fcEstimatesTable).where(eq(fcEstimatesTable.id, id));
  res.status(204).send();
});

router.post("/estimates/:id/convert", async (req, res) => {
  const { id } = ConvertEstimateToJobParams.parse({ id: Number(req.params.id) });
  const [estimate] = await db.select().from(fcEstimatesTable).where(eq(fcEstimatesTable.id, id));
  if (!estimate) return res.status(404).json({ error: "Estimate not found" });
  const today = new Date().toISOString().split("T")[0];
  const [job] = await db.insert(fcJobsTable).values({
    customerId: estimate.customerId,
    serviceType: estimate.lineItems[0]?.service ?? "General Service",
    scheduledDate: today,
    scheduledTime: "09:00",
    status: "pending",
    priority: "medium",
    revenue: String(estimate.total),
    certRequired: "any",
    estimateId: estimate.id,
  }).returning();
  await db.update(fcEstimatesTable).set({ status: "converted", convertedJobId: job.id }).where(eq(fcEstimatesTable.id, id));
  const [customer] = await db.select().from(fcCustomersTable).where(eq(fcCustomersTable.id, estimate.customerId));
  await db.insert(fcActivityTable).values({
    type: "estimate_converted",
    description: `Estimate converted to job for ${customer?.name ?? "customer"}`,
    actorName: estimate.techName,
    actorRole: "manager",
    linkedId: job.id,
    linkedType: "job",
  });
  const emps = await db.select().from(fcCustomersTable);
  const { fcEmployeesTable } = await import("@workspace/db");
  const employees = await db.select().from(fcEmployeesTable);
  const customers = await db.select().from(fcCustomersTable);
  const customerMap = Object.fromEntries(customers.map(c => [c.id, c.name]));
  const empMap = Object.fromEntries(employees.map(e => [e.id, e.name]));
  return res.json({
    id: job.id,
    customerId: job.customerId,
    customerName: customerMap[job.customerId] ?? "Unknown",
    employeeId: job.employeeId ?? null,
    techName: job.employeeId ? (empMap[job.employeeId] ?? "") : "",
    serviceType: job.serviceType,
    description: job.description ?? "",
    scheduledDate: job.scheduledDate,
    scheduledTime: job.scheduledTime,
    status: job.status,
    priority: job.priority,
    revenue: Number(job.revenue),
    certRequired: job.certRequired,
    recurring: job.recurring,
    recurringInterval: job.recurringInterval ?? null,
    notes: job.notes ?? "",
    completedAt: null,
    invoiceId: null,
    estimateId: job.estimateId ?? null,
  });
});

export default router;
