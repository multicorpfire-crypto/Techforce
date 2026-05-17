import { useState, useMemo, useRef, useEffect } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import {
  Briefcase, Camera, Check, CheckCircle2, ChevronDown,
  ChevronRight, ChevronUp, ClipboardList, Clock, MapPin,
  MessageSquare, Search, Upload, UserRound, Wrench,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { serviceTypeLabel } from "@/lib/utils";
import type { ConvexEmployee, ConvexJob, ConvexOpenJob, TechJob } from "@/lib/convex-types";

// ─── Types & constants ────────────────────────────────────────────────────────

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
  return "pending";
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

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
                  {isOpenJob && (
                    <Badge className="ml-2 text-[9px] bg-primary/20 text-primary border-0">
                      Newly Assigned
                    </Badge>
                  )}
                </div>
                <div className="text-xs text-muted-foreground mt-0.5">{serviceTypeLabel(job.serviceType)}</div>
              </div>
              <Badge className={`text-[9px] shrink-0 ${getStatusBg(status)}`}>
                {status.replace("-", " ")}
              </Badge>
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
              <div className="mt-2 text-[11px] text-muted-foreground italic bg-muted/40 rounded px-2 py-1">
                {job.notes}
              </div>
            )}
          </div>
        </div>

        {status !== "completed" && nextLabel && (
          <div className="flex gap-2 mt-3 pt-3 border-t">
            <Button
              size="sm" className="flex-1 gap-1.5 h-8"
              onClick={e => { e.stopPropagation(); advanceStatus(job); }}
            >
              <Check className="size-3.5" /> {nextLabel}
            </Button>
            <Button
              size="sm" variant="outline" className="gap-1.5 h-8 px-3"
              onClick={e => { e.stopPropagation(); navigate("/messages"); }}
            >
              <MessageSquare className="size-3.5" />
            </Button>
            {!isOpenJob && (
              <Button
                size="sm" variant="outline" className="gap-1.5 h-8 px-3"
                onClick={e => { e.stopPropagation(); navigate(`/jobs/${job._id}`); }}
              >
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

// ─── Component ───────────────────────────────────────────────────────────────

export function TechJobsPage() {
  const navigate  = useNavigate();
  const { user }  = useAuth();
  const [search, setSearch]     = useState("");
  const [showPast, setShowPast] = useState(false);

  const employees = (useQuery(api.employees.list)  ?? []) as ConvexEmployee[];
  const rawJobs   = (useQuery(api.jobs.list, {})   ?? []) as ConvexJob[];
  const openJobs  = (useQuery(api.openJobs.list)   ?? []) as ConvexOpenJob[];
  const today     = new Date().toISOString().slice(0, 10);

  const currentTech = useMemo((): ConvexEmployee | null => {
    if (!employees.length) return null;
    const byId = user?.id
      ? employees.find(e => String(e._id) === user.id)
      : null;
    if (byId) return byId;
    const byName = user?.name
      ? employees.find(e => e.name.toLowerCase() === user.name!.toLowerCase())
      : null;
    if (byName) return byName;
    const techRoles = ["suppression_lead", "extinguisher_tech", "sprinkler_tech", "helper"];
    return employees.find(e => techRoles.includes(e.role)) ?? employees[0];
  }, [employees, user?.id, user?.name]);

  const regularJobs = useMemo((): TechJob[] => {
    if (!currentTech) return [];
    return rawJobs.filter(j => String(j.employeeId) === String(currentTech._id));
  }, [rawJobs, currentTech]);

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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return myJobs;
    return myJobs.filter(j =>
      (j.customerName    ?? "").toLowerCase().includes(q) ||
      (j.customerAddress ?? "").toLowerCase().includes(q) ||
      (j.serviceType     ?? "").toLowerCase().replace(/_/g, " ").includes(q),
    );
  }, [myJobs, search]);

  const todayJobs    = useMemo(() => filtered.filter(j => j.scheduledDate === today || (!j.scheduledDate && !j._isOpenJob)), [filtered, today]);
  const upcomingJobs = useMemo(() => filtered.filter(j => j.scheduledDate && j.scheduledDate > today), [filtered, today]);
  const openJobCards = useMemo(() => filtered.filter(j => j._isOpenJob), [filtered]);
  const pastJobs     = useMemo(() => filtered.filter(j => j.scheduledDate && j.scheduledDate < today), [filtered, today]);

  const [statuses, setStatuses]         = useState<Record<string, TechStatus>>(loadStatuses);
  const [completingJob, setCompletingJob] = useState<TechJob | null>(null);
  const [completeOpen, setCompleteOpen]   = useState(false);
  const [compNotes, setCompNotes]         = useState("");
  const [compDeficiencies, setCompDeficiencies] = useState("");

  function updateStatus(jobId: string, next: TechStatus) {
    const updated = { ...statuses, [jobId]: next };
    setStatuses(updated);
    saveStatuses(updated);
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
  }

  function confirmComplete() {
    if (!completingJob) return;
    updateStatus(completingJob._id, "completed");
    setCompletingJob(null);
    setCompleteOpen(false);
  }

  const completedCount = myJobs.filter(j =>
    (statuses[j._id] ?? jobStatusToTechStatus(j.status)) === "completed",
  ).length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Briefcase className="size-6 text-primary" /> My Jobs
          </h1>
          <p className="text-sm text-muted-foreground">
            {myJobs.length} total · {completedCount} completed · {todayJobs.length} today
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search customer, address, or service type…"
          className="w-full pl-9 pr-4 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary bg-background"
        />
      </div>

      {/* Empty state */}
      {myJobs.length === 0 && (
        <Card>
          <CardContent className="py-14 text-center">
            <Briefcase className="size-10 text-muted-foreground mx-auto mb-3" />
            <div className="text-muted-foreground text-sm">
              {employees.length === 0 ? "Loading…" : "No jobs assigned to you yet."}
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Today ── */}
      {todayJobs.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
            <span className="size-2 rounded-full bg-primary inline-block" />
            Today — {todayJobs.length} job{todayJobs.length !== 1 ? "s" : ""}
          </h2>
          {todayJobs.map((job, idx) => (
            <JobCard
              key={job._id} job={job} idx={idx} statuses={statuses}
              navigate={navigate} advanceStatus={advanceStatus} openJobs={openJobs}
            />
          ))}
        </div>
      )}

      {/* ── Upcoming ── */}
      {upcomingJobs.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
            <span className="size-2 rounded-full bg-blue-500 inline-block" />
            Upcoming — {upcomingJobs.length} job{upcomingJobs.length !== 1 ? "s" : ""}
          </h2>
          {upcomingJobs.map((job, idx) => (
            <JobCard
              key={job._id} job={job} idx={idx} statuses={statuses}
              navigate={navigate} advanceStatus={advanceStatus} openJobs={openJobs}
            />
          ))}
        </div>
      )}

      {/* ── Newly Assigned (open jobs) ── */}
      {openJobCards.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
            <span className="size-2 rounded-full bg-amber-500 inline-block" />
            Newly Assigned — {openJobCards.length}
          </h2>
          {openJobCards.map((job, idx) => (
            <JobCard
              key={job._id} job={job} idx={idx} statuses={statuses}
              navigate={navigate} advanceStatus={advanceStatus} openJobs={openJobs}
            />
          ))}
        </div>
      )}

      {/* ── Past Jobs (collapsible) ── */}
      {pastJobs.length > 0 && (
        <div className="space-y-3">
          <button
            className="text-sm font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-2 w-full text-left hover:text-foreground transition-colors"
            onClick={() => setShowPast(p => !p)}
          >
            <span className="size-2 rounded-full bg-gray-400 inline-block" />
            Past Jobs — {pastJobs.length}
            {showPast
              ? <ChevronUp className="size-3.5 ml-auto" />
              : <ChevronDown className="size-3.5 ml-auto" />}
          </button>
          {showPast && pastJobs.map((job, idx) => (
            <JobCard
              key={job._id} job={job} idx={idx} statuses={statuses}
              navigate={navigate} advanceStatus={advanceStatus} openJobs={openJobs}
            />
          ))}
        </div>
      )}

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
              <Button variant="outline" className="flex-1" onClick={() => setCompleteOpen(false)}>
                Cancel
              </Button>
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
