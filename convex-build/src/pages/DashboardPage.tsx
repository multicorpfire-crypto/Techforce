import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { formatCurrency } from "../lib/utils";
import { TrendingUp, Users, Briefcase, DollarSign, RotateCcw, CalendarX, AlertTriangle, Building } from "lucide-react";

function KPI({ label, value, icon: Icon, color }: { label: string; value: string; icon: React.ElementType; color: string }) {
  return (
    <div className="bg-white rounded-xl border p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-gray-500 mb-1">{label}</p>
          <p className="text-2xl font-bold text-gray-900">{value}</p>
        </div>
        <div className={`size-10 rounded-lg flex items-center justify-center ${color}`}>
          <Icon className="size-5" />
        </div>
      </div>
    </div>
  );
}

export function DashboardPage() {
  const summary = useQuery(api.dashboard.summary);
  const employees = useQuery(api.employees.list) ?? [];
  const jobs = useQuery(api.jobs.list, {}) ?? [];
  const openJobs = useQuery(api.openJobs.list) ?? [];

  if (!summary) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin size-8 border-4 border-red-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  const recentJobs = [...jobs].sort((a: any, b: any) => (b._creationTime ?? 0) - (a._creationTime ?? 0)).slice(0, 5);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Command Center</h1>
        <p className="text-gray-500 text-sm">Multicorp Fire Protection Services — Live Dashboard</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPI label="Revenue YTD" value={formatCurrency(summary.revenueYtd)} icon={DollarSign} color="bg-emerald-100 text-emerald-600" />
        <KPI label="Team Utilization" value={`${summary.teamUtilizationPct}%`} icon={TrendingUp} color="bg-blue-100 text-blue-600" />
        <KPI label="Active Techs" value={String(summary.activeTechCount)} icon={Users} color="bg-purple-100 text-purple-600" />
        <KPI label="Open Jobs" value={String(summary.openJobCount)} icon={Briefcase} color="bg-amber-100 text-amber-600" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPI label="Shop Day Cost YTD" value={formatCurrency(summary.shopDayCostYtd)} icon={Building} color="bg-red-100 text-red-600" />
        <KPI label="Projected Savings" value={formatCurrency(summary.projectedAnnualSavings)} icon={TrendingUp} color="bg-emerald-100 text-emerald-600" />
        <KPI label="Returns Queue" value={String(summary.returnJobCount)} icon={RotateCcw} color="bg-orange-100 text-orange-600" />
        <KPI label="Reschedules" value={String(summary.rescheduleJobCount)} icon={CalendarX} color="bg-red-100 text-red-600" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Jobs */}
        <div className="bg-white rounded-xl border">
          <div className="px-5 py-4 border-b flex items-center justify-between">
            <h2 className="font-semibold text-sm">Recent Jobs</h2>
            <span className="text-xs text-gray-500">{jobs.length} total</span>
          </div>
          <div className="divide-y">
            {recentJobs.length === 0 && (
              <p className="text-center text-sm text-gray-400 py-8">No jobs yet — load demo data</p>
            )}
            {recentJobs.map((job: any) => (
              <div key={job._id} className="px-5 py-3 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">{job.customerName ?? "Unknown"}</p>
                  <p className="text-xs text-gray-500">{job.serviceType} · {job.scheduledDate ?? "TBD"}</p>
                </div>
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                  job.status === "completed" ? "bg-emerald-100 text-emerald-700" :
                  job.status === "in_progress" ? "bg-blue-100 text-blue-700" :
                  job.status === "return" ? "bg-orange-100 text-orange-700" :
                  "bg-gray-100 text-gray-600"
                }`}>{job.status}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Active Employees */}
        <div className="bg-white rounded-xl border">
          <div className="px-5 py-4 border-b flex items-center justify-between">
            <h2 className="font-semibold text-sm">Active Employees</h2>
            <span className="text-xs text-gray-500">{employees.filter((e: any) => e.isActive).length} active</span>
          </div>
          <div className="divide-y">
            {employees.filter((e: any) => e.isActive).slice(0, 5).map((emp: any) => (
              <div key={emp._id} className="px-5 py-3 flex items-center gap-3">
                <div className="size-8 rounded-full bg-red-100 flex items-center justify-center text-xs font-bold text-red-700">
                  {emp.name.split(" ").map((w: string) => w[0]).join("").slice(0, 2)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">{emp.name}</p>
                  <p className="text-xs text-gray-500">{emp.role.replace(/_/g, " ")}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-medium text-blue-600">{emp.utilizationPct}%</p>
                  <p className="text-[10px] text-gray-400">util</p>
                </div>
              </div>
            ))}
            {employees.filter((e: any) => e.isActive).length === 0 && (
              <p className="text-center text-sm text-gray-400 py-8">No employees — load demo data</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
