import { useState, useEffect, useRef, useMemo } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { ConvexJob, ConvexInvoice, ConvexEmployee, ConvexCustomer } from "@/lib/convex-types";
import {
  AlertTriangle, ArrowRight, CalendarOff, Clock,
  DollarSign, Flame, TrendingDown, TrendingUp, Users, Wrench, Zap,
  FileText, Receipt, PlusCircle, ClipboardList, Building2, LogIn, LogOut,
  BarChart3, Star, CalendarDays, Percent, Award, Smartphone, Check,
} from "lucide-react";
import { usePwaInstall } from "@/hooks/usePwaInstall";
import { useNavigate } from "react-router-dom";
import { cn, formatCurrency, initials } from "@/lib/utils";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from "recharts";
import { motion } from "framer-motion";
import { Skeleton } from "@/components/ui/skeleton";

function getStatusColor(status: string) {
  if (status === "completed") return "bg-emerald-600";
  if (status === "in-progress" || status === "in_progress") return "bg-blue-600";
  if (status === "return" || status === "will_return") return "bg-amber-600";
  if (status === "reschedule") return "bg-red-600";
  return "bg-gray-400";
}

function useCountUp(target: number, duration = 1100): number {
  const [val, setVal] = useState(0);
  const startRef = useRef<number | undefined>(undefined);
  useEffect(() => {
    startRef.current = undefined;
    const raf = (ts: number) => {
      if (startRef.current === undefined) startRef.current = ts;
      const t = Math.min((ts - startRef.current) / duration, 1);
      setVal(target * (1 - (1 - t) ** 3));
      if (t < 1) requestAnimationFrame(raf);
    };
    requestAnimationFrame(raf);
  }, [target, duration]);
  return val;
}

function AnimatedValue({ value, format }: { value: number; format: (n: number) => string }) {
  const animated = useCountUp(value);
  return <>{format(animated)}</>;
}

