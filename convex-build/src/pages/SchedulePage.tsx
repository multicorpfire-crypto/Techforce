import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useAuth } from "@/contexts/AuthContext";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { formatCurrency, cn } from "@/lib/utils";
import type { Id } from "@/convex/_generated/dataModel";
import { toast } from "sonner";

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function getMonday(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function getWeekDays(weekStart: Date): string[] {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + i);
    return d.toISOString().slice(0, 10);
  });
}

function jobCardStyle(job: any): string {
  if (job.status === "completed")  return "bg-emerald-50 border-emerald-200 text-emerald-800";
  if (job.status === "in_progress") return "bg-blue-50 border-blue-200 text-blue-800";
  if (job.priority === "high")      return "bg-red-50 border-red-200 text-red-800";
  return "bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200";
}

export function SchedulePage() {
  const { user } = useAuth();
  const isManager = user?.role === "manager";

  const [weekStart, setWeekStart] = useState<Date>(() => getMonday(new Date()));
  const [dragJobId,  setDragJobId]  = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);

  const days    = getWeekDays(weekStart);
  const today   = new Date().toISOString().slice(0, 10);

  const orgId     = user?.organizationId as any;
  const allJobs   = (useQuery(api.jobs.list, { organizationId: orgId }) ?? []) as any[];
  const employees = (useQuery(api.employees.list, { organizationId: orgId }) ?? []) as any[];
  const updateJob = useMutation(api.jobs.update);

  const weekJobsMap: Record<string, any[]> = Object.fromEntries(days.map(d => [d, []]));
  for (const job of allJobs) {
    if (job.scheduledDate && weekJobsMap[job.scheduledDate] !== undefined) {
      weekJobsMap[job.scheduledDate].push(job);
    }
  }

  function prevWeek() { setWeekStart(d => { const n = new Date(d); n.setDate(n.getDate() - 7); return n; }); }
  function nextWeek() { setWeekStart(d => { const n = new Date(d); n.setDate(n.getDate() + 7); return n; }); }
  function goToday()  { setWeekStart(getMonday(new Date())); }

  async function handleDrop(targetDate: string) {
    if (!dragJobId || !isManager) { setDropTarget(null); setDragJobId(null); return; }
    const source = dragJobId;
    setDropTarget(null);
    setDragJobId(null);
    try {
      await updateJob({ id: source as Id<"jobs">, scheduledDate: targetDate });
      toast.success("Job rescheduled");
    } catch {
      toast.error("Failed to reschedule job");
    }
  }

  const weekLabel = `${weekStart.toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${new Date(days[6]).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
            <Calendar className="size-6 text-red-600 shrink-0" /> Schedule
          </h1>
          <p className="text-sm text-gray-500">{weekLabel}</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={prevWeek} className="p-2 rounded-lg border hover:bg-gray-50 transition-colors">
            <ChevronLeft className="size-4" />
          </button>
          <button onClick={goToday} className="px-3 py-1.5 text-sm font-medium rounded-lg border hover:bg-gray-50 transition-colors">
            Today
          </button>
          <button onClick={nextWeek} className="p-2 rounded-lg border hover:bg-gray-50 transition-colors">
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>

      {isManager && (
        <p className="text-xs text-gray-400">
          💡 Drag job cards between day columns to reschedule
        </p>
      )}

      {/* 7-day drag-and-drop grid */}
      <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
        <div className="grid grid-cols-7 gap-1.5 min-w-[700px]">
          {days.map((d, i) => {
            const jobs     = weekJobsMap[d] ?? [];
            const isToday  = d === today;
            const isDrop   = dropTarget === d;

            return (
              <div
                key={d}
                onDragOver={e => { e.preventDefault(); if (dragJobId) setDropTarget(d); }}
                onDragLeave={e => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) setDropTarget(null);
                }}
                onDrop={() => handleDrop(d)}
                className={cn(
                  "rounded-xl border p-2 min-h-[180px] flex flex-col gap-1.5 transition-all duration-150",
                  isToday ? "border-red-400 bg-red-50/50" : "bg-white border-gray-200 dark:bg-gray-900 dark:border-gray-700",
                  isDrop  && "border-blue-400 bg-blue-50/60 ring-2 ring-blue-300 ring-inset scale-[1.01]"
                )}
              >
                <div className={cn(
                  "text-center pb-1 border-b border-gray-100",
                  isToday && "border-red-100"
                )}>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{DAY_NAMES[i]}</p>
                  <p className={cn("text-base font-bold", isToday ? "text-red-600" : "text-gray-800")}>{d.slice(8)}</p>
                </div>

                <div className="flex flex-col gap-1 flex-1">
                  {jobs.map((job: any) => (
                    <div
                      key={job._id}
                      draggable={isManager}
                      onDragStart={() => { setDragJobId(job._id); setDropTarget(null); }}
                      onDragEnd={() => { setDragJobId(null); setDropTarget(null); }}
                      className={cn(
                        "rounded-lg border px-2 py-1.5 text-[10px] leading-snug space-y-0.5 select-none",
                        "transition-all duration-100",
                        jobCardStyle(job),
                        isManager && "cursor-grab active:cursor-grabbing active:scale-95",
                        dragJobId === job._id && "opacity-40 scale-95"
                      )}
                      title={isManager ? "Drag to reschedule" : undefined}
                    >
                      <p className="font-semibold truncate">{job.customerName ?? "Customer"}</p>
                      <p className="opacity-70 capitalize truncate">
                        {job.serviceType?.replace(/_/g, " ")}
                      </p>
                      {job.employeeName && (
                        <p className="opacity-60 truncate">{job.employeeName}</p>
                      )}
                      {(job.revenue ?? 0) > 0 && (
                        <p className="font-medium opacity-75">{formatCurrency(job.revenue)}</p>
                      )}
                    </div>
                  ))}

                  {jobs.length === 0 && !isDrop && (
                    <p className="text-[10px] text-gray-300 text-center mt-2 select-none">—</p>
                  )}
                  {isDrop && (
                    <div className="flex-1 flex items-center justify-center text-[10px] font-semibold text-blue-500">
                      Drop to reschedule
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Employee Overview table */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border dark:border-gray-700 overflow-hidden">
        <div className="px-5 py-4 border-b dark:border-gray-700 flex items-center justify-between">
          <h2 className="font-semibold">Employee Overview</h2>
          <span className="text-xs text-gray-400">{weekLabel}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-800 text-xs text-gray-500 uppercase">
              <tr>
                <th className="px-4 py-3 text-left">Employee</th>
                <th className="px-4 py-3 text-left hidden sm:table-cell">Role</th>
                <th className="px-4 py-3 text-center">This Week</th>
                <th className="px-4 py-3 text-center">Shop Days</th>
                <th className="px-4 py-3 text-right hidden sm:table-cell">Utilization</th>
              </tr>
            </thead>
            <tbody className="divide-y dark:divide-gray-700">
              {employees.filter((e: any) => e.isActive).map((emp: any) => {
                const weekJobCount = (weekJobsMap[days[0]] ?? []).filter((j: any) => j.employeeId === emp._id).length
                  + (weekJobsMap[days[1]] ?? []).filter((j: any) => j.employeeId === emp._id).length
                  + (weekJobsMap[days[2]] ?? []).filter((j: any) => j.employeeId === emp._id).length
                  + (weekJobsMap[days[3]] ?? []).filter((j: any) => j.employeeId === emp._id).length
                  + (weekJobsMap[days[4]] ?? []).filter((j: any) => j.employeeId === emp._id).length
                  + (weekJobsMap[days[5]] ?? []).filter((j: any) => j.employeeId === emp._id).length
                  + (weekJobsMap[days[6]] ?? []).filter((j: any) => j.employeeId === emp._id).length;
                return (
                  <tr key={emp._id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                    <td className="px-4 py-3 font-medium">{emp.name}</td>
                    <td className="px-4 py-3 text-gray-500 capitalize hidden sm:table-cell">{emp.role?.replace(/_/g, " ")}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={cn(
                        "px-2 py-0.5 rounded-full text-xs font-medium",
                        weekJobCount > 0 ? "bg-blue-50 text-blue-700" : "bg-gray-100 text-gray-500"
                      )}>
                        {weekJobCount} job{weekJobCount !== 1 ? "s" : ""}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center text-xs text-gray-600">
                      {emp.shopDaysUsedYtd}/{emp.allowedShopDays}
                    </td>
                    <td className="px-4 py-3 text-right hidden sm:table-cell">
                      <span className={cn(
                        "px-2 py-0.5 rounded-full text-xs font-medium",
                        emp.utilizationPct >= 80 ? "bg-green-100 text-green-700"
                        : emp.utilizationPct >= 60 ? "bg-yellow-100 text-yellow-700"
                        : "bg-red-100 text-red-700"
                      )}>
                        {emp.utilizationPct}%
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
