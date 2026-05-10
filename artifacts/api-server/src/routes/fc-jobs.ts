import { Router } from "express";
import { db } from "@workspace/db";
import { fcJobsTable, fcCustomersTable, fcEmployeesTable, fcActivityTable } from "@workspace/db";
import { eq, and, inArray } from "drizzle-orm";
import {
  CreateJobBody,
  UpdateJobBody,
  GetJobParams,
  DeleteJobParams,
  ListJobsQueryParams,
  GetDispatchBoardQueryParams,
} from "@workspace/api-zod";

const router = Router();

async function enrichJob(j: typeof fcJobsTable.$inferSelect, customers: typeof fcCustomersTable.$inferSelect[], emps: typeof fcEmployeesTable.$inferSelect[]) {
  const customer = customers.find(c => c.id === j.customerId);
  const emp = emps.find(e => e.id === j.employeeId);
  return {
    id: j.id,
    customerId: j.customerId,
    customerName: customer?.name ?? "Unknown",
    employeeId: j.employeeId ?? null,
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
  };
}

router.get("/jobs/dispatch", async (req, res) => {
  const { date } = GetDispatchBoardQueryParams.parse(req.query);
  const customers = await db.select().from(fcCustomersTable);
  const emps = await db.select().from(fcEmployeesTable).where(eq(fcEmployeesTable.status, "active"));
  let jobs: typeof fcJobsTable.$inferSelect[];
  if (date) {
    jobs = await db.select().from(fcJobsTable).where(eq(fcJobsTable.scheduledDate, date as string));
  } else {
    jobs = await db.select().from(fcJobsTable);
  }
  const rows = await Promise.all(emps.map(async emp => ({
    employeeId: emp.id,
    techName: emp.name,
    certType: emp.certType,
    jobs: await Promise.all(jobs.filter(j => j.employeeId === emp.id).map(j => enrichJob(j, customers, emps))),
  })));
  res.json(rows);
});

router.get("/jobs", async (req, res) => {
  const params = ListJobsQueryParams.parse(req.query);
  const customers = await db.select().from(fcCustomersTable);
  const emps = await db.select().from(fcEmployeesTable);
  let jobs = await db.select().from(fcJobsTable);
  if (params.status) jobs = jobs.filter(j => j.status === params.status);
  if (params.employeeId) jobs = jobs.filter(j => j.employeeId === params.employeeId);
  if (params.customerId) jobs = jobs.filter(j => j.customerId === params.customerId);
  if (params.date) jobs = jobs.filter(j => j.scheduledDate === params.date);
  const enriched = await Promise.all(jobs.map(j => enrichJob(j, customers, emps)));
  res.json(enriched);
});

router.post("/jobs", async (req, res) => {
  const body = CreateJobBody.parse(req.body);
  const today = new Date().toISOString().split("T")[0];
  const [job] = await db.insert(fcJobsTable).values({
    customerId: body.customerId,
    employeeId: body.employeeId ?? null,
    serviceType: body.serviceType,
    description: body.description ?? null,
    scheduledDate: body.scheduledDate,
    scheduledTime: body.scheduledTime,
    status: (body.status as string) ?? "pending",
    priority: (body.priority as string) ?? "medium",
    revenue: String(body.revenue),
    certRequired: body.certRequired,
    recurring: body.recurring ?? false,
    recurringInterval: (body.recurringInterval as string) ?? null,
    notes: body.notes ?? null,
    estimateId: body.estimateId ?? null,
  }).returning();

  // Log activity
  await db.insert(fcActivityTable).values({
    type: "job_created",
    description: `New job created for service: ${body.serviceType}`,
    actorName: "System",
    actorRole: "manager",
    linkedId: job.id,
    linkedType: "job",
  });

  // Update customer job count
  await db.update(fcCustomersTable)
    .set({ jobCount: ((await db.select().from(fcCustomersTable).where(eq(fcCustomersTable.id, body.customerId)))[0]?.jobCount ?? 0) + 1 })
    .where(eq(fcCustomersTable.id, body.customerId));

  const customers = await db.select().from(fcCustomersTable);
  const emps = await db.select().from(fcEmployeesTable);
  res.status(201).json(await enrichJob(job, customers, emps));
});

router.get("/jobs/:id", async (req, res) => {
  const { id } = GetJobParams.parse({ id: Number(req.params.id) });
  const [job] = await db.select().from(fcJobsTable).where(eq(fcJobsTable.id, id));
  if (!job) return res.status(404).json({ error: "Job not found" });
  const customers = await db.select().from(fcCustomersTable);
  const emps = await db.select().from(fcEmployeesTable);
  return res.json(await enrichJob(job, customers, emps));
});

router.patch("/jobs/:id", async (req, res) => {
  const { id } = GetJobParams.parse({ id: Number(req.params.id) });
  const body = UpdateJobBody.parse(req.body);
  const updates: Record<string, unknown> = {};
  if (body.employeeId !== undefined) updates.employeeId = body.employeeId;
  if (body.serviceType !== undefined) updates.serviceType = body.serviceType;
  if (body.description !== undefined) updates.description = body.description;
  if (body.scheduledDate !== undefined) updates.scheduledDate = body.scheduledDate;
  if (body.scheduledTime !== undefined) updates.scheduledTime = body.scheduledTime;
  if (body.status !== undefined) {
    updates.status = body.status;
    if (body.status === "completed") {
      updates.completedAt = new Date();
    }
  }
  if (body.priority !== undefined) updates.priority = body.priority;
  if (body.revenue !== undefined) updates.revenue = String(body.revenue);
  if (body.notes !== undefined) updates.notes = body.notes;
  const [job] = await db.update(fcJobsTable).set(updates).where(eq(fcJobsTable.id, id)).returning();
  if (!job) return res.status(404).json({ error: "Job not found" });

  if (body.status) {
    await db.insert(fcActivityTable).values({
      type: "job_updated",
      description: `Job #${id} status changed to ${body.status}`,
      actorName: "System",
      actorRole: "manager",
      linkedId: id,
      linkedType: "job",
    });
  }

  const customers = await db.select().from(fcCustomersTable);
  const emps = await db.select().from(fcEmployeesTable);
  return res.json(await enrichJob(job, customers, emps));
});

router.delete("/jobs/:id", async (req, res) => {
  const { id } = DeleteJobParams.parse({ id: Number(req.params.id) });
  await db.delete(fcJobsTable).where(eq(fcJobsTable.id, id));
  res.status(204).send();
});

export default router;
