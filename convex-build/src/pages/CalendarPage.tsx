import { useState, useEffect, useMemo, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  ChevronLeft, ChevronRight, Plus, CalendarDays, List, X,
  Clock, User, DollarSign, Briefcase, GripVertical, Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { toast } from "sonner";
import type { ConvexCustomer, ConvexEmployee, ConvexJob } from "@/lib/convex-types";
import { useNavigate } from "react-router-dom";
import { AddJobDialog } from "@/components/AddJobDialog";

// ─── Constants ────────────────────────────────────────────────────────────────

const PRIORITY_COLORS: Record<string, string> = {
  high:   "bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-300",
  medium: "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300",
  low:    "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300",
};

const STATUS_COLORS: Record<string, string> = {
  completed:   "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
  scheduled:   "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
  "in-progress": "bg-primary/10 text-primary",
  pending:     "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300",
  cancelled:   "bg-red-50 text-red-500 dark:bg-red-900/20 dark:text-red-400",
};

const DOW    = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getCalendarGrid(year: number, month: number): (Date | null)[] {
  const firstDay = new Date(year, month, 1);
  const lastDay  = new Date(year, month + 1, 0);
  const startDow = firstDay.getDay();
  const days: (Date | null)[] = [];
  for (let i = 0; i < startDow; i++) days.push(null);
  for (let d = 1; d <= lastDay.getDate(); d++) days.push(new Date(year, month, d));
  while (days.length % 7 !== 0) days.push(null);
  return days;
}

function toYMD(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}

function fmt(v: number) {
  return new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0}).format(v);
}

// ─── Main Calendar Page ───────────────────────────────────────────────────────

