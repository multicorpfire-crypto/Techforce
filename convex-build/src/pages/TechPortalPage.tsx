import { initials, serviceTypeLabel, cn } from "@/lib/utils";
import type { Id } from "@/convex/_generated/dataModel";
import { useState, useEffect, useMemo, useRef } from "react";
import { ProfitPulseWidget } from "@/components/ProfitPulseWidget";
import { useNavigate } from "react-router-dom";
import {
  CalendarDays,
  CalendarOff,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ClipboardList,
  FileText,
  LogIn,
  LogOut,
  MapPin,
  MessageSquare,
  RotateCcw,
  Upload,
  UserRound,
  Wrench,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";

import { useAuth } from "@/contexts/AuthContext";
import { LicenseAlertBanner } from "@/components/LicenseAlertBanner";
import { JobSearchBar, applyJobSearch, type JobSearchCriteria } from "@/components/JobSearchBar";
import type { ConvexEmployee, ConvexJob, ConvexOpenJob, ConvexTimeOff, TechJob } from "@/lib/convex-types";

// ─── Status types & persistence ─────────────────────────────────────────

type TechStatus = "pending" | "en-route" | "on-site" | "in-progress" | "completed";

const STATUS_ORDER: TechStatus[] = ["pending", "en-route", "on-site", "in-progress", "completed"];

const STATUS_KEY = "tfpro_job_statuses";

function loadStatuses(): Record<string, TechStatus> {
  try {
    const raw = localStorage.getItem(STATUS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, TechStatus>) : {};
  } catch { return {}; }
}

function saveStatuses(s: Record<string, TechStatus>) {
  localStorage.setItem(STATUS_KEY, JSON.stringify(s));
}

function jobStatusToTechStatus(s: string): TechStatus {
  if (s === "completed") return "completed";
  if (s === "in-progress" || s === "in_progress") return "in-progress";
  if (s === "en-route"  || s === "en_route")  return "en-route";
  if (s === "on-site"   || s === "on_site")   return "on-site";
  return "pending";
}
function techStatusToConvex(s: TechStatus): string {
  const map: Record<TechStatus, string> = {
    pending:       "pending",
    "en-route":    "en_route",
    "on-site":     "on_site",
    "in-progress": "in_progress",
    completed:     "completed",
  };
  return map[s];
}

// ─── Open job assignments from localStorage ──────────────────────────────

const ASSIGNMENTS_KEY = "tfpro_open_job_assignments";

function loadAssignedOpenJobIds(empId: string): Set<string> {
  try {
    const data = JSON.parse(localStorage.getItem(ASSIGNMENTS_KEY) ?? "{}") as Record<string, string>;
    return new Set(Object.entries(data).filter(([, v]) => v === empId).map(([k]) => k));
  } catch { return new Set(); }
}

// ─── Helpers ────────────────────────────────────────────────────────────

function getStatusBg(status: TechStatus) {
  const map: Record<TechStatus, string> = {
    pending:       "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
    "en-route":    "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
    "on-site":     "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
    "in-progress": "bg-primary/10 text-primary",
    completed:     "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
  };
  return map[status];
}

function getStatusIcon(status: TechStatus) {
  if (status === "completed")   return <CheckCircle2 className="size-4 text-emerald-600" />;
  if (status === "in-progress") return <Wrench className="size-4 text-primary" />;
  if (status === "en-route")    return <MapPin className="size-4 text-blue-600" />;
  if (status === "on-site")     return <Clock className="size-4 text-amber-600" />;
  return <Clock className="size-4 text-gray-400" />;
}

function getNextLabel(status: TechStatus) {
  if (status === "pending")     return "Start Route";
  if (status === "en-route")    return "Arrived On-Site";
  if (status === "on-site")     return "Begin Work";
  if (status === "in-progress") return "Complete Job";
  return "";
}

function getStatusStripColor(status: TechStatus) {
  const map: Record<TechStatus, string> = {
    completed:     "bg-emerald-500",
    "in-progress": "bg-primary",
    "en-route":    "bg-blue-500",
    "on-site":     "bg-amber-500",
    pending:       "bg-gray-300",
  };
  return map[status];
}

// ─── Synthesize open-job record ──────────────────────────────────

function openJobToRecord(oj: ConvexOpenJob, empId: string): TechJob & { _isOpenJob: true } {
  return {
    _id: `open-${String(oj._id)}`,
    _isOpenJob: true as const,
    employeeId: empId,
    serviceType: oj.certRequired ?? "inspection",
    status: "pending",
    priority: oj.priority,
    scheduledDate: null,
    scheduledTime: null,
    notes: oj.notes,
    customerName: oj.clientName,
    customerAddress: oj.clientAddress ?? "See job details",
  };
}

// ─── Job Card ────────────────────────────────────────────────────────────────

function JobCard({
  job, idx, statuses, navigate, advanceStatus, openJobs,
}: {
  job: TechJob;
  idx: number;
  statuses: Record<string, TechStatus>;
  navigate: (path: string) => void;
  advanceStatus: (job: TechJob) => void;
  openJobs: ConvexOpenJob[];
}) {
  const isOpenJob = job._isOpenJob === true;
  const status    = statuses[job._id] ?? jobStatusToTechStatus(job.status);
  const nextLabel = getNextLabel(status);
  return (
    <Card
      className={`overflow-hidden transition-all ${isOpenJob ? "ring-1 ring-primary/30" : ""} ${status === "completed" ? "opacity-70" : "hover:shadow-md cursor-pointer"}`}
      onClick={() => !isOpenJob && navigate(`/jobs/${job._id}`)}
    >
      <div className={`h-1.5 ${getStatusStripColor(status)}`} />
      <CardContent className="p-4">
        <div className="flex items-start gap-4">
          <div className="flex flex-col items-center gap-1 shrink-0">
            <div className="text-xs font-bold text-muted-foreground">{idx + 1}</div>
            {getStatusIcon(status)}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-semibold text-sm truncate">
                  {job.customerName}
                  {isOpenJob && <Badge className="ml-2 text-[9px] bg-primary/20 text-primary border-0">Newly Assigned</Badge>}
                </div>
                <div className="text-xs text-muted-foreground mt-0.5">{serviceTypeLabel(job.serviceType)}</div>
              </div>
              <Badge className={`text-[9px] shrink-0 ${getStatusBg(status)}`}>{status.replace("-", " ")}</Badge>
            </div>
            {job.scheduledDate && (
              <div className="flex items-center gap-1.5 mt-1.5 text-xs text-muted-foreground">
                <ClipboardList className="size-3 shrink-0" />
                <span>{job.scheduledDate}{job.scheduledTime ? ` · ${job.scheduledTime}` : ""}</span>
              </div>
            )}
            <div className="flex items-center gap-1.5 mt-1 text-xs text-muted-foreground">
              <MapPin className="size-3 shrink-0" />
              <span className="truncate">{job.customerAddress}</span>
            </div>
            {isOpenJob && (() => {
              const oj = openJobs.find((o: ConvexOpenJob) => `open-${String(o._id)}` === job._id);
              const coNames: string[] = oj?.coTechnicianNames ?? [];
              return coNames.length > 0 ? (
                <div className="flex items-center gap-1.5 mt-1 text-xs text-primary">
                  <UserRound className="size-3 shrink-0" />
                  <span>Working with: {coNames.join(", ")}</span>
                </div>
              ) : null;
            })()}
            {job.notes && (
              <div className="mt-2 text-[11px] text-muted-foreground italic bg-muted/40 rounded px-2 py-1">{job.notes}</div>
            )}
          </div>
        </div>
        {status !== "completed" && nextLabel && (
          <div className="flex gap-2 mt-3 pt-3 border-t">
            <Button size="sm" className="flex-1 gap-1.5 h-8" onClick={e => { e.stopPropagation(); advanceStatus(job); }}>
              <Check className="size-3.5" /> {nextLabel}
            </Button>
            <Button size="sm" variant="outline" className="gap-1.5 h-8 px-3" onClick={e => { e.stopPropagation(); navigate("/messages"); }}>
              <MessageSquare className="size-3.5" />
            </Button>
            {!isOpenJob && (
              <Button size="sm" variant="outline" className="gap-1.5 h-8 px-3" onClick={e => { e.stopPropagation(); navigate(`/jobs/${job._id}`); }}>
                <ChevronRight className="size-3.5" />
              </Button>
            )}
          </div>
        )}
        {status === "completed" && (
          <div className="flex items-center gap-1.5 mt-3 pt-3 border-t text-xs text-emerald-600 font-medium">
            <CheckCircle2 className="size-3.5" /> Completed
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Navigable Job Calendar ──────────────────────────────────────────────────

const DOW_LABELS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function NavigableJobCalendar({
  jobs, today, navigate,
}: {
  jobs: TechJob[];
  today: string;
  navigate: (path: string) => void;
}) {
  const now = new Date();
  const [viewYear,  setViewYear]  = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  function prevMonth() {
    if (viewMonth === 0) { setViewYear(y => y - 1); setViewMonth(11); }
    else setViewMonth(m => m - 1);
    setSelectedDate(null);
  }
  function nextMonth() {
    if (viewMonth === 11) { setViewYear(y => y + 1); setViewMonth(0); }
    else setViewMonth(m => m + 1);
    setSelectedDate(null);
  }
  function goToToday() {
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedDate(null);
  }

  const firstDow    = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const isCurrentMonth = viewYear === now.getFullYear() && viewMonth === now.getMonth();

  const jobsByDate = useMemo(() => {
    const m = new Map<string, TechJob[]>();
    for (const j of jobs) {
      if (j.scheduledDate) {
        const arr = m.get(j.scheduledDate) ?? [];
        arr.push(j);
        m.set(j.scheduledDate, arr);
      }
    }
    return m;
  }, [jobs]);

  const cells = useMemo(() => {
    const out: Array<{ dateStr: string; day: number } | null> = [];
    for (let i = 0; i < firstDow; i++) out.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      out.push({
        dateStr: `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
        day: d,
      });
    }
    return out;
  }, [viewYear, viewMonth, firstDow, daysInMonth]);

  const selectedJobs = selectedDate ? (jobsByDate.get(selectedDate) ?? []) : [];
  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });

  return (
    <div className="space-y-2">
      {/* Month navigation header */}
      <div className="flex items-center justify-between mb-1">
        <button
          onClick={prevMonth}
          className="p-1.5 rounded-lg hover:bg-muted transition-colors"
          aria-label="Previous month"
        >
          <ChevronLeft className="size-4 text-muted-foreground" />
        </button>
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold">{monthLabel}</span>
          {!isCurrentMonth && (
            <button
              onClick={goToToday}
              className="text-[10px] text-primary hover:underline font-medium"
            >
              Today
            </button>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={nextMonth}
            className="p-1.5 rounded-lg hover:bg-muted transition-colors"
            aria-label="Next month"
          >
            <ChevronRight className="size-4 text-muted-foreground" />
          </button>
        </div>
      </div>

      {/* Day-of-week labels */}
      <div className="grid grid-cols-7 text-center">
        {DOW_LABELS.map(d => (
          <div key={d} className="text-[10px] font-semibold text-muted-foreground py-1">{d}</div>
        ))}
      </div>

      {/* Day cells */}
      <div className="grid grid-cols-7 gap-0.5">
        {cells.map((cell, i) => {
          if (!cell) return <div key={i} />;
          const { dateStr, day } = cell;
          const isToday    = dateStr === today;
          const hasJobs    = jobsByDate.has(dateStr);
          const isSelected = dateStr === selectedDate;
          const isPast     = dateStr < today;
          const dayJobs    = jobsByDate.get(dateStr) ?? [];
          return (
            <button
              key={dateStr}
              onClick={() => hasJobs ? setSelectedDate(isSelected ? null : dateStr) : undefined}
              className={cn(
                "relative flex flex-col items-center justify-center pb-2.5 pt-1 rounded-lg text-xs font-medium transition-all h-9",
                isSelected  && "bg-primary text-primary-foreground",
                !isSelected && isToday && "ring-2 ring-primary bg-primary/10 text-primary",
                !isSelected && !isToday && hasJobs && !isPast && "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 cursor-pointer hover:bg-emerald-100",
                !isSelected && !isToday && hasJobs && isPast  && "bg-gray-100 dark:bg-gray-800 text-gray-500 cursor-pointer hover:bg-gray-200",
                !isSelected && !isToday && !hasJobs && "text-muted-foreground cursor-default",
                isPast && !hasJobs && "opacity-40",
              )}
            >
              {day}
              {hasJobs && (
                <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 flex gap-0.5">
                  {dayJobs.slice(0, 3).map((_, ji) => (
                    <span
                      key={ji}
                      className={cn(
                        "size-1 rounded-full",
                        isSelected ? "bg-primary-foreground" : isPast ? "bg-gray-400" : "bg-emerald-500",
                      )}
                    />
                  ))}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Selected day jobs */}
      {selectedDate && selectedJobs.length > 0 && (
        <div className="mt-2 border-t pt-2 space-y-1.5">
          <div className="text-xs font-semibold text-muted-foreground flex items-center justify-between">
            <span>
              {new Date(`${selectedDate}T12:00:00`).toLocaleDateString("en-US", {
                weekday: "long", month: "short", day: "numeric",
              })}
            </span>
            <button
              className="text-[10px] text-primary hover:underline flex items-center gap-0.5"
              onClick={() => navigate("/tech-jobs")}
            >
              All Jobs <ChevronRight className="size-3" />
            </button>
          </div>
          {selectedJobs.map(j => (
            <div key={j._id} className="flex items-center gap-2 text-xs p-2 rounded-lg bg-muted/40">
              <MapPin className="size-3 text-primary shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="font-medium truncate">{j.customerName}</div>
                <div className="text-muted-foreground truncate">
                  {serviceTypeLabel(j.serviceType)}{j.scheduledTime ? ` · ${j.scheduledTime}` : ""}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Component ───────────────────────────────────────────────────────────────

export function TechPortalPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const orgId = user?.organizationId as any;

  const employees = (useQuery(api.employees.list, { organizationId: orgId })  ?? []) as ConvexEmployee[];
  const jobs      = (useQuery(api.jobs.list, { organizationId: orgId })        ?? []) as ConvexJob[];
  const openJobs  = (useQuery(api.openJobs.list, { organizationId: orgId })    ?? []) as ConvexOpenJob[];
  const timeoffs  = (useQuery(api.timeoff.list, { organizationId: orgId })     ?? []) as ConvexTimeOff[];
  const customers = (useQuery(api.customers.list, { organizationId: orgId })   ?? []) as any[];
  const today     = new Date().toISOString().slice(0, 10);
  const todayOff  = timeoffs.filter(t => t.status === "approved" && t.startDate <= today && t.endDate >= today);

  // Match by Convex _id first (invite-linked accounts), then by name (demo login).
  const currentTech = useMemo((): ConvexEmployee | null => {
    if (!employees.length) return null;
    // Invite link embeds the Convex _id as user.id — match directly
    const byId = user?.id
      ? employees.find(e => String(e._id) === user.id)
      : null;
    if (byId) return byId;
    // Demo login: match by display name
    const byName = user?.name
      ? employees.find(e => e.name.toLowerCase() === user.name!.toLowerCase())
      : null;
    if (byName) return byName;
    // Fallback: first employee whose role is a tech role
    const techRoles = ["suppression_lead", "extinguisher_tech", "sprinkler_tech", "helper"];
    return employees.find(e => techRoles.includes(e.role)) ?? employees[0];
  }, [employees, user?.id, user?.name]);

  const allReturns = (useQuery(api.jobs.listReturns, { organizationId: orgId }) ?? []) as any[];
  const myReturns  = useMemo(
    () => allReturns.filter((j: any) => String(j.employeeId) === String(currentTech?._id)),
    [allReturns, currentTech],
  );

  // All regular jobs assigned to this tech — past, present, and future.
  const regularJobs = useMemo((): TechJob[] => {
    if (!currentTech) return [];
    return jobs.filter(j => String(j.employeeId) === String(currentTech._id));
  }, [jobs, currentTech]);

  // Open jobs assigned to this tech via the AI scheduler.
  const assignedOpenJobs = useMemo((): TechJob[] => {
    if (!currentTech) return [];
    return openJobs
      .filter(oj => String(oj.assignedEmployeeId) === String(currentTech._id))
      .map(oj => openJobToRecord(oj, String(currentTech._id)));
  }, [openJobs, currentTech]);

  const myJobs = useMemo(
    (): TechJob[] => [...regularJobs, ...assignedOpenJobs],
    [regularJobs, assignedOpenJobs],
  );

  // Split into past / today / upcoming for the timeline view.
  const pastJobs     = useMemo(() => myJobs.filter(j => j.scheduledDate && j.scheduledDate < today), [myJobs, today]);
  const todayJobs    = useMemo(() => myJobs.filter(j => j.scheduledDate === today || (!j.scheduledDate && !j._isOpenJob)), [myJobs, today]);
  const upcomingJobs = useMemo(() => myJobs.filter(j => j.scheduledDate && j.scheduledDate > today), [myJobs, today]);
  const openJobCards = useMemo(() => myJobs.filter(j => j._isOpenJob), [myJobs]);

  // Optimistic status state — initialised empty; job.status from Convex is the source of truth.
  const [statuses, setStatuses] = useState<Record<string, TechStatus>>({});

  const convexClockIn  = useMutation(api.timeEntries.clockIn);
  const convexClockOut = useMutation(api.timeEntries.clockOut);
  const updateJob      = useMutation(api.jobs.update);

  // Real-time clock state from Convex — no localStorage
  const myClockEntries = (useQuery(
    api.timeEntries.listByEmployee,
    currentTech?._id ? { employeeId: currentTech._id } : "skip",
  ) ?? []) as any[];

  const [clockLocation] = useState("39.2156° N, 76.8585° W — Shop, Columbia MD");
  const [clockedIn,  setClockedIn]  = useState(false);
  const [clockTime,  setClockTime]  = useState("—");
  const clockSyncedRef = useRef(false);
  useEffect(() => {
    if (!clockSyncedRef.current && myClockEntries !== undefined) {
      const sorted = [...myClockEntries].sort((a: any, b: any) =>
        (b.timestamp as string).localeCompare(a.timestamp as string)
      );
      const isIn = sorted[0]?.type === "in";
      setClockedIn(isIn);
      if (isIn) {
        setClockTime(
          new Date(sorted[0].timestamp as string).toLocaleTimeString("en-US", {
            hour: "numeric", minute: "2-digit",
          })
        );
      }
      clockSyncedRef.current = true;
    }
  }, [myClockEntries]);
  const clockInTimestamp = useMemo(() => {
    if (!clockedIn) return null;
    const sorted = [...myClockEntries].sort((a: any, b: any) =>
      (b.timestamp as string).localeCompare(a.timestamp as string),
    );
    return (sorted[0]?.timestamp as string | undefined) ?? null;
  }, [clockedIn, myClockEntries]);

  const [completingJob, setCompletingJob] = useState<TechJob | null>(null);
  const [completeOpen, setCompleteOpen] = useState(false);

  // Completion form state
  const [compNotes, setCompNotes] = useState("");
  const [compDeficiencies, setCompDeficiencies] = useState("");

  // ── Push notifications for new job assignments ─────────────────────────────
  const prevJobIds = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!("Notification" in window)) return;
    Notification.requestPermission().catch(() => {});
  }, []);
  useEffect(() => {
    const currentIds = new Set(myJobs.map(j => j._id));
    const newIds = [...currentIds].filter(id => !prevJobIds.current.has(id));
    if (prevJobIds.current.size > 0 && newIds.length > 0) {
      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        new Notification("TechForce Pro — New Assignment", {
          body: `${newIds.length} new job${newIds.length > 1 ? "s have" : " has"} been assigned to you. Check My Jobs for details.`,
          icon: "/favicon.ico",
        });
      }
    }
    prevJobIds.current = currentIds;
  }, [myJobs]);

  const completedCount = myJobs.filter(j => (statuses[j._id] ?? jobStatusToTechStatus(j.status)) === "completed").length;

  const EMPTY_SEARCH: JobSearchCriteria = { c1: { type: "", value: "" }, c2: { type: "", value: "" }, freeText: "" };
  const [searchCriteria, setSearchCriteria] = useState<JobSearchCriteria>(EMPTY_SEARCH);
  const isSearching = !!(searchCriteria.freeText || searchCriteria.c1.type || searchCriteria.c2.type);

  const svcTypeLabels = useMemo(() => {
    const seen = new Set<string>();
    for (const j of myJobs) if (j.serviceType) seen.add(serviceTypeLabel(j.serviceType));
    return [...seen].sort();
  }, [myJobs]);

  const searchResults = useMemo(
    () => isSearching ? applyJobSearch(myJobs as any[], searchCriteria) : [],
    [myJobs, searchCriteria, isSearching],
  );

  function updateStatus(jobId: string, next: TechStatus) {
    setStatuses(prev => ({ ...prev, [jobId]: next }));
  }

  function advanceStatus(job: TechJob) {
    const current = statuses[job._id] ?? jobStatusToTechStatus(job.status);
    const idx = STATUS_ORDER.indexOf(current);
    if (idx >= STATUS_ORDER.length - 1) return;
    const next = STATUS_ORDER[idx + 1];
    if (next === "completed") {
      setCompletingJob(job);
      setCompNotes("");
      setCompDeficiencies("");
      setCompleteOpen(true);
      return;
    }
    updateStatus(job._id, next);
    if (!job._isOpenJob) {
      updateJob({ id: job._id as Id<"jobs">, status: techStatusToConvex(next) }).catch(() => {});
    }
  }

  function confirmComplete() {
    if (!completingJob) return;
    updateStatus(completingJob._id, "completed");
    if (!completingJob._isOpenJob) {
      updateJob({ id: completingJob._id as Id<"jobs">, status: "completed" }).catch(() => {});
    }
    setCompletingJob(null);
    setCompleteOpen(false);
  }

  const techName     = currentTech?.name ?? user?.name ?? "Technician";
  const techInitials = currentTech ? initials(currentTech.name) : "?";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
            <ClipboardList className="size-6 text-primary shrink-0" />
            My Work
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {techName} · {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
          </p>
        </div>
        <div className="flex gap-2 self-start sm:self-auto">
          <Button
            variant={clockedIn ? "destructive" : "default"}
            size="sm"
            className="gap-1.5"
            onClick={() => {
              const newState = !clockedIn;
              setClockedIn(newState);
              const ts = new Date().toISOString();
              if (newState) {
                setClockTime(new Date(ts).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }));
              }
              if (currentTech?._id) {
                if (newState) {
                  convexClockIn({ employeeId: currentTech._id, empName: techName, location: clockLocation, timestamp: ts }).catch(() => {});
                } else {
                  convexClockOut({ employeeId: currentTech._id, empName: techName, location: clockLocation, timestamp: ts }).catch(() => {});
                }
              }
            }}
          >
            {clockedIn ? <LogOut className="size-3.5" /> : <LogIn className="size-3.5" />}
            {clockedIn ? "Clock Out" : "Clock In"}
          </Button>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => navigate("/time-off")}>
            <FileText className="size-3.5" /> Request
          </Button>
        </div>
      </div>

      {/* License expiry alerts */}
      <LicenseAlertBanner />

      {/* Status Bar */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-semibold text-muted-foreground uppercase mb-1">Clock Status</div>
            <div className="flex items-center gap-2">
              <div className={`size-3 rounded-full ${clockedIn ? "bg-emerald-500 animate-pulse" : "bg-gray-400"}`} />
              <span className="text-sm font-bold">{clockedIn ? `In since ${clockTime}` : "Clocked Out"}</span>
            </div>
            {clockedIn && (
              <div className="text-[10px] text-muted-foreground mt-1 flex items-center gap-1">
                <MapPin className="size-2.5" /> {clockLocation}
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-semibold text-muted-foreground uppercase mb-1">Job Progress</div>
            <div className="text-lg font-extrabold">{completedCount}/{myJobs.length}</div>
            <Progress value={myJobs.length ? (completedCount / myJobs.length) * 100 : 0} className="h-2 mt-1" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-semibold text-muted-foreground uppercase mb-1">In Progress</div>
            <div className="text-lg font-extrabold text-blue-600">
              {myJobs.filter(j => {
                const s = statuses[j._id] ?? jobStatusToTechStatus(j.status);
                return s === "in-progress" || s === "en-route" || s === "on-site";
              }).length}
            </div>
            <div className="text-[10px] text-muted-foreground">active right now</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-semibold text-muted-foreground uppercase mb-1">Shop Days</div>
            <div className="text-lg font-extrabold text-amber-600">
              {currentTech ? `${currentTech.shopDaysUsedYtd}/${currentTech.allowedShopDays}` : "—"}
            </div>
            <div className="text-[10px] text-muted-foreground">used this year</div>
          </CardContent>
        </Card>
      </div>

      {/* ── Returns Alert Banner ── */}
      {myReturns.length > 0 && (
        <div className="rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-800 p-4 flex items-center justify-between gap-3">
          <div>
            <div className="font-semibold text-sm text-red-800 dark:text-red-300 flex items-center gap-1.5">
              <RotateCcw className="size-4 text-red-600 shrink-0" />
              {myReturns.length} return visit{myReturns.length !== 1 ? "s" : ""} pending
            </div>
            <div className="text-xs text-red-700 dark:text-red-400 mt-0.5">
              You have jobs awaiting a return visit — confirm completion when done
            </div>
          </div>
          <button
            className="shrink-0 text-xs bg-red-600 text-white rounded-lg px-3 py-1.5 font-medium hover:bg-red-700 transition-colors flex items-center gap-1"
            onClick={() => navigate("/tech-returns")}
          >
            View Returns <ChevronRight className="size-3" />
          </button>
        </div>
      )}

      {/* ── Profit Pulse ── */}
      <ProfitPulseWidget
        employeeId={currentTech?._id ?? null}
        clockedIn={clockedIn}
        clockInTimestamp={clockInTimestamp}
      />

      {/* Who's Off Today */}
      {todayOff.filter(r => r.employeeName !== (currentTech?.name ?? "")).length > 0 && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20 px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-2">
          <span className="flex items-center gap-2 shrink-0 text-sm font-medium text-amber-700 dark:text-amber-400">
            <CalendarOff className="size-4 text-amber-600" /> Colleagues Off Today:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {todayOff.filter(r => r.employeeName !== (currentTech?.name ?? "")).map(r => (
              <span key={r._id ?? r.id} className="text-xs bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300 rounded-full px-2.5 py-0.5 font-medium capitalize">
                {r.employeeName} · {r.type.replace(/-/g, " ")}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* ── Job Calendar ── */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <CalendarDays className="size-4 text-primary" />
            My Job Calendar
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <NavigableJobCalendar jobs={myJobs} today={today} navigate={navigate} />
        </CardContent>
      </Card>

      {/* ── Job Search ── */}
      <Card>
        <CardContent className="pt-4">
          <JobSearchBar
            customers={customers}
            serviceTypes={svcTypeLabels}
            value={searchCriteria}
            onChange={setSearchCriteria}
            placeholder="Search your jobs by customer, service type, location…"
          />
        </CardContent>
      </Card>

      {/* Search results (only when searching) */}
      {isSearching && (
        <div className="space-y-2">
          <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider px-1">
            {searchResults.length} matching job{searchResults.length !== 1 ? "s" : ""}
          </p>
          {searchResults.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-sm text-muted-foreground">
                No jobs match your search.
              </CardContent>
            </Card>
          ) : (
            searchResults.map(j => {
              const st = statuses[j._id] ?? jobStatusToTechStatus(j.status);
              return (
                <div
                  key={j._id}
                  className="flex items-center gap-3 p-3 rounded-xl border hover:shadow-sm transition-all cursor-pointer bg-card"
                  onClick={() => navigate("/tech-jobs")}
                >
                  <div className={`h-10 w-1 rounded-full shrink-0 ${getStatusStripColor(st)}`} />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-sm truncate">{j.customerName}</div>
                    <div className="text-xs text-muted-foreground">
                      {serviceTypeLabel(j.serviceType)}
                      {j.scheduledDate ? ` · ${j.scheduledDate}` : ""}
                      {j.scheduledTime ? ` ${j.scheduledTime}` : ""}
                    </div>
                  </div>
                  <Badge className={`text-[9px] shrink-0 ${getStatusBg(st)}`}>{st.replace("-", " ")}</Badge>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ── Today's Jobs ── */}
      {todayJobs.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
              <span className="size-2 rounded-full bg-primary inline-block" />
              Today — {todayJobs.length} job{todayJobs.length !== 1 ? "s" : ""}
            </h2>
            <button className="text-xs text-primary hover:underline flex items-center gap-0.5 font-medium" onClick={() => navigate("/tech-jobs")}>
              View all <ChevronRight className="size-3" />
            </button>
          </div>
          {todayJobs.slice(0, 3).map(j => {
            const st = statuses[j._id] ?? jobStatusToTechStatus(j.status);
            return (
              <div
                key={j._id}
                className="flex items-center gap-3 p-3 rounded-xl border hover:shadow-sm transition-all cursor-pointer bg-card"
                onClick={() => navigate("/tech-jobs")}
              >
                <div className={`h-10 w-1 rounded-full shrink-0 ${getStatusStripColor(st)}`} />
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-sm truncate">{j.customerName}</div>
                  <div className="text-xs text-muted-foreground">
                    {serviceTypeLabel(j.serviceType)}{j.scheduledTime ? ` · ${j.scheduledTime}` : ""}
                  </div>
                </div>
                <Badge className={`text-[9px] shrink-0 ${getStatusBg(st)}`}>{st.replace("-", " ")}</Badge>
              </div>
            );
          })}
          {todayJobs.length > 3 && (
            <button className="w-full text-center text-xs text-primary hover:underline py-1" onClick={() => navigate("/tech-jobs")}>
              +{todayJobs.length - 3} more job{todayJobs.length - 3 !== 1 ? "s" : ""} today
            </button>
          )}
        </div>
      )}

      {/* ── Open / Newly Assigned ── */}
      {openJobCards.length > 0 && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20 p-4 flex items-center justify-between gap-3">
          <div>
            <div className="font-semibold text-sm text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-amber-500 inline-block" />
              {openJobCards.length} newly assigned job{openJobCards.length !== 1 ? "s" : ""}
            </div>
            <div className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">Tap My Jobs to view and action them</div>
          </div>
          <button
            className="shrink-0 text-xs bg-amber-600 text-white rounded-lg px-3 py-1.5 font-medium hover:bg-amber-700 transition-colors flex items-center gap-1"
            onClick={() => navigate("/tech-jobs")}
          >
            My Jobs <ChevronRight className="size-3" />
          </button>
        </div>
      )}

      {/* ── No jobs ── */}
      {myJobs.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <ClipboardList className="size-10 text-muted-foreground mx-auto mb-3" />
            <div className="text-muted-foreground text-sm">
              {employees.length === 0 ? "Loading…" : "No jobs assigned to you yet."}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Quick Links */}
      <div className="grid grid-cols-2 gap-3">
        <Card
          className="cursor-pointer hover:shadow-md transition-shadow col-span-2"
          onClick={() => navigate("/tech-jobs")}
        >
          <CardContent className="p-4 flex items-center gap-3">
            <CalendarDays className="size-5 text-primary" />
            <div className="flex-1">
              <div className="text-sm font-semibold">My Jobs</div>
              <div className="text-xs text-muted-foreground">View all assigned work — past, today & upcoming</div>
            </div>
            <ChevronRight className="size-4 text-muted-foreground" />
          </CardContent>
        </Card>
        <Card
          className={`cursor-pointer hover:shadow-md transition-shadow col-span-2 ${myReturns.length > 0 ? "border-red-200" : ""}`}
          onClick={() => navigate("/tech-returns")}
        >
          <CardContent className="p-4 flex items-center gap-3">
            <RotateCcw className={`size-5 shrink-0 ${myReturns.length > 0 ? "text-red-600" : "text-muted-foreground"}`} />
            <div className="flex-1">
              <div className="text-sm font-semibold flex items-center gap-2">
                My Returns
                {myReturns.length > 0 && (
                  <span className="text-[10px] bg-red-600 text-white rounded-full px-1.5 py-0.5 font-bold leading-none">
                    {myReturns.length}
                  </span>
                )}
              </div>
              <div className="text-xs text-muted-foreground">
                {myReturns.length > 0
                  ? `${myReturns.length} job${myReturns.length !== 1 ? "s" : ""} waiting for your return visit`
                  : "Jobs requiring a return visit"}
              </div>
            </div>
            <ChevronRight className="size-4 text-muted-foreground" />
          </CardContent>
        </Card>
        <Card
          className="cursor-pointer hover:shadow-md transition-shadow"
          onClick={() => navigate("/clock-history")}
        >
          <CardContent className="p-4 flex items-center gap-3">
            <Clock className="size-5 text-primary" />
            <div>
              <div className="text-sm font-semibold">Clock History</div>
              <div className="text-xs text-muted-foreground">View your time records</div>
            </div>
          </CardContent>
        </Card>
        <Card
          className="cursor-pointer hover:shadow-md transition-shadow"
          onClick={() => navigate("/messages")}
        >
          <CardContent className="p-4 flex items-center gap-3">
            <MessageSquare className="size-5 text-primary" />
            <div>
              <div className="text-sm font-semibold">Messages</div>
              <div className="text-xs text-muted-foreground">Contact your supervisor</div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Complete Job Dialog */}
      <Dialog open={completeOpen} onOpenChange={o => !o && setCompleteOpen(false)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle2 className="size-5 text-emerald-600" />
              Complete Job — {completingJob?.customerName}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-xs font-semibold">Completion Notes</Label>
              <Textarea
                className="mt-1 text-sm resize-none"
                rows={3}
                placeholder="Describe what was done, any issues encountered…"
                value={compNotes}
                onChange={e => setCompNotes(e.target.value)}
              />
            </div>
            <div>
              <Label className="text-xs font-semibold">Deficiencies Found (optional)</Label>
              <Textarea
                className="mt-1 text-sm resize-none"
                rows={2}
                placeholder="List any code violations or items needing follow-up…"
                value={compDeficiencies}
                onChange={e => setCompDeficiencies(e.target.value)}
              />
            </div>
            <div className="bg-muted/40 rounded-lg p-3 text-xs text-muted-foreground space-y-1">
              <div className="flex items-center gap-2">
                <Upload className="size-3.5" /> <span>Photo upload: available in full desktop portal</span>
              </div>
              <div className="flex items-center gap-2">
                <Camera className="size-3.5" /> <span>Certificate will be auto-generated</span>
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setCompleteOpen(false)}>Cancel</Button>
              <Button className="flex-1 gap-1.5 bg-emerald-600 hover:bg-emerald-700" onClick={confirmComplete}>
                <CheckCircle2 className="size-4" /> Mark Complete
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
