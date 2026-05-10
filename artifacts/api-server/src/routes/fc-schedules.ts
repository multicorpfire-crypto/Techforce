import { Router } from "express";
import { db } from "@workspace/db";
import { fcJobsTable, fcEmployeesTable, fcCustomersTable } from "@workspace/db";
import { eq, and, gte, lte } from "drizzle-orm";
import { ListSchedulesQueryParams } from "@workspace/api-zod";

const router = Router();

router.get("/schedules", async (req, res) => {
  const params = ListSchedulesQueryParams.parse(req.query);
  const emps = await db.select().from(fcEmployeesTable);
  const customers = await db.select().from(fcCustomersTable);
  const empMap = Object.fromEntries(emps.map(e => [e.id, e.name]));
  const customerMap = Object.fromEntries(customers.map(c => [c.id, c.name]));

  let jobs = await db.select().from(fcJobsTable);
  if (params.weekStart) {
    const start = params.weekStart as string;
    const end = new Date(new Date(start).getTime() + 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
    jobs = jobs.filter(j => j.scheduledDate >= start && j.scheduledDate < end);
  }
  if (params.employeeId) {
    jobs = jobs.filter(j => j.employeeId === params.employeeId);
  }

  let id = 1;
  res.json(jobs.map(j => ({
    id: id++,
    employeeId: j.employeeId ?? 0,
    techName: j.employeeId ? (empMap[j.employeeId] ?? "") : "Unassigned",
    jobId: j.id,
    date: j.scheduledDate,
    startTime: j.scheduledTime,
    endTime: j.scheduledTime,
    serviceType: j.serviceType,
    customerName: customerMap[j.customerId] ?? "Unknown",
    status: j.status,
  })));
});

router.post("/schedules/auto-assign", async (_req, res) => {
  const emps = await db.select().from(fcEmployeesTable).where(eq(fcEmployeesTable.status, "active"));
  const unassigned = await db.select().from(fcJobsTable).where(eq(fcJobsTable.status, "pending"));
  const noTech = unassigned.filter(j => !j.employeeId);

  let assigned = 0;
  for (const job of noTech) {
    const eligible = emps.find(e => {
      if (job.certRequired === "any") return true;
      return e.certType === job.certRequired;
    });
    if (eligible) {
      await db.update(fcJobsTable).set({ employeeId: eligible.id }).where(eq(fcJobsTable.id, job.id));
      assigned++;
    }
  }

  res.json({
    assigned,
    skipped: noTech.length - assigned,
    message: `Assigned ${assigned} jobs. ${noTech.length - assigned} could not be assigned.`,
  });
});

export default router;
