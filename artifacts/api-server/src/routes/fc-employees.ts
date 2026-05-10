import { Router } from "express";
import { db } from "@workspace/db";
import { fcEmployeesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  CreateEmployeeBody,
  UpdateEmployeeBody,
  GetEmployeeParams,
  DeleteEmployeeParams,
  GetEmployeeScheduleParams,
  GetEmployeeScheduleQueryParams,
} from "@workspace/api-zod";
import { fcJobsTable, fcCustomersTable } from "@workspace/db";

const router = Router();

function shopDaysForCert(certType: string): number {
  if (certType === "suppression") return 2;
  if (certType === "sprinkler") return 3;
  if (certType === "extinguisher") return 5;
  if (certType === "helper") return 12;
  return 0;
}

function formatEmployee(e: typeof fcEmployeesTable.$inferSelect) {
  return {
    id: e.id,
    name: e.name,
    email: e.email ?? "",
    phone: e.phone ?? "",
    role: e.role,
    certType: e.certType,
    salary: Number(e.salary),
    billableRate: Number(e.billableRate),
    shopDaysAllowed: e.shopDaysAllowed,
    shopDaysUsedYtd: e.shopDaysUsedYtd,
    utilizationPct: Number(e.utilizationPct),
    status: e.status,
    hireDate: e.hireDate ?? "",
    notes: e.notes ?? "",
  };
}

router.get("/employees", async (req, res) => {
  const rows = await db.select().from(fcEmployeesTable).orderBy(fcEmployeesTable.name);
  res.json(rows.map(formatEmployee));
});

router.post("/employees", async (req, res) => {
  const body = CreateEmployeeBody.parse(req.body);
  const shopDaysAllowed = shopDaysForCert(body.certType as string);
  const [row] = await db.insert(fcEmployeesTable).values({
    name: body.name,
    email: body.email ?? null,
    phone: body.phone ?? null,
    role: body.role as string,
    certType: body.certType as string,
    salary: String(body.salary),
    billableRate: String(body.billableRate),
    shopDaysAllowed: body.shopDaysAllowed ?? shopDaysAllowed,
    shopDaysUsedYtd: 0,
    utilizationPct: "0",
    status: "active",
    hireDate: body.hireDate ?? null,
    notes: body.notes ?? null,
  }).returning();
  res.status(201).json(formatEmployee(row));
});

router.get("/employees/:id", async (req, res) => {
  const { id } = GetEmployeeParams.parse({ id: Number(req.params.id) });
  const [row] = await db.select().from(fcEmployeesTable).where(eq(fcEmployeesTable.id, id));
  if (!row) return res.status(404).json({ error: "Employee not found" });
  return res.json(formatEmployee(row));
});

router.patch("/employees/:id", async (req, res) => {
  const { id } = GetEmployeeParams.parse({ id: Number(req.params.id) });
  const body = UpdateEmployeeBody.parse(req.body);
  const updates: Record<string, unknown> = {};
  if (body.name !== undefined) updates.name = body.name;
  if (body.email !== undefined) updates.email = body.email;
  if (body.phone !== undefined) updates.phone = body.phone;
  if (body.role !== undefined) updates.role = body.role;
  if (body.certType !== undefined) {
    updates.certType = body.certType;
    updates.shopDaysAllowed = shopDaysForCert(body.certType as string);
  }
  if (body.salary !== undefined) updates.salary = String(body.salary);
  if (body.billableRate !== undefined) updates.billableRate = String(body.billableRate);
  if (body.shopDaysAllowed !== undefined) updates.shopDaysAllowed = body.shopDaysAllowed;
  if (body.shopDaysUsedYtd !== undefined) updates.shopDaysUsedYtd = body.shopDaysUsedYtd;
  if (body.utilizationPct !== undefined) updates.utilizationPct = String(body.utilizationPct);
  if (body.status !== undefined) updates.status = body.status;
  if (body.notes !== undefined) updates.notes = body.notes;
  if (Object.keys(updates).length === 0) return res.status(400).json({ error: "No fields to update" });
  const [row] = await db.update(fcEmployeesTable).set(updates).where(eq(fcEmployeesTable.id, id)).returning();
  if (!row) return res.status(404).json({ error: "Employee not found" });
  return res.json(formatEmployee(row));
});

router.delete("/employees/:id", async (req, res) => {
  const { id } = DeleteEmployeeParams.parse({ id: Number(req.params.id) });
  await db.delete(fcEmployeesTable).where(eq(fcEmployeesTable.id, id));
  res.status(204).send();
});

router.get("/employees/:id/schedule", async (req, res) => {
  const { id } = GetEmployeeScheduleParams.parse({ id: Number(req.params.id) });
  const { date } = GetEmployeeScheduleQueryParams.parse(req.query);
  const [emp] = await db.select().from(fcEmployeesTable).where(eq(fcEmployeesTable.id, id));
  const customers = await db.select().from(fcCustomersTable);
  const customerMap = Object.fromEntries(customers.map(c => [c.id, c]));
  const { and, eq: eqDrizzle } = await import("drizzle-orm");
  const jobs = date
    ? await db.select().from(fcJobsTable).where(and(eqDrizzle(fcJobsTable.employeeId, id), eqDrizzle(fcJobsTable.scheduledDate, date as string)))
    : await db.select().from(fcJobsTable).where(eqDrizzle(fcJobsTable.employeeId, id));
  res.json(jobs.map(j => ({
    id: j.id,
    customerId: j.customerId,
    customerName: customerMap[j.customerId]?.name ?? "Unknown",
    employeeId: j.employeeId,
    techName: emp?.name ?? "",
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

export default router;
