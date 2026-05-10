import { Router } from "express";
import { db } from "@workspace/db";
import {
  fcJobsTable,
  fcInvoicesTable,
  fcEstimatesTable,
  fcEmployeesTable,
  fcCustomersTable,
  fcActivityTable,
} from "@workspace/db";
import { eq, and, gte, lte } from "drizzle-orm";

const router = Router();

router.get("/dashboard/summary", async (_req, res) => {
  const today = new Date().toISOString().split("T")[0];
  const thirtyAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

  const [allJobs, allInvoices, allEstimates, allEmployees] = await Promise.all([
    db.select().from(fcJobsTable),
    db.select().from(fcInvoicesTable),
    db.select().from(fcEstimatesTable),
    db.select().from(fcEmployeesTable),
  ]);

  const jobsToday = allJobs.filter(j => j.scheduledDate === today).length;
  const revenue30d = allInvoices
    .filter(i => i.status === "paid" && i.paidDate && i.paidDate >= thirtyAgo)
    .reduce((s, i) => s + Number(i.total), 0);
  const outstanding = allInvoices
    .filter(i => i.status === "sent" || i.status === "draft")
    .reduce((s, i) => s + Number(i.total), 0);
  const techsActive = allEmployees.filter(e => e.status === "active" && e.role !== "admin").length;
  const estimatesOpen = allEstimates.filter(e => e.status === "draft" || e.status === "sent").length;
  const overdueInvoices = allInvoices.filter(i => i.status === "overdue").length;
  const completedThisWeek = allJobs.filter(j => j.status === "completed" && j.completedAt && j.completedAt >= new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)).length;
  const utilization = allEmployees.length > 0
    ? allEmployees.reduce((s, e) => s + Number(e.utilizationPct), 0) / allEmployees.length
    : 0;

  res.json({
    jobsToday,
    revenue30d,
    outstanding,
    techsActive,
    estimatesOpen,
    overdueInvoices,
    utilization,
    completedThisWeek,
  });
});

router.get("/dashboard/revenue-by-service", async (_req, res) => {
  const jobs = await db.select().from(fcJobsTable).where(eq(fcJobsTable.status, "completed"));
  const byService = jobs.reduce((acc, j) => {
    const key = j.serviceType;
    if (!acc[key]) acc[key] = { serviceType: key, revenue: 0, jobCount: 0 };
    acc[key].revenue += Number(j.revenue);
    acc[key].jobCount += 1;
    return acc;
  }, {} as Record<string, { serviceType: string; revenue: number; jobCount: number }>);
  res.json(Object.values(byService));
});

router.get("/dashboard/employee-roi", async (_req, res) => {
  const [employees, jobs] = await Promise.all([
    db.select().from(fcEmployeesTable),
    db.select().from(fcJobsTable).where(eq(fcJobsTable.status, "completed")),
  ]);

  const res2 = employees.map(e => {
    const empJobs = jobs.filter(j => j.employeeId === e.id);
    const revenue = empJobs.reduce((s, j) => s + Number(j.revenue), 0);
    const salary = Number(e.salary);
    const burdenCost = (salary * 1.3 + 10000) / 260 * 260;
    const profit = revenue - burdenCost;
    const margin = revenue > 0 ? (profit / revenue) * 100 : 0;
    return {
      employeeId: e.id,
      name: e.name,
      role: e.role,
      revenue,
      burdenCost,
      profit,
      margin,
      jobCount: empJobs.length,
    };
  });
  res.json(res2);
});

router.get("/dashboard/jobs-by-status", async (_req, res) => {
  const jobs = await db.select().from(fcJobsTable);
  const counts = jobs.reduce((acc, j) => {
    acc[j.status] = (acc[j.status] ?? 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  res.json(Object.entries(counts).map(([status, count]) => ({ status, count })));
});

router.get("/dashboard/upcoming-jobs", async (_req, res) => {
  const today = new Date().toISOString().split("T")[0];
  const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
  const jobs = await db.select().from(fcJobsTable);
  const upcomingJobs = jobs.filter(j => j.scheduledDate >= today && j.scheduledDate <= nextWeek && j.status !== "cancelled");
  const customers = await db.select().from(fcCustomersTable);
  const emps = await db.select().from(fcEmployeesTable);
  const customerMap = Object.fromEntries(customers.map(c => [c.id, c.name]));
  const empMap = Object.fromEntries(emps.map(e => [e.id, e.name]));
  res.json(upcomingJobs.map(j => ({
    id: j.id,
    customerId: j.customerId,
    customerName: customerMap[j.customerId] ?? "Unknown",
    employeeId: j.employeeId ?? null,
    techName: j.employeeId ? (empMap[j.employeeId] ?? "") : "",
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
