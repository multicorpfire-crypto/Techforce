import { Router } from "express";
import { db } from "@workspace/db";
import { fcEmployeesTable, fcJobsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { GetProfitabilitySummaryQueryParams } from "@workspace/api-zod";

const router = Router();

function burdenRate(salary: number): number {
  return (salary * 1.3 + 10000) / 260;
}

router.get("/profitability/summary", async (req, res) => {
  const params = GetProfitabilitySummaryQueryParams.parse(req.query);
  const employees = await db.select().from(fcEmployeesTable);
  const allJobs = await db.select().from(fcJobsTable).where(eq(fcJobsTable.status, "completed"));

  const rows = employees.map(e => {
    let empJobs = allJobs.filter(j => j.employeeId === e.id);
    if (params.weekStart) {
      const start = params.weekStart as string;
      const end = new Date(new Date(start).getTime() + 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
      empJobs = empJobs.filter(j => j.scheduledDate >= start && j.scheduledDate < end);
    }
    const salary = Number(e.salary);
    const rate = burdenRate(salary);
    const revenue = empJobs.reduce((s, j) => s + Number(j.revenue), 0);
    const daysWorked = empJobs.length;
    const burdenCost = rate * daysWorked;
    const profit = revenue - burdenCost;
    const margin = revenue > 0 ? (profit / revenue) * 100 : 0;
    const utilization = e.shopDaysAllowed > 0
      ? ((260 - e.shopDaysAllowed - e.shopDaysUsedYtd) / 260) * 100
      : 100;
    return {
      employeeId: e.id,
      name: e.name,
      certType: e.certType,
      salary,
      burdenRate: rate,
      shopDaysAllowed: e.shopDaysAllowed,
      shopDaysUsed: e.shopDaysUsedYtd,
      revenue,
      profit,
      margin,
      utilization,
    };
  });

  res.json(rows);
});

router.get("/profitability/shop-calculator", async (_req, res) => {
  const employees = await db.select().from(fcEmployeesTable);
  res.json(employees.map(e => {
    const salary = Number(e.salary);
    const rate = burdenRate(salary);
    return {
      employeeId: e.id,
      name: e.name,
      certType: e.certType,
      shopDaysAllowed: e.shopDaysAllowed,
      shopDaysUsed: e.shopDaysUsedYtd,
      shopDaysRemaining: Math.max(0, e.shopDaysAllowed - e.shopDaysUsedYtd),
      burdenPerDay: rate,
    };
  }));
});

export default router;
