import { useState, useRef, useEffect } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import {
  TrendingUp, AlertTriangle, DollarSign, Users, Wrench,
  ChevronDown, BarChart2, Target, Flame, ChevronLeft, ChevronRight,
  Info, Download, CheckCircle2, Circle,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from "recharts";
import { formatCurrency, cn, initials } from "@/lib/utils";

// ─── Date helpers ─────────────────────────────────────────────────────────────

function getMonday(d: Date) {
  const date = new Date(d);
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  date.setHours(0, 0, 0, 0);
  return date;
}

function addDays(d: Date, n: number) {
  const r = new Date(d);
  r.setDate(d.getDate() + n);
  return r;
}

function toDateStr(d: Date) {
  return d.toISOString().split("T")[0];
}

function fmtCompact(n: number) {
  if (Math.abs(n) >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (Math.abs(n) >= 1_000) return `$${(n / 1_000).toFixed(1)}k`;
  return formatCurrency(n);
}

function sameMonth(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
}

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTH_NAMES = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

// ─── Burden Parameters Panel ──────────────────────────────────────────────────

type BurdenParams = { burdenPct: number; fuelPerDay: number; toolsPerDay: number; overheadMonthly: number };
const DEFAULT_PARAMS: BurdenParams = { burdenPct: 30, fuelPerDay: 45, toolsPerDay: 15, overheadMonthly: 8500 };

function ParamInput({ label, value, onChange, prefix = "", suffix = "" }: {
  label: string; value: number; onChange: (v: number) => void; prefix?: string; suffix?: string;
}) {
  return (
    <div>
      <label className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider block mb-1">{label}</label>
      <div className="flex items-center gap-1 border rounded-lg overflow-hidden">
        {prefix && <span className="px-2 text-sm text-gray-500 border-r bg-gray-50">{prefix}</span>}
        <input type="number" value={value} onChange={e => onChange(Number(e.target.value))}
          className="flex-1 px-2 py-1.5 text-sm focus:outline-none min-w-0" />
        {suffix && <span className="px-2 text-sm text-gray-500 border-l bg-gray-50">{suffix}</span>}
      </div>
    </div>
  );
}

// ─── Service colors ───────────────────────────────────────────────────────────

const SERVICE_COLORS: Record<string, string> = {
  suppression: "#ef4444", sprinkler: "#3b82f6", extinguisher: "#f59e0b",
  alarm: "#8b5cf6", emergency: "#ec4899", standpipe: "#14b8a6", other: "#6b7280",
};

// ─── Day cell ─────────────────────────────────────────────────────────────────

function DayCell({ jobs, isWeekend }: { jobs: any[]; isWeekend: boolean }) {
  if (jobs.length === 0) {
    return (
      <div className="text-center py-1">
        <span className="text-[11px] text-gray-300 font-semibold">OFF</span>
        <div className="text-[9px] text-gray-200 mt-0.5">change</div>
      </div>
    );
  }
  const total = jobs.reduce((s: number, j: any) => s + (j.revenue ?? 0), 0);
  const hasActual = jobs.some((j: any) => j.status === "completed" || j.status === "in_progress");
  return (
    <div className={cn(
      "rounded-md px-1.5 py-1 text-center",
      hasActual ? "bg-amber-50 border border-amber-200" : isWeekend ? "bg-gray-50" : "bg-blue-50 border border-blue-100"
    )}>
      <div className="font-bold text-[12px] text-gray-900">{fmtCompact(total)}</div>
      <div className={cn("text-[9px] font-medium", hasActual ? "text-amber-700" : "text-blue-500")}>
        {hasActual ? "actual" : "projected"}
      </div>
      {jobs.length > 1 && (
        <div className="text-[9px] text-gray-400">+{jobs.length - 1} job{jobs.length > 2 ? "s" : ""}</div>
      )}
    </div>
  );
}

// ─── Clamped popup ────────────────────────────────────────────────────────────

function useClampedMenu() {
  const [menuPos, setMenuPos] = useState<{ x: number; y: number } | null>(null);
  const [menuData, setMenuData] = useState<any>(null);
  function openMenuAt(e: React.MouseEvent, data: any, popupW = 200, popupH = 160) {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const MARGIN = 8;
    const px = Math.max(MARGIN, Math.min(rect.left, window.innerWidth - popupW - MARGIN));
    const py = rect.bottom + 4 + popupH <= window.innerHeight - MARGIN
      ? rect.bottom + 4
      : rect.top - popupH >= MARGIN ? rect.top - popupH : MARGIN;
    setMenuPos({ x: px, y: py });
    setMenuData(data);
  }
  function closeMenu() { setMenuPos(null); setMenuData(null); }
  return { menuPos, menuData, openMenuAt, closeMenu };
}

// ─── Main Component ───────────────────────────────────────────────────────────

type Period = "daily" | "weekly" | "monthly" | "annual";

export function ProfitabilityPage() {
  // Convex queries
  const roi       = (useQuery(api.dashboard.employeeROI)    ?? []) as any[];
  const leaks     = (useQuery(api.dashboard.profitLeaks)    ?? []) as any[];
  const byService = (useQuery(api.dashboard.revenueByService) ?? []) as any[];
  const summary   = useQuery(api.dashboard.summary);
  const employees = (useQuery(api.employees.list)           ?? []) as any[];
  const allJobs   = (useQuery(api.jobs.list, {})            ?? []) as any[];

  // Burden params
  const [params, setParams] = useState<BurdenParams>(DEFAULT_PARAMS);
  const [showParams, setShowParams] = useState(false);
  const paramsRef = useRef<HTMLDivElement>(null);

  // Period & date navigation
  const [period, setPeriod] = useState<Period>("weekly");
  const [weekStart, setWeekStart] = useState<Date>(() => getMonday(new Date()));
  const [showCalcInfo, setShowCalcInfo] = useState(false);
  const [shopDaysMode, setShopDaysMode] = useState<"basic" | "weekly" | "monthly" | "yearly">("basic");

  const { menuPos, menuData, openMenuAt, closeMenu } = useClampedMenu();

  useEffect(() => {
    if (!showParams) return;
    const handler = (e: MouseEvent) => {
      if (paramsRef.current && !paramsRef.current.contains(e.target as Node)) setShowParams(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showParams]);

  useEffect(() => {
    if (!menuPos) return;
    const handler = () => closeMenu();
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [menuPos]);

  // ── Date math ────────────────────────────────────────────────────────────────
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  // Period columns
  const columns = (() => {
    if (period === "daily") {
      return [today];
    }
    if (period === "weekly") {
      return weekDays;
    }
    if (period === "monthly") {
      // 4-5 weeks of the month
      const year = weekStart.getFullYear();
      const month = weekStart.getMonth();
      const firstDay = new Date(year, month, 1);
      const mon = getMonday(firstDay);
      const weeks: Date[] = [];
      let cur = new Date(mon);
      while (cur.getMonth() <= month && cur <= new Date(year, month + 1, 0)) {
        weeks.push(new Date(cur));
        cur = addDays(cur, 7);
      }
      return weeks.slice(0, 5);
    }
    // annual — 12 months
    const year = weekStart.getFullYear();
    return Array.from({ length: 12 }, (_, i) => new Date(year, i, 1));
  })();

  function colLabel(d: Date, idx: number) {
    if (period === "daily") return `${DAY_NAMES[(d.getDay() + 6) % 7]} ${d.getDate()}`;
    if (period === "weekly") return `${DAY_NAMES[idx]} ${d.getDate()}`;
    if (period === "monthly") return `Wk ${idx + 1}\n${MONTH_NAMES[d.getMonth()]} ${d.getDate()}`;
    return MONTH_NAMES[d.getMonth()];
  }

  function getJobsForCell(employeeId: string, col: Date, idx: number): any[] {
    if (period === "daily" || period === "weekly") {
      const ds = toDateStr(col);
      return allJobs.filter((j: any) => j.employeeId === employeeId && j.scheduledDate === ds);
    }
    if (period === "monthly") {
      const end = addDays(col, 6);
      return allJobs.filter((j: any) => {
        if (j.employeeId !== employeeId || !j.scheduledDate) return false;
        const jd = new Date(j.scheduledDate + "T00:00:00");
        return jd >= col && jd <= end;
      });
    }
    // annual — jobs in that month
    return allJobs.filter((j: any) => {
      if (j.employeeId !== employeeId || !j.scheduledDate) return false;
      const jd = new Date(j.scheduledDate + "T00:00:00");
      return jd.getMonth() === idx && jd.getFullYear() === col.getFullYear();
    });
  }

  function isWeekendCol(idx: number) {
    return period === "weekly" && (idx === 5 || idx === 6);
  }

  // Nav
  function navPrev() {
    if (period === "daily") setWeekStart(d => addDays(d, -1));
    else if (period === "weekly") setWeekStart(d => addDays(d, -7));
    else if (period === "monthly") setWeekStart(d => new Date(d.getFullYear(), d.getMonth() - 1, 1));
    else setWeekStart(d => new Date(d.getFullYear() - 1, 0, 1));
  }
  function navNext() {
    if (period === "daily") setWeekStart(d => addDays(d, 1));
    else if (period === "weekly") setWeekStart(d => addDays(d, 7));
    else if (period === "monthly") setWeekStart(d => new Date(d.getFullYear(), d.getMonth() + 1, 1));
    else setWeekStart(d => new Date(d.getFullYear() + 1, 0, 1));
  }
  function goToday() { setWeekStart(getMonday(new Date())); }

  function rangeLabel() {
    if (period === "daily") return `${DAY_NAMES[(today.getDay() + 6) % 7]}, ${MONTH_NAMES[weekStart.getMonth()]} ${weekStart.getDate()}, ${weekStart.getFullYear()}`;
    if (period === "weekly") {
      const end = weekDays[6];
      return `${MONTH_NAMES[weekStart.getMonth()]} ${weekStart.getDate()} – ${weekStart.getMonth() !== end.getMonth() ? MONTH_NAMES[end.getMonth()] + " " : ""}${end.getDate()}, ${end.getFullYear()}`;
    }
    if (period === "monthly") return `${MONTH_NAMES[weekStart.getMonth()]} ${weekStart.getFullYear()}`;
    return `${weekStart.getFullYear()}`;
  }

  // ── Derived KPIs ─────────────────────────────────────────────────────────────
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd   = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const monthJobs  = allJobs.filter((j: any) => {
    if (!j.scheduledDate) return false;
    const jd = new Date(j.scheduledDate + "T00:00:00");
    return jd >= monthStart && jd <= monthEnd;
  });
  const monthRevenue = monthJobs.reduce((s: number, j: any) => s + (j.revenue ?? 0), 0);
  const workingDaysThisMonth = 22;
  const activeEmps = employees.filter((e: any) => e.isActive);
  const monthBurden = roi.reduce((s: number, r: any) => s + r.burdenCost / (now.getMonth() + 1), 0);
  const fuelCostMo  = params.fuelPerDay * workingDaysThisMonth * activeEmps.length;
  const toolsCostMo = params.toolsPerDay * workingDaysThisMonth * activeEmps.length;
  const monthNetProfit = monthRevenue - monthBurden - fuelCostMo - toolsCostMo;

  // KPIs for top cards (aggregated across full year from roi for revenue/burden)
  const totalRevenue  = byService.reduce((s: number, r: any) => s + r.revenue, 0);
  const annualBurden  = roi.reduce((s: number, r: any) => s + r.burdenCost, 0);
  const annualOverhead = params.overheadMonthly * 12;
  const grossProfit   = totalRevenue - annualBurden - annualOverhead;
  const margin        = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;

  // ── Chart data ────────────────────────────────────────────────────────────────
  const chartData = byService.map((s: any) => ({
    name: s.serviceType.replace(/_/g, " "),
    revenue: s.revenue,
    jobs: s.jobCount,
    color: SERVICE_COLORS[s.serviceType] ?? "#6b7280",
  }));

  function setParam(k: keyof BurdenParams) { return (v: number) => setParams(p => ({ ...p, [k]: v })); }

  // ── Export CSV ────────────────────────────────────────────────────────────────
  function exportCSV() {
    const rows: string[] = [];
    const headers = ["Employee", ...columns.map((d, i) => colLabel(d, i)), "Bill Rate", "Shop Days Used", "Shop Days Allowed", "Month Total"];
    rows.push(headers.join(","));
    for (const emp of activeEmps) {
      const roiRow = roi.find((r: any) => r.employeeId === emp._id);
      const row: string[] = [emp.name ?? ""];
      for (let i = 0; i < columns.length; i++) {
        const jobs = getJobsForCell(emp._id, columns[i], i);
        const total = jobs.reduce((s: number, j: any) => s + (j.revenue ?? 0), 0);
        row.push(jobs.length === 0 ? "OFF" : String(total));
      }
      row.push(String(emp.billableRate ?? 0));
      row.push(String(emp.shopDaysUsedYtd ?? 0));
      row.push(String(emp.allowedShopDays ?? 0));
      const monthTotal = allJobs.filter((j: any) => {
        if (j.employeeId !== emp._id || !j.scheduledDate) return false;
        const jd = new Date(j.scheduledDate + "T00:00:00");
        return sameMonth(jd, now);
      }).reduce((s: number, j: any) => s + (j.revenue ?? 0), 0);
      row.push(String(monthTotal));
      rows.push(row.join(","));
    }
    const blob = new Blob([rows.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `pl-table-${toDateStr(today)}.csv`; a.click();
    URL.revokeObjectURL(url);
  }

  // ── Column totals ─────────────────────────────────────────────────────────────
  const colTotals = columns.map((d, i) =>
    activeEmps.reduce((s, emp) => {
      const jobs = getJobsForCell(emp._id, d, i);
      return s + jobs.reduce((a: number, j: any) => a + (j.revenue ?? 0), 0);
    }, 0)
  );
  const wageCostPerDay = activeEmps.reduce((s, emp) => {
    const daily = ((emp.salary ?? 0) * 1.3 + 10000) / 260;
    return s + daily;
  }, 0);

  return (
    <div className="space-y-5">
      {/* ── Header ─────────────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
            <TrendingUp className="size-6 text-red-600 shrink-0" /> P&L Engine
          </h1>
          <p className="text-gray-400 mt-0.5 text-xs">
            Profit &amp; loss breakdown — salary, burden, fuel, tools vs. billable revenue
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* Period toggle */}
          <div className="flex rounded-lg border overflow-hidden text-xs font-semibold">
            {(["daily","weekly","monthly","annual"] as Period[]).map(p => (
              <button key={p} onClick={() => setPeriod(p)}
                className={cn("px-3 py-1.5 capitalize transition-colors", period === p ? "bg-red-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50")}>
                {p.charAt(0).toUpperCase() + p.slice(1)}
              </button>
            ))}
          </div>
          <button onClick={exportCSV}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border rounded-lg hover:bg-gray-50 transition-colors text-gray-600">
            <Download className="size-3.5" /> Export CSV
          </button>
          {/* Burden params */}
          <div ref={paramsRef} className="relative">
            <button onClick={() => setShowParams(v => !v)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border rounded-lg hover:bg-gray-50 transition-colors text-gray-600">
              <Wrench className="size-3.5" /> Burden Settings
              <ChevronDown className={cn("size-3 transition-transform", showParams && "rotate-180")} />
            </button>
            {showParams && (
              <div className="absolute top-full right-0 mt-2 w-72 bg-white rounded-xl border shadow-xl p-4 z-30 space-y-3">
                <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wider">Burden Rate Config</h3>
                <ParamInput label="Burden %" value={params.burdenPct} onChange={setParam("burdenPct")} suffix="%" />
                <ParamInput label="Fuel / Field Day" value={params.fuelPerDay} onChange={setParam("fuelPerDay")} prefix="$" />
                <ParamInput label="Tools / Field Day" value={params.toolsPerDay} onChange={setParam("toolsPerDay")} prefix="$" />
                <ParamInput label="Overhead / Month" value={params.overheadMonthly} onChange={setParam("overheadMonthly")} prefix="$" />
                <p className="text-[10px] text-gray-400">Changes apply immediately to all calculations below.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Employee ROI banners ───────────────────────────────────────────────── */}
      {roi.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {roi.map((r: any) => {
            const unprofitable = r.grossProfit < 0;
            const monthlyAmt = Math.abs(r.grossProfit / Math.max(now.getMonth() + 1, 1));
            return (
              <div key={r.employeeId} className={cn(
                "flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium flex-1 min-w-[220px]",
                unprofitable ? "bg-red-50 border-red-200 text-red-700" : "bg-emerald-50 border-emerald-200 text-emerald-700"
              )}>
                {unprofitable
                  ? <AlertTriangle className="size-3.5 text-red-500 shrink-0" />
                  : <CheckCircle2 className="size-3.5 text-emerald-500 shrink-0" />}
                <span>
                  {unprofitable
                    ? <><strong>{r.name}</strong> is unprofitable — <strong>{fmtCompact(monthlyAmt)}/month</strong></>
                    : <><strong>{r.name}</strong> ROI <strong>{r.margin.toFixed(0)}%</strong> — strong performer</>}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* ── How is this calculated ─────────────────────────────────────────────── */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl overflow-hidden">
        <button onClick={() => setShowCalcInfo(v => !v)}
          className="w-full flex items-center gap-2 px-4 py-3 text-sm text-blue-700 font-medium hover:bg-blue-100 transition-colors text-left">
          <Info className="size-4 text-blue-500 shrink-0" />
          How is this calculated?
          <ChevronDown className={cn("size-4 text-blue-400 ml-auto transition-transform", showCalcInfo && "rotate-180")} />
        </button>
        {showCalcInfo && (
          <div className="px-4 pb-4 text-xs text-blue-700 space-y-1.5 border-t border-blue-200 pt-3">
            <p><strong>Daily cost</strong> = salary proration + burden ({params.burdenPct}%) + fuel (${params.fuelPerDay}/day) + tools (${params.toolsPerDay}/day)</p>
            <p><strong>Revenue</strong> = bill rate × billable days (from scheduled / completed jobs)</p>
            <p><strong>Net Profit</strong> = Revenue − Daily Cost × Working Days</p>
            <p><strong>ROI %</strong> = Net Profit ÷ Total Cost × 100</p>
            <p><strong>Shop Day</strong> = ${275}/day cost when a technician is working in the shop instead of billing</p>
          </div>
        )}
      </div>

      {/* ── Monthly KPI cards ──────────────────────────────────────────────────── */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Monthly Revenue",    value: fmtCompact(monthRevenue),    icon: DollarSign,   color: "text-emerald-600", bg: "bg-emerald-50" },
          { label: "Monthly Net Profit", value: fmtCompact(monthNetProfit),  icon: TrendingUp,   color: monthNetProfit >= 0 ? "text-emerald-600" : "text-red-600", bg: monthNetProfit >= 0 ? "bg-emerald-50" : "bg-red-50" },
          { label: "Fuel Cost/mo",       value: fmtCompact(fuelCostMo),      icon: Flame,        color: "text-amber-600",   bg: "bg-amber-50" },
          { label: "Tools Cost/mo",      value: fmtCompact(toolsCostMo),     icon: Wrench,       color: "text-blue-600",    bg: "bg-blue-50" },
        ].map(s => (
          <div key={s.label} className="bg-white rounded-xl border p-4">
            <div className="flex items-start justify-between mb-2">
              <span className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider">{s.label}</span>
              <div className={cn("rounded-lg p-1.5", s.bg)}>
                <s.icon className={cn("size-3.5", s.color)} />
              </div>
            </div>
            <div className={cn("text-2xl font-extrabold", s.color)}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* ── Annual KPIs ────────────────────────────────────────────────────────── */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Total Revenue (YTD)", value: formatCurrency(totalRevenue), icon: DollarSign, color: "text-emerald-600", bg: "bg-emerald-50" },
          { label: "Annual Burden",       value: formatCurrency(annualBurden),  icon: Users,     color: "text-blue-600",    bg: "bg-blue-50" },
          { label: "Gross Profit (YTD)",  value: formatCurrency(grossProfit),   icon: TrendingUp, color: grossProfit >= 0 ? "text-emerald-600" : "text-red-600", bg: grossProfit >= 0 ? "bg-emerald-50" : "bg-red-50" },
          { label: "Margin",              value: `${margin.toFixed(1)}%`,       icon: Target,    color: margin >= 40 ? "text-emerald-600" : margin >= 20 ? "text-amber-600" : "text-red-600", bg: margin >= 40 ? "bg-emerald-50" : margin >= 20 ? "bg-amber-50" : "bg-red-50" },
        ].map(s => (
          <div key={s.label} className="bg-white rounded-xl border p-4">
            <div className="flex items-start justify-between mb-2">
              <span className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider">{s.label}</span>
              <div className={cn("rounded-lg p-1.5", s.bg)}>
                <s.icon className={cn("size-3.5", s.color)} />
              </div>
            </div>
            <div className={cn("text-2xl font-extrabold", s.color)}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* ── Shop Day Loss Banner ───────────────────────────────────────────────── */}
      {summary && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-xl bg-amber-100 flex items-center justify-center shrink-0">
              <Flame className="size-5 text-amber-700" />
            </div>
            <div>
              <div className="font-bold text-amber-900">Shop Day Revenue Loss YTD</div>
              <div className="text-sm text-amber-700">
                ${Math.round(summary.shopDayCostYtd).toLocaleString()} in billable revenue surrendered to shop days
              </div>
            </div>
          </div>
          <div className="sm:ml-auto text-right">
            <div className="text-2xl font-extrabold text-amber-700">${Math.round(summary.projectedAnnualSavings).toLocaleString()}</div>
            <div className="text-xs text-amber-600">projected annual savings if optimized</div>
          </div>
        </div>
      )}

      {/* ── Daily Billable Table ───────────────────────────────────────────────── */}
      <div className="bg-white rounded-xl border overflow-hidden">
        {/* Table header bar */}
        <div className="px-4 py-3 border-b flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 font-semibold text-sm text-gray-800">
            Daily Billable Table
          </div>
          {/* Date navigation */}
          <div className="flex items-center gap-1 ml-2">
            <button onClick={navPrev} className="p-1 rounded hover:bg-gray-100 transition-colors text-gray-500">
              <ChevronLeft className="size-4" />
            </button>
            <span className="text-sm font-medium text-gray-700 whitespace-nowrap px-1">{rangeLabel()}</span>
            <button onClick={navNext} className="p-1 rounded hover:bg-gray-100 transition-colors text-gray-500">
              <ChevronRight className="size-4" />
            </button>
          </div>
          <button onClick={goToday}
            className="px-2.5 py-1 text-xs font-semibold border rounded-md hover:bg-gray-50 transition-colors text-gray-600">
            Today
          </button>

          {/* Shop days sub-toggle */}
          <div className="ml-auto flex items-center gap-1 text-[10px] font-semibold">
            <span className="text-gray-400 mr-1">Shop Days</span>
            {(["basic","weekly","monthly","yearly"] as const).map(m => (
              <button key={m} onClick={() => setShopDaysMode(m)}
                className={cn("px-2 py-1 rounded capitalize transition-colors",
                  shopDaysMode === m ? "bg-red-600 text-white" : "bg-gray-100 text-gray-500 hover:bg-gray-200")}>
                {m}
              </button>
            ))}
          </div>
        </div>

        {/* Legend */}
        <div className="px-4 py-2 bg-gray-50 border-b flex flex-wrap items-center gap-4 text-[10px] text-gray-500">
          <span className="flex items-center gap-1">
            <span className="inline-block w-2 h-2 rounded-full bg-amber-400" />
            actual = sum of job revenues
          </span>
          <span className="flex items-center gap-1">
            <Circle className="size-2 text-blue-400" />
            projected = estimated
          </span>
          <span className="flex items-center gap-1 text-gray-300">OFF = no jobs scheduled</span>
        </div>

        {/* Scrollable table */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs min-w-[700px]">
            <thead>
              <tr className="border-b bg-gray-50">
                <th className="py-2.5 px-3 text-left font-semibold text-gray-500 uppercase tracking-wider w-36">Technician</th>
                {columns.map((d, i) => {
                  const isToday = toDateStr(d) === toDateStr(today);
                  return (
                    <th key={i} className={cn(
                      "py-2.5 px-2 text-center font-semibold uppercase tracking-wider",
                      isToday ? "text-red-600 bg-red-50" : isWeekendCol(i) ? "text-gray-300" : "text-gray-500"
                    )}>
                      <div>{colLabel(d, i)}</div>
                      {period === "weekly" && isToday && (
                        <div className="text-[9px] font-bold text-red-500 normal-case">today</div>
                      )}
                    </th>
                  );
                })}
                <th className="py-2.5 px-2 text-right font-semibold text-gray-500 uppercase tracking-wider whitespace-nowrap">Bill Rate</th>
                <th className="py-2.5 px-2 text-center font-semibold text-gray-500 uppercase tracking-wider whitespace-nowrap">Shop Days</th>
                <th className="py-2.5 px-2 text-right font-semibold text-gray-500 uppercase tracking-wider whitespace-nowrap">Month Total</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {activeEmps.map((emp: any) => {
                const roiRow = roi.find((r: any) => r.employeeId === emp._id);
                const monthTotal = allJobs.filter((j: any) => {
                  if (j.employeeId !== emp._id || !j.scheduledDate) return false;
                  const jd = new Date(j.scheduledDate + "T00:00:00");
                  return sameMonth(jd, now);
                }).reduce((s: number, j: any) => s + (j.revenue ?? 0), 0);
                const shopUsed    = emp.shopDaysUsedYtd ?? 0;
                const shopAllowed = emp.allowedShopDays ?? 0;
                const shopExcess  = shopUsed > shopAllowed;
                const certs = (emp.certifications ?? []).slice(0, 2).join(", ");

                return (
                  <tr key={emp._id} className="hover:bg-gray-50 transition-colors">
                    {/* Technician */}
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <div className="size-7 rounded-full bg-red-100 flex items-center justify-center text-[10px] font-bold text-red-700 shrink-0">
                          {initials(emp.name ?? "?")}
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-gray-900 truncate text-xs">{emp.name}</div>
                          {certs && <div className="text-[9px] text-gray-400 truncate">{certs}</div>}
                        </div>
                      </div>
                    </td>

                    {/* Day / period cells */}
                    {columns.map((d, i) => {
                      const jobs = getJobsForCell(emp._id, d, i);
                      const isToday = period !== "monthly" && period !== "annual" && toDateStr(d) === toDateStr(today);
                      return (
                        <td key={i} className={cn("py-2 px-1.5", isToday ? "bg-red-50" : "")}>
                          <DayCell jobs={jobs} isWeekend={isWeekendCol(i)} />
                        </td>
                      );
                    })}

                    {/* Bill Rate */}
                    <td className="py-2 px-2 text-right whitespace-nowrap">
                      <span className="font-semibold text-gray-800">{formatCurrency(emp.billableRate ?? 0)}</span>
                      <div className="text-[9px] text-gray-400">/day</div>
                    </td>

                    {/* Shop Days */}
                    <td className="py-2 px-2 text-center">
                      <div className={cn("font-semibold", shopExcess ? "text-red-600" : "text-gray-700")}>
                        {shopUsed} used
                      </div>
                      <div className="text-[9px] text-gray-400">
                        {shopDaysMode === "basic"   ? `/${shopAllowed}yr allowed` :
                         shopDaysMode === "weekly"  ? `${(shopUsed / 52).toFixed(1)}/wk` :
                         shopDaysMode === "monthly" ? `${(shopUsed / 12).toFixed(1)}/mo` :
                         `${shopAllowed} allowed/yr`}
                      </div>
                      {shopExcess && (
                        <div className="text-[9px] text-red-500 font-semibold">{shopUsed - shopAllowed} over</div>
                      )}
                    </td>

                    {/* Month Total */}
                    <td className="py-2 px-3 text-right">
                      <div className="font-bold text-gray-900">{formatCurrency(monthTotal)}</div>
                      {roiRow && roiRow.shopDaysUsed > 0 && (
                        <div className="text-[9px] text-red-500">{roiRow.shopDaysUsed} shop day{roiRow.shopDaysUsed !== 1 ? "s" : ""}</div>
                      )}
                    </td>
                  </tr>
                );
              })}

              {activeEmps.length === 0 && (
                <tr>
                  <td colSpan={columns.length + 4} className="py-12 text-center text-sm text-gray-400">
                    No active employees — add employees to see the billable table
                  </td>
                </tr>
              )}
            </tbody>

            {activeEmps.length > 0 && (
              <tfoot>
                {/* Totals row */}
                <tr className="border-t-2 border-gray-300 bg-gray-50 font-semibold">
                  <td className="py-2.5 px-3 text-xs text-gray-500 uppercase tracking-wider">TOTAL</td>
                  {colTotals.map((total, i) => (
                    <td key={i} className="py-2.5 px-1.5 text-center">
                      {total > 0
                        ? <span className="font-bold text-gray-900">{fmtCompact(total)}</span>
                        : <span className="text-gray-300 text-[11px]">—</span>}
                      {total > 0 && <div className="text-[9px] text-gray-400">{activeEmps.filter(e => getJobsForCell(e._id, columns[i], i).length > 0).length} tech</div>}
                    </td>
                  ))}
                  <td colSpan={3} />
                </tr>
                {/* Wage cost row */}
                <tr className="border-t border-gray-200 bg-gray-50 text-gray-500">
                  <td className="py-2 px-3 text-[10px]">
                    Wage Cost <span className="text-gray-400">(hourly × hrs/day)</span>
                  </td>
                  {columns.map((_, i) => {
                    const isWknd = isWeekendCol(i);
                    const cost = isWknd ? 0 : wageCostPerDay;
                    return (
                      <td key={i} className="py-2 px-1.5 text-center text-[10px]">
                        {cost > 0 ? <span className="text-red-500">({fmtCompact(cost)})</span> : <span className="text-gray-200">—</span>}
                      </td>
                    );
                  })}
                  <td colSpan={3} className="py-2 px-3 text-right text-[10px] text-red-500">
                    ({fmtCompact(wageCostPerDay * (period === "weekly" ? 5 : period === "monthly" ? 22 : 1))})
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* ── Revenue by Service ─────────────────────────────────────────────────── */}
      {byService.length > 0 && (
        <div className="bg-white rounded-xl border overflow-hidden">
          <div className="px-5 py-4 border-b flex items-center gap-2">
            <BarChart2 className="size-4 text-red-600" />
            <h2 className="font-semibold text-sm">Revenue by Service Type</h2>
          </div>
          <div className="p-5">
            <div className="h-52 mb-5">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis tickFormatter={v => `$${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 10 }} />
                  <Tooltip formatter={(v: number) => formatCurrency(v)} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                  <Bar dataKey="revenue" radius={[4, 4, 0, 0]}>
                    {chartData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {byService.map((s: any) => (
                <div key={s.serviceType} className="border rounded-xl p-3">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="size-2.5 rounded-full shrink-0" style={{ backgroundColor: SERVICE_COLORS[s.serviceType] ?? "#6b7280" }} />
                    <span className="text-xs font-semibold text-gray-700 capitalize">{s.serviceType.replace(/_/g, " ")}</span>
                  </div>
                  <div className="text-lg font-extrabold text-gray-900">{formatCurrency(s.revenue)}</div>
                  <div className="text-[10px] text-gray-400 mt-0.5">{s.jobCount} jobs · avg {formatCurrency(s.avgRevenue)}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Employee ROI Table ─────────────────────────────────────────────────── */}
      <div className="bg-white rounded-xl border overflow-hidden">
        <div className="px-5 py-4 border-b flex items-center gap-2">
          <DollarSign className="size-4 text-red-600" />
          <h2 className="font-semibold text-sm">Employee ROI</h2>
          <span className="ml-auto text-xs text-gray-400">
            Burden rate: {params.burdenPct}% · Overhead: {formatCurrency(params.overheadMonthly)}/mo
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-gray-50">
                {["Employee", "Revenue", "Burden Cost", "Gross Profit", "Margin", "Utilization", ""].map(h => (
                  <th key={h} className={cn(
                    "py-3 px-4 font-semibold text-xs uppercase tracking-wider text-gray-500",
                    h === "Employee" ? "text-left" : h === "" ? "" : "text-right"
                  )}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {roi.map((row: any) => {
                const adjustedCost = row.burdenCost * (1 + (params.burdenPct - 30) / 100);
                const adjProfit = row.revenue - adjustedCost;
                const adjMargin = row.revenue > 0 ? (adjProfit / row.revenue) * 100 : 0;
                return (
                  <tr key={row.employeeId} className="hover:bg-gray-50 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="size-8 rounded-full bg-red-100 flex items-center justify-center text-xs font-bold text-red-700 shrink-0">
                          {initials(row.name ?? "?")}
                        </div>
                        <span className="font-medium text-gray-900">{row.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-medium">{formatCurrency(row.revenue)}</td>
                    <td className="py-3 px-4 text-right text-gray-500">{formatCurrency(adjustedCost)}</td>
                    <td className={cn("py-3 px-4 text-right font-semibold", adjProfit >= 0 ? "text-emerald-700" : "text-red-600")}>
                      {formatCurrency(adjProfit)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <span className={cn("px-2 py-0.5 rounded-full text-xs font-semibold",
                        adjMargin >= 40 ? "bg-emerald-100 text-emerald-700" : adjMargin >= 20 ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700")}>
                        {adjMargin.toFixed(1)}%
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 bg-gray-200 rounded-full h-2 min-w-[60px]">
                          <div className={cn("h-2 rounded-full", row.utilization >= 85 ? "bg-emerald-500" : row.utilization >= 70 ? "bg-amber-500" : "bg-red-500")}
                            style={{ width: `${Math.min(row.utilization, 100)}%` }} />
                        </div>
                        <span className="text-xs text-gray-500 w-8 text-right shrink-0">{row.utilization}%</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button onClick={e => openMenuAt(e, row, 220, 140)}
                        className="p-1.5 rounded hover:bg-gray-100 transition-colors text-gray-400 hover:text-gray-600">
                        <ChevronDown className="size-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {roi.length === 0 && (
                <tr><td colSpan={7} className="py-12 text-center text-sm text-gray-400">No data yet — add jobs to see ROI</td></tr>
              )}
            </tbody>
            {roi.length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-gray-200 bg-gray-50 font-semibold">
                  <td className="py-3 px-4 text-xs uppercase text-gray-500">Totals</td>
                  <td className="py-3 px-4 text-right">{formatCurrency(roi.reduce((s: number, r: any) => s + r.revenue, 0))}</td>
                  <td className="py-3 px-4 text-right text-gray-500">{formatCurrency(roi.reduce((s: number, r: any) => s + r.burdenCost, 0))}</td>
                  <td className={cn("py-3 px-4 text-right", grossProfit >= 0 ? "text-emerald-700" : "text-red-600")}>{formatCurrency(grossProfit)}</td>
                  <td className="py-3 px-4 text-right">
                    <span className={cn("px-2 py-0.5 rounded-full text-xs font-semibold", margin >= 40 ? "bg-emerald-100 text-emerald-700" : margin >= 20 ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700")}>
                      {margin.toFixed(1)}%
                    </span>
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* ── Profit Leaks ───────────────────────────────────────────────────────── */}
      {leaks.length > 0 && (
        <div className="bg-white rounded-xl border overflow-hidden">
          <div className="px-5 py-4 border-b flex items-center gap-2">
            <AlertTriangle className="size-4 text-amber-500" />
            <h2 className="font-semibold text-sm">Profit Leaks</h2>
            <span className="ml-auto text-xs text-red-600 font-semibold">{leaks.length} issue{leaks.length !== 1 ? "s" : ""} detected</span>
          </div>
          <div className="divide-y">
            {leaks.map((leak: any, i: number) => (
              <div key={i} className="px-5 py-4 flex items-start gap-3 hover:bg-gray-50 transition-colors">
                <div className={cn("size-8 rounded-lg flex items-center justify-center shrink-0", (leak.impact ?? 0) > 10000 ? "bg-red-100" : "bg-amber-100")}>
                  <AlertTriangle className={cn("size-4", (leak.impact ?? 0) > 10000 ? "text-red-600" : "text-amber-600")} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-900">{leak.title}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{leak.description}</p>
                  {leak.impact && <p className="text-xs font-bold text-red-600 mt-1">Estimated impact: {formatCurrency(leak.impact)}</p>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Floating row-detail popup ──────────────────────────────────────────── */}
      {menuPos && menuData && (
        <div className="fixed z-50 bg-white rounded-xl border shadow-2xl p-4 w-52"
          style={{ left: menuPos.x, top: menuPos.y }}>
          <div className="flex items-center gap-2 mb-3">
            <div className="size-7 rounded-full bg-red-100 flex items-center justify-center text-xs font-bold text-red-700">
              {initials(menuData.name ?? "?")}
            </div>
            <span className="font-semibold text-sm text-gray-900 truncate">{menuData.name}</span>
          </div>
          <div className="space-y-1.5 text-xs">
            {[
              ["Revenue",     formatCurrency(menuData.revenue),     ""],
              ["Burden Cost", formatCurrency(menuData.burdenCost),   ""],
              ["Gross Profit",formatCurrency(menuData.grossProfit),  menuData.grossProfit >= 0 ? "text-emerald-700" : "text-red-600"],
              ["Margin",      `${menuData.margin?.toFixed(1)}%`,     menuData.margin >= 40 ? "text-emerald-600" : menuData.margin >= 20 ? "text-amber-600" : "text-red-600"],
              ["Utilization", `${menuData.utilization}%`,           ""],
              ["Jobs",        String(menuData.jobCount ?? "—"),      ""],
            ].map(([label, val, cls]) => (
              <div key={label as string} className="flex justify-between">
                <span className="text-gray-500">{label}</span>
                <span className={cn("font-semibold", cls as string)}>{val}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
