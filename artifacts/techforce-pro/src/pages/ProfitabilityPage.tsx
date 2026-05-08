import { useState, useMemo } from "react";
import {
  TrendingUp, TrendingDown, DollarSign, Users, Fuel,
  Wrench, Calendar, Info, ChevronDown, ToggleLeft, ToggleRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { employees, employeeWeekSchedules } from "@/lib/mockData";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from "recharts";

// ─── Constants ────────────────────────────────────────────────────────────────

const FUEL_PER_BILLABLE_DAY = 85;   // avg fuel cost per billable day per tech
const TOOLS_PER_BILLABLE_DAY = 40;  // tools/consumables per billable day
const PAYROLL_BURDEN_PCT = 0.30;    // 30% on top of salary for taxes, benefits
const WORK_DAYS_PER_YEAR = 260;
const WORK_DAYS_PER_MONTH = 22;
const WORK_DAYS_PER_WEEK = 5;

type Period = "weekly" | "monthly" | "annual";
type MultiDayMode = "average" | "completion";

// ─── Types ───────────────────────────────────────────────────────────────────

interface TechRow {
  id: string;
  name: string;
  role: string;
  salary: number;
  billRate: number;
  utilization: number;
  shopDaysUsed: number;
  shopDaysAllowed: number;
  revenueYTD: number;
  revenueMonth: number;
  status: string;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function dailyCost(salary: number) {
  return (salary * (1 + PAYROLL_BURDEN_PCT)) / WORK_DAYS_PER_YEAR;
}

function formatCurrency(v: number, short = false) {
  if (short && Math.abs(v) >= 1000) {
    return `$${(v / 1000).toFixed(1)}k`;
  }
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(v);
}

function periodMultiplier(period: Period): number {
  if (period === "weekly") return WORK_DAYS_PER_WEEK / WORK_DAYS_PER_YEAR;
  if (period === "monthly") return WORK_DAYS_PER_MONTH / WORK_DAYS_PER_YEAR;
  return 1;
}

function calcTechPnL(tech: TechRow, period: Period, _multiDayMode: MultiDayMode) {
  const mult = periodMultiplier(period);
  const workDays = period === "weekly" ? WORK_DAYS_PER_WEEK : period === "monthly" ? WORK_DAYS_PER_MONTH : WORK_DAYS_PER_YEAR;
  const billableDays = Math.round(workDays * (tech.utilization / 100));
  const shopDays = workDays - billableDays;

  const revenue = tech.billRate * billableDays;
  const salaryCost = tech.salary * mult;
  const burdenCost = tech.salary * PAYROLL_BURDEN_PCT * mult;
  const fuelCost = billableDays * FUEL_PER_BILLABLE_DAY;
  const toolsCost = billableDays * TOOLS_PER_BILLABLE_DAY;
  const totalCost = salaryCost + burdenCost + fuelCost + toolsCost;
  const netProfit = revenue - totalCost;
  const roi = totalCost > 0 ? (netProfit / totalCost) * 100 : 0;

  return { revenue, salaryCost, burdenCost, fuelCost, toolsCost, totalCost, netProfit, roi, billableDays, shopDays };
}

// ─── Weekly Schedule Table ────────────────────────────────────────────────────

function getDayCell(type: string, revenue: number) {
  if (type === "shop") return { label: "SHOP", cls: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300 font-bold" };
  if (type === "training") return { label: "TRAIN", cls: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300" };
  if (type === "off") return { label: "OFF", cls: "bg-muted text-muted-foreground" };
  return { label: `$${revenue.toLocaleString()}`, cls: "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300" };
}

function WeeklyTable({ multiDayMode, onToggle }: { multiDayMode: MultiDayMode; onToggle: () => void }) {
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      <div className="px-4 py-3 border-b flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-foreground">Daily Billable Table — Current Week</h3>
          <p className="text-xs text-muted-foreground mt-0.5">Revenue per tech per day. SHOP days = lost billable time.</p>
        </div>
        <button
          onClick={onToggle}
          className="flex items-center gap-2 text-xs rounded-lg border border-border px-3 py-1.5 hover:bg-accent/50 transition-colors"
        >
          {multiDayMode === "average" ? <ToggleLeft className="size-4 text-primary" /> : <ToggleRight className="size-4 text-primary" />}
          <span className="text-muted-foreground">Multi-day:</span>
          <span className="font-medium">{multiDayMode === "average" ? "Avg across days" : "All on completion"}</span>
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/30">
              <th className="text-left px-4 py-2.5 font-medium text-muted-foreground text-xs w-40">Technician</th>
              {days.map(d => (
                <th key={d} className="text-center px-2 py-2.5 font-medium text-muted-foreground text-xs">{d}</th>
              ))}
              <th className="text-right px-4 py-2.5 font-medium text-muted-foreground text-xs">Week Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/50">
            {employeeWeekSchedules.map(emp => {
              const weekTotal = emp.days.reduce((s, d) => s + d.revenue, 0);
              return (
                <tr key={emp.techId} className="hover:bg-muted/20 transition-colors">
                  <td className="px-4 py-2.5">
                    <div className="font-medium text-foreground text-xs">{emp.techName}</div>
                    <div className="text-[10px] text-muted-foreground">{emp.cert}</div>
                  </td>
                  {emp.days.map((d, i) => {
                    const cell = getDayCell(d.type, d.revenue);
                    return (
                      <td key={i} className="px-2 py-2.5 text-center">
                        <span className={`inline-block rounded-md px-2 py-1 text-[11px] font-medium ${cell.cls}`}>
                          {cell.label}
                        </span>
                      </td>
                    );
                  })}
                  <td className="px-4 py-2.5 text-right">
                    <span className="font-semibold text-sm text-foreground">{formatCurrency(weekTotal)}</span>
                    {emp.shopDaysThisWeek > 0 && (
                      <div className="text-[10px] text-red-500">{emp.shopDaysThisWeek} shop day{emp.shopDaysThisWeek !== 1 ? "s" : ""}</div>
                    )}
                  </td>
                </tr>
              );
            })}
            {/* Totals row */}
            <tr className="bg-muted/40 font-semibold">
              <td className="px-4 py-2.5 text-xs text-foreground">TOTAL</td>
              {days.map((_, i) => {
                const dayTotal = employeeWeekSchedules.reduce((s, emp) => s + (emp.days[i]?.revenue ?? 0), 0);
                return (
                  <td key={i} className="px-2 py-2.5 text-center text-xs text-foreground">
                    {dayTotal > 0 ? formatCurrency(dayTotal, true) : "—"}
                  </td>
                );
              })}
              <td className="px-4 py-2.5 text-right text-foreground">
                {formatCurrency(employeeWeekSchedules.reduce((s, e) => s + e.weekRevenue, 0))}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      {/* Expense rows */}
      <div className="border-t border-border divide-y divide-border/50">
        {[
          { label: "💼 Salary Cost (pro-rated)", icon: Users, value: employees.reduce((s, e) => s + (e.salary / WORK_DAYS_PER_YEAR) * WORK_DAYS_PER_WEEK, 0), cls: "text-muted-foreground" },
          { label: "📊 Payroll Burden (30%)", icon: Users, value: employees.reduce((s, e) => s + (e.salary * PAYROLL_BURDEN_PCT / WORK_DAYS_PER_YEAR) * WORK_DAYS_PER_WEEK, 0), cls: "text-muted-foreground" },
          { label: "⛽ Fuel Costs", icon: Fuel, value: employeeWeekSchedules.reduce((s, e) => s + e.days.filter(d => d.type === "billable").length * FUEL_PER_BILLABLE_DAY, 0), cls: "text-amber-600 dark:text-amber-400" },
          { label: "🔧 Tools & Consumables", icon: Wrench, value: employeeWeekSchedules.reduce((s, e) => s + e.days.filter(d => d.type === "billable").length * TOOLS_PER_BILLABLE_DAY, 0), cls: "text-blue-600 dark:text-blue-400" },
        ].map(row => (
          <div key={row.label} className="px-4 py-2.5 flex items-center justify-between">
            <span className={`text-xs ${row.cls}`}>{row.label}</span>
            <span className={`text-sm font-medium ${row.cls}`}>({formatCurrency(row.value)})</span>
          </div>
        ))}
        <div className="px-4 py-3 flex items-center justify-between bg-muted/30">
          <span className="font-semibold text-sm text-foreground">Net Weekly P&L</span>
          {(() => {
            const rev = employeeWeekSchedules.reduce((s, e) => s + e.weekRevenue, 0);
            const salary = employees.reduce((s, e) => s + (e.salary / WORK_DAYS_PER_YEAR) * WORK_DAYS_PER_WEEK, 0);
            const burden = salary * PAYROLL_BURDEN_PCT;
            const fuel = employeeWeekSchedules.reduce((s, e) => s + e.days.filter(d => d.type === "billable").length * FUEL_PER_BILLABLE_DAY, 0);
            const tools = employeeWeekSchedules.reduce((s, e) => s + e.days.filter(d => d.type === "billable").length * TOOLS_PER_BILLABLE_DAY, 0);
            const net = rev - salary - burden - fuel - tools;
            return (
              <span className={`text-lg font-bold ${net >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-500"}`}>
                {net >= 0 ? "+" : ""}{formatCurrency(net)}
              </span>
            );
          })()}
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export function ProfitabilityPage() {
  const [period, setPeriod] = useState<Period>("monthly");
  const [multiDayMode, setMultiDayMode] = useState<MultiDayMode>("average");

  const techRows: TechRow[] = employees.map(e => ({
    id: e.id, name: e.name, role: e.role, salary: e.salary,
    billRate: e.billRate, utilization: e.utilization,
    shopDaysUsed: e.shopDaysUsed, shopDaysAllowed: e.shopDaysAllowed,
    revenueYTD: e.revenueYTD, revenueMonth: e.revenueThisMonth, status: e.status,
  }));

  const pnlRows = useMemo(() =>
    techRows.map(t => ({ tech: t, ...calcTechPnL(t, period, multiDayMode) })),
    [techRows, period, multiDayMode]
  );

  const totals = useMemo(() => pnlRows.reduce((acc, r) => ({
    revenue: acc.revenue + r.revenue,
    salaryCost: acc.salaryCost + r.salaryCost,
    burdenCost: acc.burdenCost + r.burdenCost,
    fuelCost: acc.fuelCost + r.fuelCost,
    toolsCost: acc.toolsCost + r.toolsCost,
    totalCost: acc.totalCost + r.totalCost,
    netProfit: acc.netProfit + r.netProfit,
  }), { revenue: 0, salaryCost: 0, burdenCost: 0, fuelCost: 0, toolsCost: 0, totalCost: 0, netProfit: 0 }), [pnlRows]);

  const periodLabel = period === "weekly" ? "Weekly" : period === "monthly" ? "Monthly" : "Annual";

  const chartData = pnlRows.map(r => ({
    name: r.tech.name.split(" ")[0],
    Revenue: Math.round(r.revenue),
    "Total Cost": Math.round(r.totalCost),
    "Net Profit": Math.round(r.netProfit),
  }));

  return (
    <div className="space-y-6 max-w-7xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
            <TrendingUp className="size-6 text-primary shrink-0" />
            P&L Engine
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Full profit & loss breakdown — salary, payroll burden, fuel, tools vs. billable revenue
          </p>
        </div>
        <Tabs value={period} onValueChange={v => setPeriod(v as Period)}>
          <TabsList>
            <TabsTrigger value="weekly">Weekly</TabsTrigger>
            <TabsTrigger value="monthly">Monthly</TabsTrigger>
            <TabsTrigger value="annual">Annual</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Formula info */}
      <div className="rounded-xl border border-blue-500/30 bg-blue-500/5 p-3.5 flex gap-3">
        <Info className="size-4 text-blue-500 shrink-0 mt-0.5" />
        <div className="text-sm text-blue-700 dark:text-blue-300">
          <span className="font-semibold">Daily Burden = </span>
          (Salary × 1.30) ÷ 260 working days · +${FUEL_PER_BILLABLE_DAY}/billable day fuel · +${TOOLS_PER_BILLABLE_DAY}/billable day tools & consumables
          <span className="ml-2 font-semibold">Multi-day projects:</span>{" "}
          <button onClick={() => setMultiDayMode(m => m === "average" ? "completion" : "average")} className="underline hover:no-underline">
            {multiDayMode === "average" ? "revenue averaged across all project days" : "all revenue booked on completion day"}
          </button>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: `${periodLabel} Revenue`, value: totals.revenue, icon: DollarSign, color: "text-emerald-600", bg: "bg-emerald-50 dark:bg-emerald-900/20" },
          { label: `${periodLabel} Net Profit`, value: totals.netProfit, icon: totals.netProfit >= 0 ? TrendingUp : TrendingDown, color: totals.netProfit >= 0 ? "text-emerald-600" : "text-red-500", bg: totals.netProfit >= 0 ? "bg-emerald-50 dark:bg-emerald-900/20" : "bg-red-50 dark:bg-red-900/20" },
          { label: `${periodLabel} Fuel Cost`, value: totals.fuelCost, icon: Fuel, color: "text-amber-600", bg: "bg-amber-50 dark:bg-amber-900/20" },
          { label: `${periodLabel} Tools Cost`, value: totals.toolsCost, icon: Wrench, color: "text-blue-600", bg: "bg-blue-50 dark:bg-blue-900/20" },
        ].map(kpi => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label}>
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center gap-3">
                  <div className={`size-10 rounded-lg ${kpi.bg} flex items-center justify-center`}>
                    <Icon className={`size-5 ${kpi.color}`} />
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground">{kpi.label}</div>
                    <div className={`text-xl font-bold ${kpi.color}`}>{formatCurrency(kpi.value, true)}</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Weekly billable table */}
      <WeeklyTable multiDayMode={multiDayMode} onToggle={() => setMultiDayMode(m => m === "average" ? "completion" : "average")} />

      {/* Per-tech P&L table */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="px-4 py-3 border-b">
          <h3 className="font-semibold text-foreground">Per-Technician {periodLabel} P&L</h3>
          <p className="text-xs text-muted-foreground mt-0.5">Revenue vs. full cost breakdown per employee</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Technician</th>
                <th className="text-right px-3 py-2.5 text-xs font-medium text-muted-foreground">Revenue</th>
                <th className="text-right px-3 py-2.5 text-xs font-medium text-muted-foreground">Salary</th>
                <th className="text-right px-3 py-2.5 text-xs font-medium text-muted-foreground">Burden</th>
                <th className="text-right px-3 py-2.5 text-xs font-medium text-muted-foreground">Fuel</th>
                <th className="text-right px-3 py-2.5 text-xs font-medium text-muted-foreground">Tools</th>
                <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground">Net P&L</th>
                <th className="text-right px-3 py-2.5 text-xs font-medium text-muted-foreground">ROI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {pnlRows.map(r => (
                <tr key={r.tech.id} className="hover:bg-muted/20 transition-colors">
                  <td className="px-4 py-3">
                    <div className="font-medium text-foreground text-sm">{r.tech.name}</div>
                    <div className="text-[10px] text-muted-foreground">{r.tech.role} · {r.billableDays}d billable / {r.shopDays}d shop</div>
                  </td>
                  <td className="px-3 py-3 text-right text-emerald-600 dark:text-emerald-400 font-medium">{formatCurrency(r.revenue)}</td>
                  <td className="px-3 py-3 text-right text-muted-foreground">({formatCurrency(r.salaryCost)})</td>
                  <td className="px-3 py-3 text-right text-muted-foreground">({formatCurrency(r.burdenCost)})</td>
                  <td className="px-3 py-3 text-right text-amber-600 dark:text-amber-400">({formatCurrency(r.fuelCost)})</td>
                  <td className="px-3 py-3 text-right text-blue-600 dark:text-blue-400">({formatCurrency(r.toolsCost)})</td>
                  <td className="px-4 py-3 text-right">
                    <span className={`font-bold ${r.netProfit >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-500"}`}>
                      {r.netProfit >= 0 ? "+" : ""}{formatCurrency(r.netProfit)}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right">
                    <Badge variant="outline" className={`text-[10px] ${r.roi >= 200 ? "border-emerald-500 text-emerald-600" : r.roi >= 100 ? "border-amber-500 text-amber-600" : "border-red-500 text-red-500"}`}>
                      {r.roi >= 0 ? "+" : ""}{Math.round(r.roi)}%
                    </Badge>
                  </td>
                </tr>
              ))}
              {/* Total row */}
              <tr className="bg-muted/40 font-semibold border-t border-border">
                <td className="px-4 py-3 text-sm text-foreground">TOTAL</td>
                <td className="px-3 py-3 text-right text-emerald-600 dark:text-emerald-400">{formatCurrency(totals.revenue)}</td>
                <td className="px-3 py-3 text-right text-muted-foreground">({formatCurrency(totals.salaryCost)})</td>
                <td className="px-3 py-3 text-right text-muted-foreground">({formatCurrency(totals.burdenCost)})</td>
                <td className="px-3 py-3 text-right text-amber-600 dark:text-amber-400">({formatCurrency(totals.fuelCost)})</td>
                <td className="px-3 py-3 text-right text-blue-600 dark:text-blue-400">({formatCurrency(totals.toolsCost)})</td>
                <td className="px-4 py-3 text-right">
                  <span className={`text-lg font-bold ${totals.netProfit >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-500"}`}>
                    {totals.netProfit >= 0 ? "+" : ""}{formatCurrency(totals.netProfit)}
                  </span>
                </td>
                <td className="px-3 py-3 text-right">
                  <Badge className={`text-[10px] ${totals.netProfit >= 0 ? "bg-emerald-600" : "bg-red-500"}`}>
                    {Math.round((totals.netProfit / totals.totalCost) * 100)}%
                  </Badge>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Revenue vs. Cost vs. Profit — {periodLabel}</CardTitle>
          <CardDescription>Full cost stack: salary + payroll burden + fuel + tools</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={chartData} margin={{ top: 5, right: 20, left: 20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.1)" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tickFormatter={v => `$${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => formatCurrency(v)} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="Revenue" fill="#22c55e" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Total Cost" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Net Profit" fill="#3b82f6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