export function DashboardPage() {
  const navigate = useNavigate();
  const [emergencyOpen, setEmergencyOpen] = useState(false);
  const [emergencySaving, setEmergencySaving] = useState(false);
  const [emergencyForm, setEmergencyForm] = useState({
    customerId: "", employeeId: "", description: "", revenue: "",
  });

  const { user } = useAuth();
  const orgId = user?.organizationId as any;
  const { installPrompt, isInstalled, isIos, handleInstall } = usePwaInstall();

  function handleInstallClick() {
    if (installPrompt) {
      handleInstall();
    } else if (isIos) {
      toast.info('To install on iPhone/iPad: tap Share then "Add to Home Screen"', { duration: 6000 });
    }
  }

  const summary        = useQuery(api.dashboard.summary, { organizationId: orgId });
  const employees      = (useQuery(api.employees.list, { organizationId: orgId })         ?? []) as ConvexEmployee[];
  const jobs           = (useQuery(api.jobs.list, { organizationId: orgId })              ?? []) as ConvexJob[];
  const invoices       = (useQuery(api.invoices.list, { organizationId: orgId })          ?? []) as ConvexInvoice[];
  const leaks          = (useQuery(api.dashboard.profitLeaks, { organizationId: orgId })  ?? []) as { title: string; description: string; impact?: number }[];
  const customers      = (useQuery(api.customers.list, { organizationId: orgId })         ?? []) as ConvexCustomer[];
  const monthlyRev     = (useQuery(api.dashboard.monthlyRevenue, { organizationId: orgId }) ?? []) as { month: string; label: string; revenue: number; jobCount: number; completedCount: number }[];
  const teamWorkload   = (useQuery(api.dashboard.teamWorkload, { organizationId: orgId })   ?? []) as { employeeId: string; name: string; role: string; totalJobs: number; thisMonthJobs: number; completedJobs: number; revenue: number }[];
  const topCustomers   = (useQuery(api.dashboard.topCustomers, { organizationId: orgId })   ?? []) as { customerId: string; name: string; revenue: number; jobCount: number; completedCount: number }[];
  const createJob = useMutation(api.jobs.create);

  // ── Clock-in (manager) ────────────────────────────────────────────────
  const currentEmployee = useMemo(
    () => employees.find(e => e.name?.toLowerCase() === (user?.name ?? "").toLowerCase()),
    [employees, user?.name],
  );
  const mgrClockEntries = (useQuery(
    api.timeEntries.listByEmployee,
    currentEmployee?._id ? { employeeId: currentEmployee._id } : "skip",
  ) ?? []) as any[];
  const convexClockIn  = useMutation(api.timeEntries.clockIn);
  const convexClockOut = useMutation(api.timeEntries.clockOut);
  const [clockedIn,  setClockedIn]  = useState(false);
  const [clockTime,  setClockTime]  = useState("—");
  const clockSynced = useRef(false);
  useEffect(() => {
    if (!clockSynced.current && mgrClockEntries !== undefined) {
      const sorted = [...mgrClockEntries].sort((a: any, b: any) =>
        (b.timestamp as string).localeCompare(a.timestamp as string),
      );
      const isIn = sorted[0]?.type === "in";
      setClockedIn(isIn);
      if (isIn) setClockTime(new Date(sorted[0].timestamp as string).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }));
      clockSynced.current = true;
    }
  }, [mgrClockEntries]);

  async function handleClockToggle() {
    const newState = !clockedIn;
    setClockedIn(newState);
    const ts = new Date().toISOString();
    if (newState) setClockTime(new Date(ts).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }));
    if (!currentEmployee?._id) { toast.error("No employee record found for your account"); return; }
    try {
      if (newState) {
        await convexClockIn({ employeeId: currentEmployee._id, empName: user?.name ?? "Manager", location: "Office — Columbia MD", timestamp: ts });
        toast.success("Clocked in");
      } else {
        await convexClockOut({ employeeId: currentEmployee._id, empName: user?.name ?? "Manager", location: "Office — Columbia MD", timestamp: ts });
        toast.success("Clocked out");
      }
    } catch (e) { toast.error(String(e)); }
  }

  const loading = summary === undefined;

  const completedJobs = jobs.filter(j => j.status === "completed").length;
  const activeJobs    = jobs.filter(j => j.status === "in-progress" || j.status === "in_progress").length;
  const pendingJobs   = jobs.filter(j => j.status === "pending").length;
  const issueJobs     = jobs.filter(j => j.status === "return" || j.status === "will_return" || j.status === "reschedule").length;
  const totalJobs     = jobs.length || 1;

  const pendingInvoices = invoices.filter(inv => inv.status === "draft" || inv.status === "pending");
  const overdueInvoices = invoices.filter(inv => inv.status === "overdue");
  const pendingInvoiceTotal = pendingInvoices.reduce((s, inv) => s + (inv.totalAmount ?? 0), 0);

  const activeEmployees = employees.filter(e => e.isActive);

  // ── Extra derived metrics ──────────────────────────────────────────────
  const totalBilled    = invoices.reduce((s, i) => s + (i.totalAmount ?? 0), 0);
  const paidInvoices   = invoices.filter(i => i.status === "paid");
  const collectedAmt   = paidInvoices.reduce((s, i) => s + (i.totalAmount ?? 0), 0);
  const collectionRate = totalBilled > 0 ? Math.round((collectedAmt / totalBilled) * 100) : 0;
  const completedRevJobs = jobs.filter(j => j.status === "completed" && (j.revenue ?? 0) > 0);
  const avgRevenuePerJob = completedRevJobs.length > 0
    ? completedRevJobs.reduce((s, j) => s + (j.revenue ?? 0), 0) / completedRevJobs.length
    : 0;
  // Gross margin estimate: (YTD rev - burden) / YTD rev — use YTD burden from ROI data
  const ytdBurdenEstimate = activeEmployees.reduce((s, e: any) => {
    const daily = ((e.salary ?? 0) * 1.3 + 10000) / 260;
    return s + daily * Math.round((new Date().getMonth() + 1) * 21.67);
  }, 0);
  const grossMarginPct = (summary?.revenueYtd ?? 0) > 0
    ? Math.round(((summary!.revenueYtd - ytdBurdenEstimate) / summary!.revenueYtd) * 100)
    : 0;
  const todayStr  = new Date().toISOString().split("T")[0];
  const todayJobs = jobs.filter(j => j.scheduledDate === todayStr || (j.scheduledDate ?? "").startsWith(todayStr));
  // Show all months with activity (from first non-empty month to today),
  // falling back to last 6 months when there's no data at all.
  const trendData = (() => {
    const firstActive = monthlyRev.findIndex(m => m.jobCount > 0 || m.revenue > 0);
    if (firstActive >= 0) return monthlyRev.slice(firstActive);
    return monthlyRev.slice(-6);
  })();
  const maxTrendRev = Math.max(...trendData.map(m => m.revenue), 1);

  const stats = [
    {
      title: "Revenue YTD",
      value: summary ? formatCurrency(summary.revenueYtd) : "—",
      sub: `${completedJobs} jobs completed`,
      icon: TrendingUp, color: "text-emerald-600", bg: "bg-emerald-100", link: "/profitability",
    },
    {
      title: "Gross Margin",
      value: summary ? `${grossMarginPct}%` : "—",
      sub: `After labor & burden costs`,
      icon: Percent, color: grossMarginPct >= 30 ? "text-emerald-600" : "text-amber-600",
      bg: grossMarginPct >= 30 ? "bg-emerald-100" : "bg-amber-100", link: "/profitability",
    },
    {
      title: "Team Utilization",
      value: summary ? `${summary.teamUtilizationPct.toFixed(1)}%` : "—",
      sub: `${summary?.activeTechCount ?? activeEmployees.length} active technicians`,
      icon: Users, color: "text-blue-600", bg: "bg-blue-100", link: "/employees",
    },
    {
      title: "Avg Revenue / Job",
      value: avgRevenuePerJob > 0 ? formatCurrency(avgRevenuePerJob) : "—",
      sub: `${completedRevJobs.length} billed completed jobs`,
      icon: Award, color: "text-purple-600", bg: "bg-purple-100", link: "/jobs",
    },
    {
      title: "Open Jobs",
      value: summary ? String(summary.openJobCount) : "—",
      sub: `${summary?.returnJobCount ?? 0} returns · ${summary?.rescheduleJobCount ?? 0} reschedules`,
      icon: CalendarDays, color: "text-amber-600", bg: "bg-amber-100", link: "/open-jobs",
    },
    {
      title: "Collection Rate",
      value: `${collectionRate}%`,
      sub: `${formatCurrency(collectedAmt)} of ${formatCurrency(totalBilled)} billed`,
      icon: DollarSign, color: collectionRate >= 80 ? "text-emerald-600" : "text-red-600",
      bg: collectionRate >= 80 ? "bg-emerald-100" : "bg-red-100", link: "/invoices",
    },
  ];

  const statAnim: Record<string, { val: number; fmt: (n: number) => string }> = {
    "Revenue YTD":       { val: summary?.revenueYtd ?? 0,        fmt: n => formatCurrency(n) },
    "Gross Margin":      { val: grossMarginPct,                   fmt: n => `${Math.round(n)}%` },
    "Team Utilization":  { val: summary?.teamUtilizationPct ?? 0, fmt: n => `${n.toFixed(1)}%` },
    "Avg Revenue / Job": { val: avgRevenuePerJob,                 fmt: n => n > 0 ? formatCurrency(n) : "—" },
    "Open Jobs":         { val: summary?.openJobCount ?? 0,       fmt: n => String(Math.round(n)) },
    "Collection Rate":   { val: collectionRate,                   fmt: n => `${Math.round(n)}%` },
  };

  async function handleEmergencyDispatch() {
    if (!emergencyForm.customerId) return;
    setEmergencySaving(true);
    try {
      const custId = customers.find(c => c._id === emergencyForm.customerId)?._id;
      if (!custId) { toast.error("Customer not found"); return; }
      await createJob({
        customerId: custId,
        employeeId: emergencyForm.employeeId ? emergencyForm.employeeId as Id<"employees"> : undefined,
        serviceType: "emergency",
        status: "pending",
        priority: "high",
        scheduledDate: new Date().toISOString().split("T")[0],
        certificationRequired: "any",
        notes: emergencyForm.description || "Emergency dispatch",
        revenue: Number(emergencyForm.revenue) || 0,
        quantity: 1,
        organizationId: orgId,
      });
      setEmergencyOpen(false);
      setEmergencyForm({ customerId: "", employeeId: "", description: "", revenue: "" });
      toast.success("Emergency job dispatched");
    } catch {
      toast.error("Failed to dispatch emergency");
    } finally {
      setEmergencySaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
            <Flame className="size-7 text-red-600 shrink-0" /> Dashboard
          </h1>
          <p className="text-gray-500 mt-1 text-sm">Multicorp Fire Protection Services — Columbia, MD</p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          {!isInstalled && (installPrompt || isIos) && (
            <button
              onClick={handleInstallClick}
              className="flex items-center gap-1.5 px-3 py-2 bg-gray-800 hover:bg-gray-700 border border-gray-600 text-white text-sm font-medium rounded-lg transition-colors"
            >
              <Smartphone className="size-3.5" /> Install App
            </button>
          )}
          {isInstalled && (
            <span className="flex items-center gap-1.5 px-3 py-2 text-emerald-600 text-sm font-medium">
              <Check className="size-3.5" /> Installed
            </span>
          )}
          <button
            onClick={() => setEmergencyOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-medium rounded-lg transition-colors"
          >
            <Zap className="size-3.5" /> Emergency Override
          </button>
        </div>
      </div>

      {emergencyOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-lg p-6 space-y-4">
            <h2 className="text-lg font-bold text-red-600 flex items-center gap-2">
              <Zap className="size-5" /> Emergency Job Override
            </h2>
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">
              Creates an emergency job and immediately queues it for dispatch.
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-gray-600 mb-1 block">Customer *</label>
                <select
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                  value={emergencyForm.customerId}
                  onChange={e => setEmergencyForm(f => ({ ...f, customerId: e.target.value }))}
                >
                  <option value="">Select customer</option>
                  {customers.map(c => (
                    <option key={c._id} value={c._id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 mb-1 block">Override Tech</label>
                <select
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                  value={emergencyForm.employeeId}
                  onChange={e => setEmergencyForm(f => ({ ...f, employeeId: e.target.value }))}
                >
                  <option value="">Auto — Nearest Available</option>
                  {activeEmployees.map(e => (
                    <option key={e._id} value={e._id}>{e.name}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Emergency Description</label>
              <textarea
                className="w-full border rounded-lg px-3 py-2 text-sm resize-none"
                rows={3}
                placeholder="Describe the emergency..."
                value={emergencyForm.description}
                onChange={e => setEmergencyForm(f => ({ ...f, description: e.target.value }))}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Estimated Revenue ($)</label>
              <input
                type="number"
                className="w-full border rounded-lg px-3 py-2 text-sm"
                placeholder="0"
                value={emergencyForm.revenue}
                onChange={e => setEmergencyForm(f => ({ ...f, revenue: e.target.value }))}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setEmergencyOpen(false)} className="px-4 py-2 text-sm border dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors dark:text-gray-200">Cancel</button>
              <button
                disabled={!emergencyForm.customerId || emergencySaving}
                onClick={handleEmergencyDispatch}
                className="flex items-center gap-1.5 px-4 py-2 text-sm bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors disabled:opacity-50"
              >
                <Zap className="size-3.5" /> {emergencySaving ? "Dispatching…" : "Dispatch Emergency"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Clock-In Widget ── */}
      <div className="rounded-xl border bg-white dark:bg-gray-900 dark:border-gray-700 p-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className={`size-10 rounded-full flex items-center justify-center shrink-0 ${clockedIn ? "bg-emerald-100" : "bg-gray-100"}`}>
            <Clock className={`size-5 ${clockedIn ? "text-emerald-600" : "text-gray-500"}`} />
          </div>
          <div>
            <p className="text-sm font-semibold">{clockedIn ? "Clocked In" : "Not Clocked In"}</p>
            <p className="text-xs text-gray-500">
              {clockedIn ? `Since ${clockTime} — Office, Columbia MD` : "Clock in to log your hours for today"}
            </p>
          </div>
        </div>
        <button
          onClick={handleClockToggle}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
            clockedIn
              ? "bg-red-600 text-white hover:bg-red-700"
              : "bg-emerald-600 text-white hover:bg-emerald-700"
          }`}
        >
          {clockedIn ? <><LogOut className="size-3.5" /> Clock Out</> : <><LogIn className="size-3.5" /> Clock In</>}
        </button>
      </div>

      {/* Quick Actions */}
      <div className="flex flex-wrap gap-2">
        {[
          { label: "New Job", icon: PlusCircle, href: "/jobs" },
          { label: "Open Jobs", icon: ClipboardList, href: "/open-jobs" },
          { label: "Invoices", icon: Receipt, href: "/invoices" },
          { label: "Customers", icon: Building2, href: "/customers" },
        ].map(a => (
          <button
            key={a.href}
            onClick={() => navigate(a.href)}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg border transition-colors font-medium",
              a.label === "New Job"
                ? "bg-red-600 text-white border-red-600 hover:bg-red-700"
                : "bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700"
            )}
          >
            <a.icon className="size-3.5" /> {a.label}
          </button>
        ))}
      </div>

      {/* KPI Cards */}
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-3">
        {stats.map(stat => (
          <motion.div
            key={stat.title}
            whileHover={{ y: -2, boxShadow: "0 8px 28px rgba(0,0,0,0.09)" }}
            transition={{ type: "spring", stiffness: 400, damping: 28 }}
            className="bg-white dark:bg-gray-900 rounded-xl border dark:border-gray-700 p-4 sm:p-5 cursor-pointer transition-colors"
            onClick={() => navigate(stat.link)}
          >
            <div className="flex items-start justify-between mb-3">
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider leading-tight">{stat.title}</span>
              <div className={cn("rounded-lg p-2 shrink-0", stat.bg)}>
                <stat.icon className={cn("size-4", stat.color)} />
              </div>
            </div>
            <div className="text-xl sm:text-2xl font-extrabold tracking-tight text-gray-900 dark:text-white">
              {loading
                ? <Skeleton className="h-7 w-20 mt-0.5" />
                : statAnim[stat.title]
                  ? <AnimatedValue value={statAnim[stat.title].val} format={statAnim[stat.title].fmt} />
                  : stat.value}
            </div>
            <div className="text-xs text-gray-500 mt-1">{stat.sub}</div>
          </motion.div>
        ))}
      </div>

      {/* ── Setup Checklist (shows until workspace is ready) ─────────────────── */}
      {user?.role === "manager" && (employees.length === 0 || customers.length === 0 || jobs.length === 0) && (
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-5">
          <div className="flex items-start gap-3">
            <div className="size-9 rounded-xl bg-blue-600 flex items-center justify-center shrink-0">
              <Zap className="size-5 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-bold text-gray-900 dark:text-white text-sm">Get started with TechForce Pro</h3>
              <p className="text-xs text-gray-600 dark:text-gray-400 mt-0.5 mb-3">Complete these steps to set up your workspace.</p>
              <div className="space-y-1.5">
                {([
                  { done: employees.length > 0, label: "Add your first employee", link: "/employees" },
                  { done: customers.length > 0, label: "Add your first customer", link: "/customers" },
                  { done: jobs.length > 0, label: "Schedule your first job", link: "/schedule" },
                ] as const).map(step => (
                  <button
                    key={step.label}
                    onClick={() => !step.done && navigate(step.link)}
                    className={cn(
                      "flex items-center gap-2.5 w-full text-left px-3 py-2 rounded-lg text-sm transition-colors",
                      step.done ? "text-emerald-700" : "bg-white dark:bg-gray-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-gray-800 dark:text-gray-200 border border-gray-200 dark:border-gray-700"
                    )}
                  >
                    <span className={cn(
                      "size-5 rounded-full flex items-center justify-center shrink-0 border-2",
                      step.done ? "bg-emerald-500 border-emerald-500" : "border-gray-300"
                    )}>
                      {step.done && <Check className="size-3 text-white" />}
                    </span>
                    <span className={step.done ? "line-through text-emerald-600 opacity-75" : "font-medium"}>{step.label}</span>
                    {!step.done && <ArrowRight className="size-3.5 ml-auto text-blue-400 shrink-0" />}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Monthly Revenue Trend ───────────────────────────────────────────── */}
      {trendData.length > 0 && (
        <div className="bg-white dark:bg-gray-900 dark:border-gray-700 rounded-xl border overflow-hidden">
          <div className="px-5 py-4 border-b dark:border-gray-700 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BarChart3 className="size-4 text-red-600" />
              <h2 className="font-semibold text-sm">
                Revenue Trend{trendData.length > 0
                  ? ` — ${trendData[0].label}${trendData.length > 1 ? ` – ${trendData[trendData.length - 1].label}` : ""}`
                  : ""}
              </h2>
            </div>
            <button onClick={() => navigate("/profitability")} className="text-xs text-red-600 hover:underline flex items-center gap-1">
              P&L Engine <ArrowRight className="size-3" />
            </button>
          </div>
          <div className="p-5">
            <div className="h-40 mb-3">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ef4444" stopOpacity={0.15} />
                      <stop offset="95%" stopColor="#ef4444" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                  <YAxis tickFormatter={v => `$${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 10 }} width={40} />
                  <Tooltip
                    formatter={(v: number) => [formatCurrency(v), "Revenue"]}
                    contentStyle={{ fontSize: 12, borderRadius: 8 }}
                  />
                  <Area type="monotone" dataKey="revenue" stroke="#ef4444" strokeWidth={2} fill="url(#revGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {trendData.map(m => (
                <div key={m.month} className="text-center">
                  <div className="w-full bg-gray-100 dark:bg-gray-700 rounded-full h-1 mb-1 overflow-hidden">
                    <div className="bg-red-500 h-1 rounded-full" style={{ width: `${(m.revenue / maxTrendRev) * 100}%` }} />
                  </div>
                  <div className="text-[10px] text-gray-500 dark:text-gray-400">{m.label}</div>
                  <div className="text-xs font-bold text-gray-900 dark:text-white">{m.revenue > 0 ? `$${Math.round(m.revenue / 1000)}k` : "—"}</div>
                  <div className="text-[9px] text-gray-400">{m.completedCount} jobs</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Today's Schedule ────────────────────────────────────────────────── */}
      <div className="bg-white dark:bg-gray-900 dark:border-gray-700 rounded-xl border overflow-hidden">
        <div className="px-5 py-4 border-b dark:border-gray-700 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarDays className="size-4 text-red-600" />
            <h2 className="font-semibold text-sm">Today's Schedule</h2>
            <span className="ml-1 text-[10px] font-bold bg-red-100 text-red-700 rounded-full px-2 py-0.5">
              {todayJobs.length}
            </span>
          </div>
          <button onClick={() => navigate("/schedule")} className="text-xs text-red-600 hover:underline flex items-center gap-1">
            Full schedule <ArrowRight className="size-3" />
          </button>
        </div>
        {todayJobs.length === 0 ? (
          <p className="text-center text-sm text-gray-400 py-8">No jobs scheduled for today.</p>
        ) : (
          <div className="divide-y dark:divide-gray-800">
            {todayJobs.slice(0, 6).map(job => {
              const emp = employees.find(e => e._id === job.employeeId);
              return (
                <div key={job._id} className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer" onClick={() => navigate("/jobs")}>
                  <div className="flex items-center gap-3 min-w-0">
                    {emp && (
                      <div className="size-7 rounded-full bg-red-100 flex items-center justify-center text-[10px] font-bold text-red-700 shrink-0">
                        {initials(emp.name)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{job.customerName ?? "Customer"}</p>
                      <p className="text-xs text-gray-500 capitalize">{job.serviceType?.replace(/_/g," ")} · {emp?.name ?? "Unassigned"}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-semibold">{formatCurrency(job.revenue ?? 0)}</span>
                    <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium",
                      job.status === "completed" ? "bg-emerald-100 text-emerald-700" :
                      job.status === "in_progress" ? "bg-blue-100 text-blue-700" :
                      "bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300"
                    )}>{job.status?.replace(/_/g," ") ?? "pending"}</span>
                  </div>
                </div>
              );
            })}
            {todayJobs.length > 6 && (
              <p className="text-center text-xs text-gray-400 py-2">+{todayJobs.length - 6} more jobs today</p>
            )}
          </div>
        )}
      </div>

      {/* Job Status Overview */}
      <div
        className="bg-white dark:bg-gray-900 dark:border-gray-700 rounded-xl border p-4 sm:p-5 cursor-pointer hover:shadow-sm transition-shadow"
        onClick={() => navigate("/jobs")}
      >
        <div className="flex items-center gap-2 mb-3">
          <Clock className="size-4 text-red-600" />
          <span className="text-sm font-bold">Job Status Overview</span>
          <ArrowRight className="size-3 text-gray-400 ml-auto" />
        </div>
        <div className="flex gap-1 h-3 rounded-full overflow-hidden mb-3 bg-gray-100 dark:bg-gray-700">
          {completedJobs > 0 && <div className="bg-emerald-500 transition-all" style={{ width: `${(completedJobs / totalJobs) * 100}%` }} />}
          {activeJobs > 0 && <div className="bg-blue-500 transition-all" style={{ width: `${(activeJobs / totalJobs) * 100}%` }} />}
          {pendingJobs > 0 && <div className="bg-gray-300 transition-all" style={{ width: `${(pendingJobs / totalJobs) * 100}%` }} />}
          {issueJobs > 0 && <div className="bg-amber-500 transition-all" style={{ width: `${(issueJobs / totalJobs) * 100}%` }} />}
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-gray-600 dark:text-gray-400">
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-emerald-500" /> {completedJobs} Completed</span>
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-blue-500" /> {activeJobs} In Progress</span>
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-gray-400" /> {pendingJobs} Pending</span>
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-amber-500" /> {issueJobs} Needs Attention</span>
        </div>
      </div>

      {/* Invoice Overview */}
      <div
        className="bg-white dark:bg-gray-900 dark:border-gray-700 rounded-xl border p-4 sm:p-5 cursor-pointer hover:shadow-sm transition-shadow"
        onClick={() => navigate("/invoices")}
      >
        <div className="flex items-center gap-2 mb-3">
          <Receipt className="size-4 text-red-600" />
          <span className="text-sm font-bold">Invoice Overview</span>
          <ArrowRight className="size-3 text-gray-400 ml-auto" />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-lg border p-3 text-center">
            <div className="text-xs text-gray-500 mb-1">Pending</div>
            <div className="text-xl font-extrabold text-amber-600">{loading ? "—" : pendingInvoices.length}</div>
            <div className="text-[10px] text-gray-400">${loading ? "—" : pendingInvoiceTotal.toLocaleString()} total</div>
          </div>
          <div className="rounded-lg border p-3 text-center">
            <div className="text-xs text-gray-500 mb-1">Overdue</div>
            <div className="text-xl font-extrabold text-red-600">{loading ? "—" : overdueInvoices.length}</div>
            <div className="text-[10px] text-gray-400">{overdueInvoices.length > 0 ? "Action needed" : "All clear"}</div>
          </div>
          <div className="rounded-lg border p-3 text-center">
            <div className="text-xs text-gray-500 mb-1">Total</div>
            <div className="text-xl font-extrabold">{loading ? "—" : invoices.length}</div>
            <div className="text-[10px] text-gray-400">${loading ? "—" : invoices.reduce((s, inv) => s + (inv.totalAmount ?? 0), 0).toLocaleString()} billed</div>
          </div>
        </div>
      </div>

      {/* Profit Leak Alerts */}
      {leaks.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 sm:p-5">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="size-4 text-red-600" />
            <span className="text-sm font-bold text-red-700">Profit Leak Alerts</span>
            <button onClick={() => navigate("/profitability")} className="ml-auto text-xs text-red-600 hover:underline">
              Open P&L →
            </button>
          </div>
          <div className="space-y-2">
            {leaks.map((leak, i) => (
              <div
                key={i}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 py-2 border-b border-red-200/50 last:border-0 text-sm cursor-pointer"
                onClick={() => navigate("/employees")}
              >
                <div>
                  <span className="font-semibold text-red-700">{leak.title}: </span>
                  <span className="text-gray-600">{leak.description}</span>
                </div>
                {leak.impact && (
                  <span className="text-xs font-bold text-red-600 shrink-0">
                    {formatCurrency(leak.impact)}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Shop Day Tracker */}
      <div className="bg-white dark:bg-gray-900 dark:border-gray-700 rounded-xl border overflow-hidden">
        <div className="px-5 py-4 border-b dark:border-gray-700 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Wrench className="size-4 text-red-600" />
            <h2 className="font-semibold text-sm">Shop Day Tracker — YTD</h2>
          </div>
          <button onClick={() => navigate("/profitability")} className="text-xs text-red-600 hover:underline flex items-center gap-1">
            P&L Engine <ArrowRight className="size-3" />
          </button>
        </div>
        <div className="p-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {activeEmployees.length === 0 && (
            <p className="text-sm text-gray-400 col-span-3 text-center py-4">No employees — load demo data</p>
          )}
          {activeEmployees.map(emp => {
            const pct = emp.allowedShopDays > 0 ? (emp.shopDaysUsedYtd / emp.allowedShopDays) * 100 : 0;
            const remaining = emp.allowedShopDays - emp.shopDaysUsedYtd;
            const isWarning = pct >= 80;
            const isDanger = pct >= 100;
            return (
              <div
                key={emp._id}
                className={cn(
                  "rounded-xl border p-4 cursor-pointer hover:shadow-sm transition-all",
                  isDanger ? "border-red-300 dark:border-red-800 bg-red-50/50 dark:bg-red-950/20" : isWarning ? "border-amber-200 dark:border-amber-800 bg-amber-50/30 dark:bg-amber-950/15" : "hover:border-red-600/30 dark:border-gray-700"
                )}
                onClick={() => navigate("/employees")}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className="size-8 rounded-full bg-red-100 dark:bg-red-950 flex items-center justify-center text-[10px] font-bold text-red-700 dark:text-red-400">
                      {initials(emp.name)}
                    </div>
                    <div>
                      <div className="text-sm font-semibold leading-tight">{emp.name.split(" ")[0]}</div>
                      <div className="text-[11px] text-gray-500 dark:text-gray-400 capitalize">{emp.role.replace(/_/g, " ")}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={cn("text-lg font-extrabold", isDanger ? "text-red-600" : isWarning ? "text-amber-600" : "text-gray-900 dark:text-white")}>
                      {emp.shopDaysUsedYtd}/{emp.allowedShopDays}
                    </div>
                    <div className="text-[10px] text-gray-400">{remaining > 0 ? `${remaining} left` : "maxed out"}</div>
                  </div>
                </div>
                <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                  <div
                    className={cn("h-2 rounded-full transition-all", isDanger ? "bg-red-600" : isWarning ? "bg-amber-500" : "bg-red-600")}
                    style={{ width: `${Math.min(pct, 100)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Top Customers ───────────────────────────────────────────────────── */}
      {topCustomers.length > 0 && (
        <div className="bg-white dark:bg-gray-900 dark:border-gray-700 rounded-xl border overflow-hidden">
          <div className="px-5 py-4 border-b dark:border-gray-700 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Star className="size-4 text-red-600" />
              <h2 className="font-semibold text-sm">Top Customers by Revenue</h2>
            </div>
            <button onClick={() => navigate("/customers")} className="text-xs text-red-600 hover:underline flex items-center gap-1">
              All customers <ArrowRight className="size-3" />
            </button>
          </div>
          <div className="divide-y dark:divide-gray-800">
            {topCustomers.map((c, idx) => {
              const topRev = topCustomers[0]?.revenue || 1;
              return (
                <div key={c.customerId} className="px-5 py-3 flex items-center gap-3 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer" onClick={() => navigate("/customers")}>
                  <div className={cn("size-6 rounded-full flex items-center justify-center text-[10px] font-black shrink-0",
                    idx === 0 ? "bg-amber-100 text-amber-700" : "bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-300"
                  )}>
                    {idx + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{c.name}</p>
                    <div className="mt-1 w-full bg-gray-100 dark:bg-gray-700 rounded-full h-1.5 overflow-hidden">
                      <div className="bg-red-500 h-1.5 rounded-full transition-all" style={{ width: `${(c.revenue / topRev) * 100}%` }} />
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-gray-900 dark:text-white">{formatCurrency(c.revenue)}</p>
                    <p className="text-[10px] text-gray-400">{c.completedCount} completed</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Team Workload ───────────────────────────────────────────────────── */}
      {teamWorkload.length > 0 && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border dark:border-gray-700 overflow-hidden">
          <div className="px-5 py-4 border-b dark:border-gray-700 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="size-4 text-red-600" />
              <h2 className="font-semibold text-sm">Team Workload This Month</h2>
            </div>
            <button onClick={() => navigate("/employees")} className="text-xs text-red-600 hover:underline flex items-center gap-1">
              Employees <ArrowRight className="size-3" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-gray-50 dark:bg-gray-800 dark:border-gray-700">
                  {["Technician","This Month","Total Jobs","Completed","Revenue"].map(h => (
                    <th key={h} className={cn("py-2.5 px-4 text-[10px] font-semibold uppercase tracking-wider text-gray-400",
                      h === "Technician" ? "text-left" : "text-right")}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y dark:divide-gray-800">
                {teamWorkload.slice(0, 5).map(tw => (
                  <tr key={tw.employeeId} className="hover:bg-gray-50 dark:hover:bg-gray-800">
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-2">
                        <div className="size-7 rounded-full bg-red-100 flex items-center justify-center text-[10px] font-bold text-red-700 shrink-0">
                          {initials(tw.name)}
                        </div>
                        <div>
                          <p className="font-medium text-gray-900 dark:text-white text-xs leading-tight">{tw.name}</p>
                          <p className="text-[10px] text-gray-400 capitalize">{tw.role?.replace(/_/g," ")}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <span className="font-semibold">{tw.thisMonthJobs}</span>
                    </td>
                    <td className="py-2.5 px-4 text-right text-gray-600 dark:text-gray-400">{tw.totalJobs}</td>
                    <td className="py-2.5 px-4 text-right">
                      <span className="text-emerald-600 font-semibold">{tw.completedJobs}</span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-semibold">{formatCurrency(tw.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Recent Jobs */}
      <div className="bg-white dark:bg-gray-900 dark:border-gray-700 rounded-xl border overflow-hidden">
        <div className="px-5 py-4 border-b dark:border-gray-700 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="size-4 text-red-600" />
            <h2 className="font-semibold text-sm">Recent Jobs</h2>
          </div>
          <button onClick={() => navigate("/jobs")} className="text-xs text-red-600 hover:underline flex items-center gap-1">
            All jobs <ArrowRight className="size-3" />
          </button>
        </div>
        <div className="divide-y">
          {jobs.length === 0 && (
            <p className="text-center text-sm text-gray-400 py-8">No jobs yet — load demo data</p>
          )}
          {[...jobs].sort((a, b) => (b._creationTime ?? 0) - (a._creationTime ?? 0)).slice(0, 6).map(job => (
            <div key={job._id} className="px-5 py-3 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors cursor-pointer" onClick={() => navigate("/jobs")}>
              <div>
                <p className="text-sm font-medium text-gray-900 dark:text-white">{job.customerName ?? "Unknown"}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">{job.serviceType?.replace(/_/g, " ")} · {job.scheduledDate ?? "TBD"}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm font-semibold text-gray-900 dark:text-white">{formatCurrency(job.revenue ?? 0)}</span>
                <span className={cn(
                  "text-xs px-2 py-0.5 rounded-full font-medium",
                  job.status === "completed" ? "bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400" :
                  job.status === "in_progress" ? "bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400" :
                  job.status === "return" || job.status === "will_return" ? "bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400" :
                  "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400"
                )}>
                  {job.status?.replace(/_/g, " ")}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
