import { Router } from "express";
import { db } from "@workspace/db";
import { fcInvoicesTable, fcCustomersTable, fcActivityTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  CreateInvoiceBody,
  UpdateInvoiceBody,
  GetInvoiceParams,
  ListInvoicesQueryParams,
  RecordPaymentParams,
  RecordPaymentBody,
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

function formatInvoice(inv: typeof fcInvoicesTable.$inferSelect, customerName: string) {
  return {
    id: inv.id,
    customerId: inv.customerId,
    customerName,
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
  };
}

router.get("/invoices", async (req, res) => {
  const params = ListInvoicesQueryParams.parse(req.query);
  const customers = await db.select().from(fcCustomersTable);
  const customerMap = Object.fromEntries(customers.map(c => [c.id, c.name]));
  let invoices = await db.select().from(fcInvoicesTable).orderBy(fcInvoicesTable.createdAt);
  if (params.status) invoices = invoices.filter(i => i.status === params.status);
  if (params.customerId) invoices = invoices.filter(i => i.customerId === params.customerId);
  res.json(invoices.map(inv => formatInvoice(inv, customerMap[inv.customerId] ?? "Unknown")));
});

router.post("/invoices", async (req, res) => {
  const body = CreateInvoiceBody.parse(req.body);
  const today = new Date().toISOString().split("T")[0];
  const lineItemsInput = (body.lineItems ?? []) as LineItemInput[];
  const { items, subtotal, total } = calcTotals(lineItemsInput, body.taxPct ?? 6);
  const [inv] = await db.insert(fcInvoicesTable).values({
    customerId: body.customerId,
    techName: body.techName,
    jobId: body.jobId ?? null,
    estimateId: body.estimateId ?? null,
    status: "draft",
    issued: today,
    due: body.due,
    lineItems: items,
    subtotal: String(subtotal),
    taxPct: String(body.taxPct ?? 6),
    total: String(total),
    notes: body.notes ?? null,
    reminderSent: false,
  }).returning();
  const [customer] = await db.select().from(fcCustomersTable).where(eq(fcCustomersTable.id, body.customerId));
  await db.insert(fcActivityTable).values({
    type: "invoice_created",
    description: `Invoice created for ${customer?.name ?? "customer"} — $${total.toFixed(2)}`,
    actorName: body.techName,
    actorRole: "manager",
    linkedId: inv.id,
    linkedType: "invoice",
  });
  res.status(201).json(formatInvoice(inv, customer?.name ?? "Unknown"));
});

router.get("/invoices/:id", async (req, res) => {
  const { id } = GetInvoiceParams.parse({ id: Number(req.params.id) });
  const [inv] = await db.select().from(fcInvoicesTable).where(eq(fcInvoicesTable.id, id));
  if (!inv) return res.status(404).json({ error: "Invoice not found" });
  const [customer] = await db.select().from(fcCustomersTable).where(eq(fcCustomersTable.id, inv.customerId));
  return res.json(formatInvoice(inv, customer?.name ?? "Unknown"));
});

router.patch("/invoices/:id", async (req, res) => {
  const { id } = GetInvoiceParams.parse({ id: Number(req.params.id) });
  const body = UpdateInvoiceBody.parse(req.body);
  const updates: Record<string, unknown> = {};
  if (body.status !== undefined) updates.status = body.status;
  if (body.due !== undefined) updates.due = body.due;
  if (body.notes !== undefined) updates.notes = body.notes;
  if (body.reminderSent !== undefined) updates.reminderSent = body.reminderSent;
  const [inv] = await db.update(fcInvoicesTable).set(updates).where(eq(fcInvoicesTable.id, id)).returning();
  if (!inv) return res.status(404).json({ error: "Invoice not found" });
  const [customer] = await db.select().from(fcCustomersTable).where(eq(fcCustomersTable.id, inv.customerId));
  return res.json(formatInvoice(inv, customer?.name ?? "Unknown"));
});

router.post("/invoices/:id/record-payment", async (req, res) => {
  const { id } = RecordPaymentParams.parse({ id: Number(req.params.id) });
  const body = RecordPaymentBody.parse(req.body);
  const today = new Date().toISOString().split("T")[0];
  const [inv] = await db.update(fcInvoicesTable).set({
    status: "paid",
    paidDate: body.paidDate ?? today,
    paymentMethod: body.paymentMethod,
  }).where(eq(fcInvoicesTable.id, id)).returning();
  if (!inv) return res.status(404).json({ error: "Invoice not found" });
  const [customer] = await db.select().from(fcCustomersTable).where(eq(fcCustomersTable.id, inv.customerId));
  // Update customer revenue YTD
  const currentRevenue = Number(customer?.revenueYtd ?? 0);
  await db.update(fcCustomersTable)
    .set({ revenueYtd: String(currentRevenue + Number(inv.total)) })
    .where(eq(fcCustomersTable.id, inv.customerId));
  await db.insert(fcActivityTable).values({
    type: "payment_recorded",
    description: `Payment of $${Number(inv.total).toFixed(2)} recorded via ${body.paymentMethod}`,
    actorName: "Manager",
    actorRole: "manager",
    linkedId: id,
    linkedType: "invoice",
  });
  return res.json(formatInvoice(inv, customer?.name ?? "Unknown"));
});

export default router;
