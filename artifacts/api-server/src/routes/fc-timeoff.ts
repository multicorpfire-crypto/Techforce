import { Router } from "express";
import { db } from "@workspace/db";
import { fcTimeoffTable, fcEmployeesTable, fcActivityTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import {
  CreateTimeoffBody,
  ReviewTimeoffBody,
  ListTimeoffQueryParams,
  ReviewTimeoffParams,
} from "@workspace/api-zod";

const router = Router();

function formatRequest(r: typeof fcTimeoffTable.$inferSelect, employeeName: string) {
  return {
    id: r.id,
    employeeId: r.employeeId,
    employeeName,
    type: r.type,
    startDate: r.startDate,
    endDate: r.endDate,
    status: r.status,
    reason: r.reason,
    reviewedBy: r.reviewedBy ?? null,
    reviewNote: r.reviewNote ?? null,
    createdAt: r.createdAt.toISOString(),
  };
}

router.get("/timeoff", async (req, res) => {
  const params = ListTimeoffQueryParams.parse(req.query);
  const emps = await db.select().from(fcEmployeesTable);
  const empMap = Object.fromEntries(emps.map(e => [e.id, e.name]));
  let requests = await db.select().from(fcTimeoffTable).orderBy(fcTimeoffTable.createdAt);
  if (params.employeeId) requests = requests.filter(r => r.employeeId === params.employeeId);
  if (params.status) requests = requests.filter(r => r.status === params.status);
  res.json(requests.map(r => formatRequest(r, empMap[r.employeeId] ?? "Unknown")));
});

router.post("/timeoff", async (req, res) => {
  const body = CreateTimeoffBody.parse(req.body);
  const employeeId = Number(req.query.userId ?? 1);
  const [emp] = await db.select().from(fcEmployeesTable).where(eq(fcEmployeesTable.id, employeeId));
  const [row] = await db.insert(fcTimeoffTable).values({
    employeeId,
    type: body.type,
    startDate: body.startDate,
    endDate: body.endDate,
    status: "pending",
    reason: body.reason,
  }).returning();
  await db.insert(fcActivityTable).values({
    type: "timeoff_requested",
    description: `${emp?.name ?? "Employee"} requested ${body.type === "shop_day" ? "shop day" : "time off"}: ${body.startDate} to ${body.endDate}`,
    actorName: emp?.name ?? "Employee",
    actorRole: "technician",
    linkedId: row.id,
    linkedType: "timeoff",
  });
  res.status(201).json(formatRequest(row, emp?.name ?? "Unknown"));
});

router.post("/timeoff/:id/review", async (req, res) => {
  const { id } = ReviewTimeoffParams.parse({ id: Number(req.params.id) });
  const body = ReviewTimeoffBody.parse(req.body);
  const [row] = await db.update(fcTimeoffTable).set({
    status: body.decision,
    reviewedBy: "Manager",
    reviewNote: body.reviewNote ?? null,
  }).where(eq(fcTimeoffTable.id, id)).returning();
  if (!row) return res.status(404).json({ error: "Request not found" });
  const [emp] = await db.select().from(fcEmployeesTable).where(eq(fcEmployeesTable.id, row.employeeId));
  await db.insert(fcActivityTable).values({
    type: "timeoff_reviewed",
    description: `Time-off request for ${emp?.name ?? "employee"} ${body.decision}`,
    actorName: "Manager",
    actorRole: "manager",
    linkedId: id,
    linkedType: "timeoff",
  });
  return res.json(formatRequest(row, emp?.name ?? "Unknown"));
});

export default router;
