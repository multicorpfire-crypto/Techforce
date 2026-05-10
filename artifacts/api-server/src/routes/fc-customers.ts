import { Router } from "express";
import { db } from "@workspace/db";
import { fcCustomersTable, fcJobsTable, fcInvoicesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  CreateCustomerBody,
  UpdateCustomerBody,
  GetCustomerParams,
  DeleteCustomerParams,
  GetCustomerJobsParams,
  GetCustomerInvoicesParams,
} from "@workspace/api-zod";

const router = Router();

function formatCustomer(c: typeof fcCustomersTable.$inferSelect) {
  return {
    id: c.id,
    name: c.name,
    type: c.type,
    contact: c.contact,
    phone: c.phone,
    email: c.email ?? "",
    address: c.address,
    contractStatus: c.contractStatus,
    contractExpiry: c.contractExpiry ?? null,
    revenueYtd: Number(c.revenueYtd),
    jobCount: c.jobCount,
    extinguisherRate: c.extinguisherRate ? String(c.extinguisherRate) : null,
    suppressionRate: c.suppressionRate ? String(c.suppressionRate) : null,
    sprinklerRate: c.sprinklerRate ? String(c.sprinklerRate) : null,
    exitLightRate: c.exitLightRate ? String(c.exitLightRate) : null,
    notes: c.notes ?? "",
  };
}

router.get("/customers", async (_req, res) => {
  const rows = await db.select().from(fcCustomersTable).orderBy(fcCustomersTable.name);
  res.json(rows.map(formatCustomer));
});

router.post("/customers", async (req, res) => {
  const body = CreateCustomerBody.parse(req.body);
  const [row] = await db.insert(fcCustomersTable).values({
    name: body.name,
    type: body.type as string,
    contact: body.contact,
    phone: body.phone,
    email: body.email ?? null,
    address: body.address,
    contractStatus: (body.contractStatus as string) ?? "active",
    contractExpiry: (body.contractExpiry as string) ?? null,
    revenueYtd: "0",
    jobCount: 0,
    extinguisherRate: (body.extinguisherRate as string) ?? null,
    suppressionRate: (body.suppressionRate as string) ?? null,
    sprinklerRate: (body.sprinklerRate as string) ?? null,
    exitLightRate: (body.exitLightRate as string) ?? null,
    notes: body.notes ?? null,
  }).returning();
  res.status(201).json(formatCustomer(row));
});

router.get("/customers/:id", async (req, res) => {
  const { id } = GetCustomerParams.parse({ id: Number(req.params.id) });
  const [row] = await db.select().from(fcCustomersTable).where(eq(fcCustomersTable.id, id));
  if (!row) return res.status(404).json({ error: "Customer not found" });
  return res.json(formatCustomer(row));
});

router.patch("/customers/:id", async (req, res) => {
  const { id } = GetCustomerParams.parse({ id: Number(req.params.id) });
  const body = UpdateCustomerBody.parse(req.body);
  const updates: Record<string, unknown> = {};
  if (body.name !== undefined) updates.name = body.name;
  if (body.type !== undefined) updates.type = body.type;
  if (body.contact !== undefined) updates.contact = body.contact;
  if (body.phone !== undefined) updates.phone = body.phone;
  if (body.email !== undefined) updates.email = body.email;
  if (body.address !== undefined) updates.address = body.address;
  if (body.contractStatus !== undefined) updates.contractStatus = body.contractStatus;
  if (body.contractExpiry !== undefined) updates.contractExpiry = body.contractExpiry;
  if (body.extinguisherRate !== undefined) updates.extinguisherRate = body.extinguisherRate;
  if (body.suppressionRate !== undefined) updates.suppressionRate = body.suppressionRate;
  if (body.sprinklerRate !== undefined) updates.sprinklerRate = body.sprinklerRate;
  if (body.exitLightRate !== undefined) updates.exitLightRate = body.exitLightRate;
  if (body.notes !== undefined) updates.notes = body.notes;
  if (Object.keys(updates).length === 0) return res.status(400).json({ error: "No fields to update" });
  const [row] = await db.update(fcCustomersTable).set(updates).where(eq(fcCustomersTable.id, id)).returning();
  if (!row) return res.status(404).json({ error: "Customer not found" });
  return res.json(formatCustomer(row));
});

router.delete("/customers/:id", async (req, res) => {
  const { id } = DeleteCustomerParams.parse({ id: Number(req.params.id) });
  await db.delete(fcCustomersTable).where(eq(fcCustomersTable.id, id));
  res.status(204).send();
});

router.get("/customers/:id/jobs", async (req, res) => {
  const { id } = GetCustomerJobsParams.parse({ id: Number(req.params.id) });
  const [customer] = await db.select().from(fcCustomersTable).where(eq(fcCustomersTable.id, id));
  const employees = await db.select().from(fcCustomersTable); // reuse below
  const { fcEmployeesTable } = await import("@workspace/db");
  const emps = await db.select().from(fcEmployeesTable);
  const empMap = Object.fromEntries(emps.map(e => [e.id, e]));
  const jobs = await db.select().from(fcJobsTable).where(eq(fcJobsTable.customerId, id));
  res.json(jobs.map(j => ({
    id: j.id,
    customerId: j.customerId,
    customerName: customer?.name ?? "Unknown",
    employeeId: j.employeeId,
    techName: j.employeeId ? (empMap[j.employeeId]?.name ?? "") : "",
    serviceType: j.serviceType,
    description: j.description ?? "",
    scheduledDate: j.scheduledDate,
    scheduledTime: j.scheduledTime,
    status: j.status,
    priority: j.priority,
    revenue: Number(j.revenue),
    certRequired: j.certRequired,
    recurring: j.recurring,
    recurringInterval: j.recurringInterval ?? null,
    notes: j.notes ?? "",
    completedAt: j.completedAt?.toISOString() ?? null,
    invoiceId: j.invoiceId ?? null,
    estimateId: j.estimateId ?? null,
  })));
});

router.get("/customers/:id/invoices", async (req, res) => {
  const { id } = GetCustomerInvoicesParams.parse({ id: Number(req.params.id) });
  const [customer] = await db.select().from(fcCustomersTable).where(eq(fcCustomersTable.id, id));
  const invoices = await db.select().from(fcInvoicesTable).where(eq(fcInvoicesTable.customerId, id));
  res.json(invoices.map(inv => ({
    id: inv.id,
    customerId: inv.customerId,
    customerName: customer?.name ?? "Unknown",
    techName: inv.techName,
    jobId: inv.jobId ?? null,
    estimateId: inv.estimateId ?? null,
    status: inv.status,
    issued: inv.issued,
    due: inv.due,
    paidDate: inv.paidDate ?? null,
    paymentMethod: inv.paymentMethod ?? null,
    lineItems: inv.lineItems,
    subtotal: Number(inv.subtotal),
    taxPct: Number(inv.taxPct),
    total: Number(inv.total),
    notes: inv.notes ?? "",
    reminderSent: inv.reminderSent,
  })));
});

export default router;