export function CalendarPage() {
  const navigate = useNavigate();
  const today    = new Date();

  const [year,        setYear]        = useState(() => {
    const v = localStorage.getItem("tfpro_cal_year");
    return v ? Number(v) : today.getFullYear();
  });
  const [month,       setMonth]       = useState(() => {
    const v = localStorage.getItem("tfpro_cal_month");
    return v !== null ? Number(v) : today.getMonth();
  });

  useEffect(() => { localStorage.setItem("tfpro_cal_year",  String(year));  }, [year]);
  useEffect(() => { localStorage.setItem("tfpro_cal_month", String(month)); }, [month]);
  const [view,        setView]        = useState<"month" | "list">("month");
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [addJobDate,  setAddJobDate]  = useState("");
  const [addJobOpen,  setAddJobOpen]  = useState(false);

  const { user } = useAuth();
  const orgId = user?.organizationId as any;
  const jobs      = (useQuery(api.jobs.list, { organizationId: orgId })      ?? []) as ConvexJob[];
  const customers = (useQuery(api.customers.list, { organizationId: orgId }) ?? []) as ConvexCustomer[];
  const employees = (useQuery(api.employees.list, { organizationId: orgId }) ?? []) as ConvexEmployee[];
  const updateJob = useMutation(api.jobs.update);
  const [loading,     setLoading]     = useState(true);
  const [dragJobId,   setDragJobId]   = useState<string | null>(null);
  const [dragOverDate, setDragOverDate] = useState<string | null>(null);


  const calendarDays = useMemo(() => getCalendarGrid(year, month), [year, month]);

  const jobsByDate = useMemo(() => {
    const map: Record<string, any[]> = {};
    jobs.forEach(j => {
      if (j.scheduledDate) {
        const d = j.scheduledDate.slice(0, 10);
        if (!map[d]) map[d] = [];
        map[d].push(j);
      }
    });
    return map;
  }, [jobs]);

  // Month with the most scheduled jobs — used for the "Jump to data" button
  const bestDataMonth = useMemo(() => {
    const counts: Record<string, number> = {};
    Object.keys(jobsByDate).forEach(date => {
      const key = date.slice(0, 7);
      counts[key] = (counts[key] ?? 0) + jobsByDate[date].length;
    });
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    return sorted[0]?.[0] ?? null; // "YYYY-MM"
  }, [jobsByDate]);

  const unscheduledJobs = useMemo(() => jobs.filter(j => !j.scheduledDate), [jobs]);

  const currentMonthKey = `${year}-${String(month + 1).padStart(2, "0")}`;
  const showJumpBtn = bestDataMonth && bestDataMonth !== currentMonthKey;

  function jumpToDataMonth() {
    if (!bestDataMonth) return;
    const [y, m] = bestDataMonth.split("-");
    setYear(Number(y));
    setMonth(Number(m) - 1);
    setSelectedDay(null);
  }

  function prevMonth() {
    if (month === 0) { setYear(y => y - 1); setMonth(11); }
    else setMonth(m => m - 1);
    setSelectedDay(null);
  }
  function nextMonth() {
    if (month === 11) { setYear(y => y + 1); setMonth(0); }
    else setMonth(m => m + 1);
    setSelectedDay(null);
  }
  function goToday() {
    setYear(today.getFullYear());
    setMonth(today.getMonth());
    setSelectedDay(toYMD(today));
  }

  function openAddJob(date: string) {
    setAddJobDate(date);
    setAddJobOpen(true);
  }

  // ── Drag-and-drop handlers ─────────────────────────────────────────────────
  function handleJobDragStart(e: React.DragEvent, jobId: string, fromDate: string) {
    e.stopPropagation();
    setDragJobId(jobId);
    e.dataTransfer.setData("jobId", jobId);
    e.dataTransfer.setData("fromDate", fromDate);
    e.dataTransfer.effectAllowed = "move";
  }

  function handleDragEnd() {
    setDragJobId(null);
    setDragOverDate(null);
  }

  async function handleDropOnDay(e: React.DragEvent, toDate: string) {
    e.preventDefault();
    e.stopPropagation();
    const jobId    = e.dataTransfer.getData("jobId");
    const fromDate = e.dataTransfer.getData("fromDate");
    setDragOverDate(null);
    setDragJobId(null);
    if (!jobId || fromDate === toDate) return;
    try {
      await updateJob({ id: jobId as Id<"jobs">, scheduledDate: toDate });
      const label = new Date(toDate + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
      toast.success(`Job rescheduled to ${label}`);
      setSelectedDay(toDate);
    } catch {
      toast.error("Failed to reschedule job.");
    }
  }

  const todayStr    = toYMD(today);
  const selectedJobs = selectedDay ? (jobsByDate[selectedDay] ?? []) : [];

  const monthStart = `${year}-${String(month+1).padStart(2,"0")}-01`;
  const monthEnd   = `${year}-${String(month+1).padStart(2,"0")}-${String(new Date(year, month+1, 0).getDate()).padStart(2,"0")}`;
  const monthJobs  = useMemo(() =>
    jobs
      .filter(j => j.scheduledDate && j.scheduledDate.slice(0,10) >= monthStart && j.scheduledDate.slice(0,10) <= monthEnd)
      .sort((a, b) => (a.scheduledDate ?? "").localeCompare(b.scheduledDate ?? "")),
    [jobs, monthStart, monthEnd]
  );

  const monthRevenue = monthJobs.reduce((s, j) => s + j.revenue, 0);

  return (
    <div className="space-y-4 max-w-7xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
            <CalendarDays className="size-6 text-primary shrink-0"/> Job Calendar
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">Schedule and manage jobs by date — click any day to view or add jobs</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="outline" size="sm" className="text-xs" onClick={goToday}>Today</Button>
          {showJumpBtn && (
            <Button variant="outline" size="sm" className="gap-1.5 text-xs text-orange-600 border-orange-300 hover:bg-orange-50 hover:text-orange-700" onClick={jumpToDataMonth}>
              <Zap className="size-3.5"/> Jump to data
            </Button>
          )}
          <Button
            variant={view === "month" ? "default" : "outline"}
            size="sm"
            className="gap-1.5 text-xs"
            onClick={() => setView("month")}
          >
            <CalendarDays className="size-3.5"/> Month
          </Button>
          <Button
            variant={view === "list" ? "default" : "outline"}
            size="sm"
            className="gap-1.5 text-xs"
            onClick={() => setView("list")}
          >
            <List className="size-3.5"/> List
          </Button>
          <Button size="sm" className="gap-1.5 text-xs" onClick={() => openAddJob(todayStr)}>
            <Plus className="size-3.5"/> Add Job
          </Button>
        </div>
      </div>

      {/* Month nav + summary */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" className="size-8" onClick={prevMonth}>
            <ChevronLeft className="size-4"/>
          </Button>
          <h2 className="text-lg font-semibold min-w-[170px] text-center">
            {MONTHS[month]} {year}
          </h2>
          <Button variant="ghost" size="icon" className="size-8" onClick={nextMonth}>
            <ChevronRight className="size-4"/>
          </Button>
        </div>
        <div className="flex items-center gap-4 text-sm flex-wrap">
          <span className="text-muted-foreground flex items-center gap-1">
            <Briefcase className="size-3.5"/>
            {monthJobs.length} job{monthJobs.length !== 1 ? "s" : ""}
          </span>
          {monthRevenue > 0 && (
            <span className="text-emerald-600 font-semibold flex items-center gap-1">
              <DollarSign className="size-3.5"/>
              {fmt(monthRevenue)}
            </span>
          )}
          {unscheduledJobs.length > 0 && (
            <span className="text-amber-600 flex items-center gap-1 text-xs font-medium cursor-pointer hover:text-amber-700" title="These jobs have no scheduled date and won't appear on the calendar">
              <Clock className="size-3.5"/>
              {unscheduledJobs.length} unscheduled
            </span>
          )}
        </div>
      </div>

      {view === "month" ? (
        <div className="flex gap-4">
          {/* Calendar Grid */}
          <div className="flex-1 rounded-xl border border-border bg-card overflow-hidden">
            {/* Day-of-week headers */}
            <div className="grid grid-cols-7 border-b border-border bg-muted/30">
              {DOW.map(d => (
                <div key={d} className="py-2.5 text-center text-xs font-semibold text-muted-foreground">{d}</div>
              ))}
            </div>
            {/* Day cells */}
            <div className="grid grid-cols-7">
              {calendarDays.map((day, idx) => {
                if (!day) {
                  return (
                    <div
                      key={idx}
                      className="border-r border-b border-border/40 bg-muted/10 min-h-[110px]"
                    />
                  );
                }
                const dateStr  = toYMD(day);
                const dayJobs  = jobsByDate[dateStr] ?? [];
                const isToday  = dateStr === todayStr;
                const isSel    = dateStr === selectedDay;
                const isPast   = dateStr < todayStr && !isToday;

                const isDragTarget = dragOverDate === dateStr && dragJobId !== null;

                return (
                  <div
                    key={idx}
                    onClick={() => setSelectedDay(isSel ? null : dateStr)}
                    onDragOver={e => { e.preventDefault(); setDragOverDate(dateStr); }}
                    onDragEnter={e => { e.preventDefault(); setDragOverDate(dateStr); }}
                    onDragLeave={e => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                        setDragOverDate(null);
                      }
                    }}
                    onDrop={e => handleDropOnDay(e, dateStr)}
                    className={`border-r border-b border-border/40 min-h-[148px] p-2.5 cursor-pointer transition-colors
                      ${isDragTarget ? "bg-primary/10 ring-2 ring-inset ring-primary/60" : isSel ? "bg-primary/5 ring-2 ring-inset ring-primary" : "hover:bg-muted/30"}
                      ${isPast ? "opacity-60" : ""}
                    `}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className={`text-sm font-semibold w-7 h-7 flex items-center justify-center rounded-full transition-colors
                        ${isToday ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted"}
                      `}>
                        {day.getDate()}
                      </span>
                      {dayJobs.length > 0 && (
                        <span className="text-[10px] font-medium text-muted-foreground">{dayJobs.length}</span>
                      )}
                    </div>
                    <div className="space-y-0.5">
                      {dayJobs.slice(0, 3).map(job => {
                        const assignedEmp = employees.find(e => e._id === job.employeeId);
                        return (
                          <div
                            key={job._id}
                            draggable
                            onDragStart={e => handleJobDragStart(e, job._id, dateStr)}
                            onDragEnd={handleDragEnd}
                            onClick={e => { e.stopPropagation(); navigate(`/jobs/${job._id}`); }}
                            className={`text-[10px] rounded px-1.5 py-0.5 cursor-grab active:cursor-grabbing font-medium leading-tight border select-none transition-opacity
                              ${STATUS_COLORS[job.status] ?? STATUS_COLORS.pending}
                              ${dragJobId === job._id ? "opacity-30 scale-95" : ""}
                            `}
                            title={`${job.customerName} — ${job.serviceType}${assignedEmp ? ` · ${assignedEmp.name}` : ""} · Drag to reschedule`}
                          >
                            <div className="flex items-center gap-0.5">
                              <GripVertical className="size-2 opacity-40 shrink-0 -ml-0.5" />
                              <div className="truncate">{job.customerName}</div>
                            </div>
                            {assignedEmp && (
                              <div className="text-[9px] opacity-70 truncate pl-2">{assignedEmp.name.split(" ")[0]}</div>
                            )}
                          </div>
                        );
                      })}
                      {dayJobs.length > 3 && (
                        <div className="text-[10px] text-muted-foreground pl-1">+{dayJobs.length - 3} more</div>
                      )}
                    </div>
                    {isDragTarget && (
                      <div className="mt-1 text-[9px] text-primary/70 font-medium text-center">Drop to reschedule</div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Day detail panel */}
          {selectedDay && (
            <div className="w-72 shrink-0 rounded-xl border border-border bg-card overflow-hidden flex flex-col">
              <div className="px-4 py-3 border-b border-border flex items-center justify-between bg-muted/30">
                <div>
                  <div className="font-semibold text-sm text-foreground">
                    {new Date(selectedDay + "T12:00:00").toLocaleDateString("en-US", {
                      weekday: "long", month: "short", day: "numeric",
                    })}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {selectedJobs.length} job{selectedJobs.length !== 1 ? "s" : ""}
                    {selectedJobs.length > 0 && (
                      <span className="ml-1 text-emerald-600 font-medium">
                        · {fmt(selectedJobs.reduce((s, j) => s + j.revenue, 0))}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => setSelectedDay(null)}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                >
                  <X className="size-4"/>
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {selectedJobs.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground text-xs">
                    No jobs scheduled for this day
                  </div>
                ) : (
                  selectedJobs.map(job => {
                    const emp = employees.find(e => e._id === job.employeeId);
                    return (
                      <div
                        key={job._id}
                        onClick={() => navigate(`/jobs/${job._id}`)}
                        className="rounded-lg border border-border bg-background p-3 cursor-pointer hover:bg-muted/30 transition-colors space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-1">
                          <div className="font-medium text-sm text-foreground leading-tight">{job.customerName}</div>
                          <Badge
                            variant="outline"
                            className={`text-[10px] shrink-0 ${PRIORITY_COLORS[job.priority] ?? ""}`}
                          >
                            {job.priority}
                          </Badge>
                        </div>
                        <div className="text-xs text-muted-foreground truncate">{job.serviceType}</div>
                        <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
                          {job.scheduledTime && (
                            <span className="flex items-center gap-0.5">
                              <Clock className="size-3"/>{job.scheduledTime}
                            </span>
                          )}
                          {emp && (
                            <span className="flex items-center gap-0.5">
                              <User className="size-3"/>{emp.name.split(" ")[0]}
                            </span>
                          )}
                          {job.revenue > 0 && (
                            <span className="flex items-center gap-0.5 text-emerald-600 font-medium">
                              <DollarSign className="size-3"/>{fmt(job.revenue)}
                            </span>
                          )}
                        </div>
                        <Badge
                          variant="secondary"
                          className={`text-[10px] ${STATUS_COLORS[job.status] ?? ""}`}
                        >
                          {job.status}
                        </Badge>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="p-3 border-t border-border">
                <Button
                  size="sm"
                  className="w-full gap-1.5 text-xs"
                  onClick={() => openAddJob(selectedDay)}
                >
                  <Plus className="size-3.5"/> Add Job on This Day
                </Button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* ── List View ── */
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          {monthJobs.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground text-sm">
              No jobs scheduled this month
            </div>
          ) : (
            <div className="divide-y divide-border/50">
              {monthJobs.map(job => {
                const emp  = employees.find(e => e._id === job.employeeId);
                const cust = customers.find(c => c._id === job.customerId);
                const dateObj = job.scheduledDate
                  ? new Date(job.scheduledDate + "T12:00:00")
                  : null;
                return (
                  <div
                    key={job._id}
                    onClick={() => navigate(`/jobs/${job._id}`)}
                    className="px-4 py-3 flex items-center gap-4 hover:bg-muted/30 cursor-pointer transition-colors"
                  >
                    {/* Date badge */}
                    <div className="shrink-0 text-center w-12">
                      {dateObj && (
                        <>
                          <div className="text-[10px] text-muted-foreground uppercase">
                            {dateObj.toLocaleDateString("en-US",{month:"short"})}
                          </div>
                          <div className="text-xl font-bold text-foreground leading-tight">
                            {dateObj.getDate()}
                          </div>
                          <div className="text-[10px] text-muted-foreground">
                            {dateObj.toLocaleDateString("en-US",{weekday:"short"})}
                          </div>
                        </>
                      )}
                    </div>

                    {/* Main info */}
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-sm text-foreground">{job.customerName}</div>
                      <div className="text-xs text-muted-foreground truncate">{job.serviceType}</div>
                      {cust && (
                        <div className="text-[10px] text-muted-foreground truncate">{cust.address}</div>
                      )}
                    </div>

                    {/* Right meta */}
                    <div className="shrink-0 text-right space-y-0.5">
                      {job.revenue > 0 && (
                        <div className="text-sm font-semibold text-emerald-600">{fmt(job.revenue)}</div>
                      )}
                      {emp && (
                        <div className="text-xs text-muted-foreground">{emp.name.split(" ")[0]}</div>
                      )}
                      {job.scheduledTime && (
                        <div className="text-xs text-muted-foreground">{job.scheduledTime}</div>
                      )}
                    </div>

                    {/* Badges */}
                    <div className="shrink-0 flex flex-col items-end gap-1">
                      <Badge
                        variant="secondary"
                        className={`text-[10px] ${STATUS_COLORS[job.status] ?? ""}`}
                      >
                        {job.status}
                      </Badge>
                      <Badge
                        variant="outline"
                        className={`text-[10px] ${PRIORITY_COLORS[job.priority] ?? ""}`}
                      >
                        {job.priority}
                      </Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Status legend */}
      <div className="flex items-center gap-3 flex-wrap text-[10px] text-muted-foreground">
        <span className="font-semibold">Legend:</span>
        {Object.entries(STATUS_COLORS).map(([s, cls]) => (
          <span key={s} className={`px-1.5 py-0.5 rounded border font-medium ${cls}`}>
            {s}
          </span>
        ))}
      </div>

      {/* Add Job Dialog */}
      <AddJobDialog
        open={addJobOpen}
        date={addJobDate}
        onClose={() => setAddJobOpen(false)}
        onSaved={() => {
          setAddJobOpen(false);
          setSelectedDay(addJobDate);
        }}
      />
    </div>
  );
}
