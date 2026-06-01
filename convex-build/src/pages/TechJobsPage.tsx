import { useState, useMemo, useRef, useEffect } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import {
  AlertTriangle, Briefcase, CalendarClock, Camera, Check,
  CheckCircle2, ChevronRight,
  ClipboardList, Clock, Lock, MapPin, MessageSquare,
  RotateCcw, Search, Unlock, Upload, UserRound, Wrench, X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { serviceTypeLabel } from "@/lib/utils";
import type { ConvexEmployee, ConvexJob, ConvexOpenJob, TechJob } from "@/lib/convex-types";
import { toast } from "sonner";

type TechStatus = "pending" | "en-route" | "on-site" | "in-progress" | "completed";
const STATUS_ORDER: TechStatus[] = ["pending", "en-route", "on-site", "in-progress", "completed"];
const STATUS_KEY = "tfpro_job_statuses";
const ISSUE_STATUSES = ["return", "will_return", "reschedule"];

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

function getStatusBg(status: TechStatus) {
  const map: Record<TechStatus, string> = {
    pending:       "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
    "en-route":    "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
    "on-site":     "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
    "in-progress": "bg-primary/10 text-primary dark:bg-primary/20",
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

// ─── Active Job Card ──────────────────────────────────────────────────────────

function JobCard({
  job, idx, statuses, navigate, advanceStatus, openJobs,
  onFlagReturn, onFlagReschedule,
}: {
  job: TechJob;
  idx: number;
  statuses: Record<string, TechStatus>;
  navigate: (path: string) => void;
  advanceStatus: (job: TechJob) => void;
  openJobs: ConvexOpenJob[];
  onFlagReturn: (job: TechJob) => void;
  onFlagReschedule: (job: TechJob) => void;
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
          <div className="flex gap-2 mt-3 pt-3 border-t dark:border-gray-800 flex-wrap">
            <Button
              size="sm" className="flex-1 gap-1.5 h-8 min-w-24"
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
            {!isOpenJob && (
              <>
                <Button
                  size="sm" variant="outline"
                  className="h-8 px-2.5 text-amber-600 border-amber-300 hover:bg-amber-50 gap-1 text-xs"
                  title="Flag as Return Visit"
                  onClick={e => { e.stopPropagation(); onFlagReturn(job); }}
                >
                  <RotateCcw className="size-3" /> Return
                </Button>
                <Button
                  size="sm" variant="outline"
                  className="h-8 px-2.5 text-purple-600 border-purple-300 hover:bg-purple-50 gap-1 text-xs"
                  title="Flag as Reschedule"
                  onClick={e => { e.stopPropagation(); onFlagReschedule(job); }}
                >
                  <CalendarClock className="size-3" /> Reschedule
                </Button>
              </>
            )}
          </div>
        )}

        {status === "completed" && (
          <div className="flex items-center gap-1.5 mt-3 pt-3 border-t dark:border-gray-800 text-xs text-emerald-600 font-medium">
            <CheckCircle2 className="size-3.5" /> Completed
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Return Job Card ──────────────────────────────────────────────────────────

function ReturnJobCard({
  job, canComplete, completing, onComplete, navigate,
}: {
  job: ConvexJob; canComplete: boolean; completing: boolean;
  onComplete: () => void; navigate: (path: string) => void;
}) {
  const isReturn = job.status === "return";
  return (
    <div className={`bg-white dark:bg-gray-900 border dark:border-gray-700 rounded-xl overflow-hidden border-l-4 ${isReturn ? "border-l-red-500" : "border-l-orange-400"}`}>
      <div className="flex flex-col sm:flex-row">
        <div
          className="flex-1 p-4 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
          onClick={() => navigate(`/jobs/${job._id}`)}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap mb-1.5">
                <span className={`text-xs px-2 py-0.5 rounded-full font-semibold
                  ${isReturn ? "bg-red-100 text-red-700" : "bg-orange-100 text-orange-700"}`}>
                  {isReturn ? "Return Visit" : "Will Return"}
                </span>
                {(job as any).requiresFollowUp && (
                  <span className="text-xs px-2 py-0.5 rounded-full font-semibold bg-amber-100 text-amber-700 flex items-center gap-1">
                    <AlertTriangle className="size-3" /> Follow-up required
                  </span>
                )}
              </div>
              <h3 className="font-semibold text-base">{job.customerName}</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 capitalize mt-0.5">{(job as any).serviceType?.replace(/_/g, " ")}</p>
              <div className="flex flex-wrap gap-3 mt-2 text-xs text-gray-400">
                {(job as any).customerAddress && (
                  <span className="flex items-center gap-1"><MapPin className="size-3" />{(job as any).customerAddress}</span>
                )}
                {(job as any).scheduledDate && (
                  <span className="flex items-center gap-1"><ClipboardList className="size-3" />{(job as any).scheduledDate}</span>
                )}
                {(job as any).employeeName && (
                  <span className="flex items-center gap-1"><UserRound className="size-3" />{(job as any).employeeName}</span>
                )}
              </div>
              {(job as any).returnReason && (
                <div className="mt-2 text-xs text-gray-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/30 rounded-lg px-2.5 py-1.5">
                  <span className="font-semibold text-red-700 dark:text-red-300">Reason: </span>{(job as any).returnReason}
                </div>
              )}
            </div>
            <ChevronRight className="size-4 text-gray-300 shrink-0 mt-1" />
          </div>
        </div>
        {canComplete && (
          <div className="border-t sm:border-t-0 sm:border-l dark:border-gray-800 p-3 flex sm:flex-col gap-2 items-center justify-center bg-gray-50 dark:bg-gray-800/50 sm:min-w-36">
            <button
              onClick={onComplete}
              disabled={completing}
              className="flex items-center gap-1.5 text-xs font-semibold bg-emerald-600 text-white px-3 py-2 rounded-lg hover:bg-emerald-700 disabled:opacity-50 w-full justify-center"
            >
              <CheckCircle2 className="size-3.5" />
              {completing ? "Saving…" : "Mark Completed"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Reschedule Job Card ──────────────────────────────────────────────────────

function RescheduleJobCard({
  job, isManager, canEdit, saving, onConfirmFollowup, onMoveToSchedule, navigate,
}: {
  job: ConvexJob; isManager: boolean; canEdit: boolean; saving: boolean;
  onConfirmFollowup: () => void; onMoveToSchedule: () => void;
  navigate: (path: string) => void;
}) {
  const blocked = (job as any).requiresFollowUp && !(job as any).followUpConfirmed;
  return (
    <div className={`bg-white dark:bg-gray-900 border dark:border-gray-700 rounded-xl overflow-hidden ${blocked ? "border-red-200 dark:border-red-900/30" : "border-purple-100 dark:border-purple-900/30"}`}>
      <div className="flex flex-col sm:flex-row">
        <div
          className="flex-1 p-4 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
          onClick={() => navigate(`/jobs/${job._id}`)}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap mb-1.5">
                <span className="text-xs px-2 py-0.5 rounded-full font-semibold bg-purple-100 text-purple-700">
                  Reschedule
                </span>
                {(job as any).requiresFollowUp && (
                  <span className={`text-xs px-2 py-0.5 rounded-full font-semibold flex items-center gap-1
                    ${(job as any).followUpConfirmed ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"}`}>
                    {blocked
                      ? <><Lock className="size-3" /> Manager follow-up required</>
                      : <><CheckCircle2 className="size-3" /> Follow-up confirmed</>
                    }
                  </span>
                )}
              </div>
              <h3 className="font-semibold text-base">{job.customerName}</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 capitalize mt-0.5">{(job as any).serviceType?.replace(/_/g, " ")}</p>
              <div className="flex flex-wrap gap-3 mt-2 text-xs text-gray-400">
                {(job as any).customerAddress && (
                  <span className="flex items-center gap-1"><MapPin className="size-3" />{(job as any).customerAddress}</span>
                )}
                {(job as any).scheduledDate && (
                  <span className="flex items-center gap-1"><ClipboardList className="size-3" />{(job as any).scheduledDate}</span>
                )}
                {(job as any).employeeName && (
                  <span className="flex items-center gap-1"><UserRound className="size-3" />{(job as any).employeeName}</span>
                )}
              </div>
              {(job as any).rescheduleReason && (
                <div className="mt-2 text-xs text-gray-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-900/20 border border-purple-100 dark:border-purple-900/30 rounded-lg px-2.5 py-1.5">
                  <span className="font-semibold text-purple-700 dark:text-purple-300">Reason: </span>{(job as any).rescheduleReason}
                </div>
              )}
            </div>
            <ChevronRight className="size-4 text-gray-300 shrink-0 mt-1" />
          </div>
        </div>
        {canEdit && (
          <div className="border-t sm:border-t-0 sm:border-l dark:border-gray-800 p-3 flex sm:flex-col gap-2 items-center justify-center bg-gray-50 dark:bg-gray-800/50 sm:min-w-40">
            {blocked && isManager && (
              <button
                onClick={onConfirmFollowup}
                disabled={saving}
                className="flex items-center gap-1.5 text-xs font-semibold bg-red-600 text-white px-3 py-2 rounded-lg hover:bg-red-700 disabled:opacity-50 w-full justify-center"
              >
                <CheckCircle2 className="size-3.5" />
                {saving ? "Saving…" : "Confirm Follow-up"}
              </button>
            )}
            {blocked && !isManager && (
              <div className="flex items-center gap-1.5 text-xs text-red-600 font-medium px-2 text-center">
                <Lock className="size-3.5 shrink-0" /> Awaiting manager sign-off
              </div>
            )}
            {!blocked && (
              <button
                onClick={onMoveToSchedule}
                disabled={saving}
                className="flex items-center gap-1.5 text-xs font-semibold bg-purple-600 text-white px-3 py-2 rounded-lg hover:bg-purple-700 disabled:opacity-50 w-full justify-center"
              >
                <Unlock className="size-3.5" />
                {saving ? "Saving…" : "Move to Schedule"}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Tab Search Bar ───────────────────────────────────────────────────────────

function TabSearchBar({ value, onChange, placeholder }: {
  value: string; onChange: (v: string) => void; placeholder?: string;
}) {
  return (
    <div className="relative">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
      <input
        type="text"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder ?? "Search customer, address, or service type…"}
        className="w-full pl-9 pr-9 py-2 border dark:border-gray-700 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary bg-background"
      />
      {value && (
        <button
          onClick={() => onChange("")}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}

function filterJobs(jobs: TechJob[], query: string): TechJob[] {
  const q = query.trim().toLowerCase();
  if (!q) return jobs;
  return jobs.filter(j =>
    (j.customerName    ?? "").toLowerCase().includes(q) ||
    (j.customerAddress ?? "").toLowerCase().includes(q) ||
    (j.serviceType     ?? "").toLowerCase().replace(/_/g, " ").includes(q),
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

type Tab = "past" | "present" | "future";

export function TechJobsPage() {
  const navigate  = useNavigate();
  const { user }  = useAuth();

  const [activeTab,     setActiveTab]     = useState<Tab>("present");
  const [searchPresent, setSearchPresent] = useState("");
  const [searchFuture,  setSearchFuture]  = useState("");
  const [searchPast,    setSearchPast]    = useState("");

  const isManager      = user?.role === "manager";
  const isSupervisor   = user?.role === "supervisor";
  const isManagerOrSup = isManager || isSupervisor;
  const canEdit        = isManagerOrSup;

  const orgId = user?.organizationId as any;
  const employees = (useQuery(api.employees.list, { organizationId: orgId })  ?? []) as ConvexEmployee[];
  const rawJobs   = (useQuery(api.jobs.list, { organizationId: orgId })        ?? []) as ConvexJob[];
  const openJobs  = (useQuery(api.openJobs.list, { organizationId: orgId })    ?? []) as ConvexOpenJob[];
  const today     = new Date().toISOString().slice(0, 10);

  const updateJob          = useMutation(api.jobs.update);
  const confirmFollowupMut = useMutation(api.jobs.confirmFollowup);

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
    if (isManagerOrSup) return rawJobs as unknown as TechJob[];
    if (!currentTech) return [];
    return rawJobs.filter(j => String(j.employeeId) === String(currentTech._id)) as unknown as TechJob[];
  }, [rawJobs, currentTech, isManagerOrSup]);

  const assignedOpenJobs = useMemo((): TechJob[] => {
    if (!currentTech) return [];
    return openJobs
      .filter(oj => String(oj.assignedEmployeeId) === String(currentTech._id))
      .map(oj => openJobToRecord(oj, String(currentTech._id)));
  }, [openJobs, currentTech]);

  const myActiveJobs = useMemo(
    (): TechJob[] => [
      ...regularJobs.filter(j => !ISSUE_STATUSES.includes(j.status)),
      ...assignedOpenJobs,
    ],
    [regularJobs, assignedOpenJobs],
  );

  const returnJobs = useMemo((): ConvexJob[] => {
    const all = rawJobs.filter(j => j.status === "return" || j.status === "will_return");
    if (isManagerOrSup) return all;
    if (!currentTech) return [];
    return all.filter(j => String(j.employeeId) === String(currentTech._id));
  }, [rawJobs, currentTech, isManagerOrSup]);

  const rescheduleJobs = useMemo((): ConvexJob[] => {
    const all = rawJobs.filter(j => j.status === "reschedule");
    if (isManagerOrSup) return all;
    if (!currentTech) return [];
    return all.filter(j => String(j.employeeId) === String(currentTech._id));
  }, [rawJobs, currentTech, isManagerOrSup]);

  // ── Base buckets (unfiltered, for tab counts) ──
  const presentBase = useMemo(() => [
    ...myActiveJobs.filter(j => !j._isOpenJob && (j.scheduledDate === today || !j.scheduledDate)),
    ...myActiveJobs.filter(j => j._isOpenJob),
  ], [myActiveJobs, today]);

  const futureBase = useMemo(() =>
    myActiveJobs.filter(j => j.scheduledDate && j.scheduledDate > today),
    [myActiveJobs, today],
  );

  const pastBase = useMemo(() =>
    myActiveJobs.filter(j => j.scheduledDate && j.scheduledDate < today),
    [myActiveJobs, today],
  );

  // ── Per-tab filtered (search applied) ──
  const presentJobs  = useMemo(() => filterJobs(presentBase, searchPresent), [presentBase, searchPresent]);
  const futureJobs   = useMemo(() => filterJobs(futureBase,  searchFuture),  [futureBase,  searchFuture]);
  const pastJobsFilt = useMemo(() => filterJobs(pastBase,    searchPast),    [pastBase,    searchPast]);

  const [statuses, setStatuses]           = useState<Record<string, TechStatus>>(loadStatuses);
  const [completingJob, setCompletingJob] = useState<TechJob | null>(null);
  const [completeOpen, setCompleteOpen]   = useState(false);
  const [compNotes, setCompNotes]         = useState("");
  const [compDeficiencies, setCompDeficiencies] = useState("");
  const [completing, setCompleting]       = useState(false);

  const [returnDialogJob, setReturnDialogJob]   = useState<TechJob | null>(null);
  const [returnType, setReturnType]             = useState<"return" | "will_return">("return");
  const [returnReason, setReturnReason]         = useState("");
  const [flaggingReturn, setFlaggingReturn]     = useState(false);

  const [rescheduleDialogJob, setRescheduleDialogJob] = useState<TechJob | null>(null);
  const [rescheduleReason, setRescheduleReason]       = useState("");
  const [rescheduleFollowUp, setRescheduleFollowUp]   = useState(false);
  const [flaggingReschedule, setFlaggingReschedule]   = useState(false);

  const [savingFollowup,    setSavingFollowup]    = useState<string | null>(null);
  const [completingReturn,  setCompletingReturn]  = useState<string | null>(null);
  const [savingSchedule,    setSavingSchedule]    = useState<string | null>(null);

  function updateStatus(jobId: string, next: TechStatus) {
    const updated = { ...statuses, [jobId]: next };
    setStatuses(updated); saveStatuses(updated);
  }
  function clearStatus(jobId: string) {
    const updated = { ...statuses };
    delete updated[jobId];
    setStatuses(updated); saveStatuses(updated);
  }

  function advanceStatus(job: TechJob) {
    const current = statuses[job._id] ?? jobStatusToTechStatus(job.status);
    const idx = STATUS_ORDER.indexOf(current);
    if (idx >= STATUS_ORDER.length - 1) return;
    const next = STATUS_ORDER[idx + 1];
    if (next === "completed") {
      setCompletingJob(job); setCompNotes(""); setCompDeficiencies(""); setCompleteOpen(true);
      return;
    }
    updateStatus(job._id, next);
    if (!job._isOpenJob) {
      updateJob({ id: job._id as Id<"jobs">, status: techStatusToConvex(next) }).catch(() => {});
    }
  }

  async function confirmComplete() {
    if (!completingJob) return;
    setCompleting(true);
    updateStatus(completingJob._id, "completed");
    if (!completingJob._isOpenJob) {
      try {
        await updateJob({ id: completingJob._id as Id<"jobs">, status: "completed", notes: compNotes || undefined });
      } catch {
        toast.error("Failed to save completion to server — status updated locally");
      }
    }
    toast.success("Job marked complete");
    setCompletingJob(null); setCompleteOpen(false); setCompleting(false);
  }

  async function handleFlagReturn() {
    if (!returnDialogJob || !returnReason.trim()) return;
    setFlaggingReturn(true);
    try {
      await updateJob({ id: returnDialogJob._id as Id<"jobs">, status: returnType, returnReason: returnReason.trim() });
      clearStatus(returnDialogJob._id);
      setReturnDialogJob(null); setReturnReason("");
      toast.success(returnType === "return" ? "Flagged as Return Visit" : "Flagged as Will Return");
    } catch (e) { toast.error(String(e)); } finally { setFlaggingReturn(false); }
  }

  async function handleFlagReschedule() {
    if (!rescheduleDialogJob || !rescheduleReason.trim()) return;
    setFlaggingReschedule(true);
    try {
      await updateJob({
        id: rescheduleDialogJob._id as Id<"jobs">,
        status: "reschedule",
        rescheduleReason: rescheduleReason.trim(),
        requiresFollowUp: rescheduleFollowUp,
        followUpConfirmed: false,
      });
      clearStatus(rescheduleDialogJob._id);
      setRescheduleDialogJob(null); setRescheduleReason(""); setRescheduleFollowUp(false);
      toast.success("Job moved to reschedule queue" + (rescheduleFollowUp ? " — manager sign-off required" : ""));
    } catch (e) { toast.error(String(e)); } finally { setFlaggingReschedule(false); }
  }

  async function handleConfirmFollowup(jobId: string) {
    setSavingFollowup(jobId);
    try {
      await confirmFollowupMut({ id: jobId as Id<"jobs"> });
      toast.success("Follow-up confirmed — job can now be rescheduled");
    } catch (e) { toast.error(String(e)); } finally { setSavingFollowup(null); }
  }

  async function handleCompleteReturn(jobId: string) {
    setCompletingReturn(jobId);
    try {
      await updateJob({ id: jobId as Id<"jobs">, status: "completed" });
      toast.success("Job marked completed — removed from returns queue");
    } catch (e) { toast.error(String(e)); } finally { setCompletingReturn(null); }
  }

  async function handleMoveToSchedule(job: ConvexJob) {
    if ((job as any).requiresFollowUp && !(job as any).followUpConfirmed) {
      toast.error("Manager must confirm the follow-up before this job can be scheduled again");
      return;
    }
    setSavingSchedule(String(job._id));
    try {
      await updateJob({ id: job._id as Id<"jobs">, status: "pending" });
      toast.success("Job moved to pending — ready to schedule");
    } catch (e) { toast.error(String(e)); } finally { setSavingSchedule(null); }
  }

  const completedCount = myActiveJobs.filter(j =>
    (statuses[j._id] ?? jobStatusToTechStatus(j.status)) === "completed",
  ).length;

  const issueCount = returnJobs.length + rescheduleJobs.length;

  const jobActionProps = {
    statuses, navigate, advanceStatus, openJobs,
    onFlagReturn:     (j: TechJob) => { setReturnDialogJob(j); setReturnType("return"); setReturnReason(""); },
    onFlagReschedule: (j: TechJob) => { setRescheduleDialogJob(j); setRescheduleReason(""); setRescheduleFollowUp(false); },
  };

  const totalJobs = presentBase.length + futureBase.length + pastBase.length + issueCount;

  return (
    <div className="space-y-5">

      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Briefcase className="size-6 text-primary" />
          {isManagerOrSup ? "All Tech Jobs" : "My Jobs"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {totalJobs} total · {completedCount} completed today
          {returnJobs.length > 0 && ` · ${returnJobs.length} return${returnJobs.length !== 1 ? "s" : ""}`}
          {rescheduleJobs.length > 0 && ` · ${rescheduleJobs.length} reschedule${rescheduleJobs.length !== 1 ? "s" : ""}`}
        </p>
      </div>

      {/* ── Tab Bar ── */}
      <div className="flex bg-muted rounded-xl p-1 gap-0.5">
        {([
          ["past",    "Past",    pastBase.length] as const,
          ["present", "Today",   presentBase.length + issueCount] as const,
          ["future",  "Upcoming", futureBase.length] as const,
        ]).map(([tab, label, count]) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`flex-1 flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition-all ${
              activeTab === tab
                ? "bg-background shadow text-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {label}
            {count > 0 && (
              <span className={`text-[10px] rounded-full px-1.5 py-0.5 font-bold leading-none ${
                activeTab === tab ? "bg-primary/15 text-primary" : "bg-muted-foreground/20 text-muted-foreground"
              }`}>
                {count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ─────────────────────────── PAST TAB ─────────────────────────────── */}
      {activeTab === "past" && (
        <div className="space-y-4">
          <TabSearchBar
            value={searchPast}
            onChange={setSearchPast}
            placeholder="Search past jobs by customer, address, or service…"
          />
          {pastBase.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Briefcase className="size-9 text-muted-foreground/30 mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">No past jobs found.</p>
              </CardContent>
            </Card>
          ) : pastJobsFilt.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center">
                <p className="text-sm text-muted-foreground">No past jobs match your search.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                {pastJobsFilt.length} job{pastJobsFilt.length !== 1 ? "s" : ""}
              </p>
              {pastJobsFilt.map((job, idx) => (
                <JobCard key={job._id} job={job} idx={idx} {...jobActionProps} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* ─────────────────────────── TODAY TAB ────────────────────────────── */}
      {activeTab === "present" && (
        <div className="space-y-5">
          <TabSearchBar
            value={searchPresent}
            onChange={setSearchPresent}
            placeholder="Search today's jobs by customer, address, or service…"
          />

          {/* Today's scheduled jobs + open jobs */}
          {presentBase.length === 0 && issueCount === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Briefcase className="size-9 text-muted-foreground/30 mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">
                  {employees.length === 0 ? "Loading…" : "No jobs scheduled for today."}
                </p>
              </CardContent>
            </Card>
          ) : (
            <>
              {searchPresent.trim() && presentJobs.length === 0 ? (
                <Card>
                  <CardContent className="py-8 text-center">
                    <p className="text-sm text-muted-foreground">No jobs match your search.</p>
                  </CardContent>
                </Card>
              ) : presentJobs.length > 0 ? (
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    {presentJobs.length} job{presentJobs.length !== 1 ? "s" : ""}
                  </p>
                  {presentJobs.map((job, idx) => (
                    <JobCard key={job._id} job={job} idx={idx} {...jobActionProps} />
                  ))}
                </div>
              ) : null}

              {/* Returns Queue */}
              {returnJobs.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <RotateCcw className="size-4 text-red-600" />
                    <h2 className="text-sm font-bold text-red-700 uppercase tracking-wider">
                      Returns Queue — {returnJobs.length}
                    </h2>
                  </div>
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800 flex items-center gap-2">
                    <AlertTriangle className="size-3.5 shrink-0 text-amber-600" />
                    These jobs require a return visit. They stay here until a technician or manager marks them completed.
                  </div>
                  {returnJobs.map(job => (
                    <ReturnJobCard
                      key={String(job._id)}
                      job={job}
                      canComplete={canEdit || String(job.employeeId) === String(currentTech?._id)}
                      completing={completingReturn === String(job._id)}
                      onComplete={() => handleCompleteReturn(String(job._id))}
                      navigate={navigate}
                    />
                  ))}
                </div>
              )}

              {/* Reschedule Queue */}
              {rescheduleJobs.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <CalendarClock className="size-4 text-purple-600" />
                    <h2 className="text-sm font-bold text-purple-700 uppercase tracking-wider">
                      Reschedule Queue — {rescheduleJobs.length}
                    </h2>
                  </div>
                  {rescheduleJobs.some(j => (j as any).requiresFollowUp && !(j as any).followUpConfirmed) && (
                    <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-800 flex items-center gap-2">
                      <Lock className="size-3.5 shrink-0 text-red-600" />
                      {isManager
                        ? "Some jobs require your follow-up confirmation before they can be rescheduled."
                        : "Some jobs are waiting for a manager to confirm the required follow-up."
                      }
                    </div>
                  )}
                  {rescheduleJobs.map(job => (
                    <RescheduleJobCard
                      key={String(job._id)}
                      job={job}
                      isManager={isManager}
                      canEdit={canEdit || String(job.employeeId) === String(currentTech?._id)}
                      saving={savingFollowup === String(job._id) || savingSchedule === String(job._id)}
                      onConfirmFollowup={() => handleConfirmFollowup(String(job._id))}
                      onMoveToSchedule={() => handleMoveToSchedule(job)}
                      navigate={navigate}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ─────────────────────────── UPCOMING TAB ─────────────────────────── */}
      {activeTab === "future" && (
        <div className="space-y-4">
          <TabSearchBar
            value={searchFuture}
            onChange={setSearchFuture}
            placeholder="Search upcoming jobs by customer, address, or service…"
          />
          {futureBase.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Briefcase className="size-9 text-muted-foreground/30 mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">No upcoming jobs scheduled.</p>
              </CardContent>
            </Card>
          ) : futureJobs.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center">
                <p className="text-sm text-muted-foreground">No upcoming jobs match your search.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                {futureJobs.length} job{futureJobs.length !== 1 ? "s" : ""} coming up
              </p>
              {futureJobs.map((job, idx) => (
                <JobCard key={job._id} job={job} idx={idx} {...jobActionProps} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Complete Job Dialog ── */}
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
              <div className="flex items-center gap-2"><Upload className="size-3.5" /> Photo upload: available in full desktop portal</div>
              <div className="flex items-center gap-2"><Camera className="size-3.5" /> Certificate will be auto-generated</div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setCompleteOpen(false)}>Cancel</Button>
              <Button
                className="flex-1 gap-1.5 bg-emerald-600 hover:bg-emerald-700"
                onClick={confirmComplete}
                disabled={completing}
              >
                <CheckCircle2 className="size-4" /> {completing ? "Saving…" : "Mark Complete"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Flag Return Dialog ── */}
      <Dialog open={!!returnDialogJob} onOpenChange={o => !o && setReturnDialogJob(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <RotateCcw className="size-5 text-amber-600" />
              Flag Job as Return — {returnDialogJob?.customerName}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-xs font-semibold mb-2 block">Return Type *</Label>
              <div className="flex gap-2">
                <button
                  onClick={() => setReturnType("return")}
                  className={`flex-1 py-2 px-3 rounded-lg border text-sm font-medium transition-colors ${
                    returnType === "return"
                      ? "bg-red-600 text-white border-red-600"
                      : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50 dark:bg-gray-900 dark:text-gray-300 dark:border-gray-800 dark:hover:bg-gray-800"
                  }`}
                >
                  Return Visit
                </button>
                <button
                  onClick={() => setReturnType("will_return")}
                  className={`flex-1 py-2 px-3 rounded-lg border text-sm font-medium transition-colors ${
                    returnType === "will_return"
                      ? "bg-orange-500 text-white border-orange-500"
                      : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50 dark:bg-gray-900 dark:text-gray-300 dark:border-gray-800 dark:hover:bg-gray-800"
                  }`}
                >
                  Will Return
                </button>
              </div>
              <p className="text-xs text-gray-400 mt-1.5">
                {returnType === "return"
                  ? "A technician must return to complete this job."
                  : "Technician will return — job is partially done."}
              </p>
            </div>
            <div>
              <Label className="text-xs font-semibold">Reason for Return *</Label>
              <Textarea
                className="mt-1 text-sm resize-none"
                rows={3}
                placeholder="Describe why this job needs a return visit…"
                value={returnReason}
                onChange={e => setReturnReason(e.target.value)}
              />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setReturnDialogJob(null)}>Cancel</Button>
              <Button
                className="flex-1 gap-1.5 bg-amber-600 hover:bg-amber-700"
                onClick={handleFlagReturn}
                disabled={!returnReason.trim() || flaggingReturn}
              >
                <RotateCcw className="size-4" /> {flaggingReturn ? "Saving…" : "Flag as Return"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Flag Reschedule Dialog ── */}
      <Dialog open={!!rescheduleDialogJob} onOpenChange={o => !o && setRescheduleDialogJob(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarClock className="size-5 text-purple-600" />
              Flag Job for Reschedule — {rescheduleDialogJob?.customerName}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-xs font-semibold">Reason for Rescheduling *</Label>
              <Textarea
                className="mt-1 text-sm resize-none"
                rows={3}
                placeholder="Describe why this job needs to be rescheduled…"
                value={rescheduleReason}
                onChange={e => setRescheduleReason(e.target.value)}
              />
            </div>
            <div
              className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                rescheduleFollowUp
                  ? "bg-red-50 border-red-300 dark:bg-red-900/20 dark:border-red-900/30"
                  : "bg-gray-50 border-gray-200 hover:bg-gray-100 dark:bg-gray-800 dark:border-gray-700 dark:hover:bg-gray-700"
              }`}
              onClick={() => setRescheduleFollowUp(v => !v)}
            >
              <div className={`mt-0.5 size-4 rounded border-2 flex items-center justify-center shrink-0 ${
                rescheduleFollowUp ? "bg-red-600 border-red-600" : "border-gray-300 bg-white dark:border-gray-700 dark:bg-gray-950"
              }`}>
                {rescheduleFollowUp && <Check className="size-2.5 text-white" />}
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">Requires manager follow-up before scheduling</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  Manager must review and confirm this issue before the job can be added back to the schedule.
                </p>
              </div>
            </div>
            {rescheduleFollowUp && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-800 flex items-center gap-2">
                <AlertTriangle className="size-3.5 shrink-0" />
                This job will be <strong className="mx-1">locked</strong> in the reschedule queue until a manager confirms the follow-up.
              </div>
            )}
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setRescheduleDialogJob(null)}>Cancel</Button>
              <Button
                className="flex-1 gap-1.5 bg-purple-600 hover:bg-purple-700"
                onClick={handleFlagReschedule}
                disabled={!rescheduleReason.trim() || flaggingReschedule}
              >
                <CalendarClock className="size-4" /> {flaggingReschedule ? "Saving…" : "Move to Reschedule"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
