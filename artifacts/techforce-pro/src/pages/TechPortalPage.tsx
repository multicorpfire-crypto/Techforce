import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  ClipboardList,
  FileText,
  LogIn,
  LogOut,
  MapPin,
  MessageSquare,
  Upload,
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
import { getJobs, getEmployees, initials, serviceTypeLabel, type ApiJob, type ApiEmployee } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { LicenseAlertBanner } from "@/components/LicenseAlertBanner";
import {
  seedClockHistoryIfNeeded,
  addClockEntry,
  getLastClockEntry,
} from "@/lib/clockHistory";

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
  return "pending";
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

// ─── Component ───────────────────────────────────────────────────────────────

export function TechPortalPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [employees, setEmployees] = useState<ApiEmployee[]>([]);
  const [jobs, setJobs] = useState<ApiJob[]>([]);

  useEffect(() => {
    getEmployees().then(setEmployees).catch(() => {});
    getJobs().then(setJobs).catch(() => {});
  }, []);

  const currentTech = employees.find(e => String(e.id) === user?.id) ?? employees[0];

  // Filter jobs assigned to this tech; fall back to first 4 if none assigned
  const myJobs: ApiJob[] = (() => {
    if (!currentTech) return [];
    const filtered = jobs.filter(j => j.employeeId === currentTech.id);
    return filtered.length > 0 ? filtered : jobs.slice(0, 4);
  })();

  // Status state backed by localStorage (keys are String(job.id))
  const [statuses, setStatuses] = useState<Record<string, TechStatus>>(loadStatuses);

  const [clockLocation] = useState("39.2156° N, 76.8585° W — Shop, Columbia MD");
  const [clockedIn, setClockedIn] = useState(() => {
    seedClockHistoryIfNeeded();
    const empId = user?.id ?? "1";
    const last = getLastClockEntry(empId);
    return last?.type === "in";
  });
  const [clockTime, setClockTime] = useState(() => {
    const empId = user?.id ?? "1";
    const last = getLastClockEntry(empId);
    if (last?.type === "in") {
      return new Date(last.timestamp).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    }
    return "—";
  });
  const [completingJob, setCompletingJob] = useState<ApiJob | null>(null);
  const [completeOpen, setCompleteOpen] = useState(false);

  // Completion form state
  const [compNotes, setCompNotes] = useState("");
  const [compDeficiencies, setCompDeficiencies] = useState("");

  const completedCount = myJobs.filter(j => (statuses[String(j.id)] ?? jobStatusToTechStatus(j.status)) === "completed").length;

  function updateStatus(jobId: string, next: TechStatus) {
    const updated = { ...statuses, [jobId]: next };
    setStatuses(updated);
    saveStatuses(updated);
  }

  function advanceStatus(job: ApiJob) {
    const current = statuses[String(job.id)] ?? jobStatusToTechStatus(job.status);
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
    updateStatus(String(job.id), next);
  }

  function confirmComplete() {
    if (!completingJob) return;
    updateStatus(String(completingJob.id), "completed");
    setCompletingJob(null);
    setCompleteOpen(false);
  }

  const techName = currentTech?.name ?? user?.name ?? "Technician";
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
              const empId = user?.id ?? String(currentTech?.id ?? "1");
              const entry = addClockEntry({
                empId,
                empName: techName,
                type: newState ? "in" : "out",
                location: clockLocation,
              });
              if (newState) {
                setClockTime(new Date(entry.timestamp).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }));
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
                const s = statuses[String(j.id)] ?? jobStatusToTechStatus(j.status);
                return s === "in-progress" || s === "en-route" || s === "on-site";
              }).length}
            </div>
            <div className="text-[10px] text-muted-foreground">active right now</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-semibold text-muted-foreground uppercase mb-1">Shop Days Left</div>
            <div className="text-lg font-extrabold text-amber-600">
              {currentTech ? Math.max(0, currentTech.allowedShopDays - currentTech.shopDaysUsedYtd) : "—"}
            </div>
            <div className="text-[10px] text-muted-foreground">of {currentTech?.allowedShopDays ?? 0} allowed</div>
          </CardContent>
        </Card>
      </div>

      {/* Job Cards */}
      <div className="space-y-3">
        <h2 className="text-sm font-bold text-muted-foreground uppercase tracking-wider">
          Today's Route — {myJobs.length} job{myJobs.length !== 1 ? "s" : ""}
        </h2>

        {myJobs.length === 0 && (
          <Card>
            <CardContent className="py-12 text-center">
              <ClipboardList className="size-10 text-muted-foreground mx-auto mb-3" />
              <div className="text-muted-foreground text-sm">
                {employees.length === 0 ? "Loading…" : "No jobs scheduled for today."}
              </div>
            </CardContent>
          </Card>
        )}

        {myJobs.map((job, idx) => {
          const status = statuses[String(job.id)] ?? jobStatusToTechStatus(job.status);
          const nextLabel = getNextLabel(status);
          return (
            <Card
              key={job.id}
              className={`overflow-hidden transition-all cursor-pointer ${status === "completed" ? "opacity-70" : "hover:shadow-md"}`}
              onClick={() => navigate(`/jobs/${job.id}`)}
            >
              {/* Status stripe */}
              <div className={`h-1.5 ${getStatusStripColor(status)}`} />
              <CardContent className="p-4">
                <div className="flex items-start gap-4">
                  {/* Timeline number + icon */}
                  <div className="flex flex-col items-center gap-1 shrink-0">
                    <div className="text-xs font-bold text-muted-foreground">{idx + 1}</div>
                    {getStatusIcon(status)}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-primary truncate">{job.customerName}</h3>
                        <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                          <MapPin className="size-3 shrink-0" /> {job.customerAddress}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-sm font-bold">{job.scheduledTime ?? "—"}</div>
                        <div className="text-[10px] text-muted-foreground">{job.priority} priority</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 mt-2 flex-wrap">
                      <Badge variant="outline" className="text-[10px]">{serviceTypeLabel(job.serviceType)}</Badge>
                      <Badge
                        className={`text-[10px] ${getStatusBg(status)}`}
                        variant="secondary"
                      >
                        {status.replace(/-/g, " ")}
                      </Badge>
                    </div>

                    {job.notes && (
                      <p className="text-xs text-muted-foreground mt-2 bg-muted/50 rounded p-2">
                        <MessageSquare className="size-3 inline mr-1" />{job.notes}
                      </p>
                    )}

                    {/* Action row */}
                    <div className="flex items-center gap-2 mt-3" onClick={e => e.stopPropagation()}>
                      <Button
                        size="sm"
                        className="gap-1.5 text-xs"
                        onClick={() => navigate(`/jobs/${job.id}`)}
                      >
                        <ChevronRight className="size-3" /> Open Job
                      </Button>
                      {status !== "completed" && nextLabel && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="gap-1.5 text-xs"
                          onClick={() => advanceStatus(job)}
                        >
                          <Check className="size-3" /> {nextLabel}
                        </Button>
                      )}
                      {status === "completed" && (
                        <span className="text-xs text-emerald-600 flex items-center gap-1 font-medium">
                          <CheckCircle2 className="size-3" /> Done
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Weekly Summary */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Weekly Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
            <div className="bg-emerald-50 dark:bg-emerald-900/20 rounded-lg p-3">
              <div className="text-2xl font-extrabold text-emerald-600">
                {completedCount + 12}
              </div>
              <div className="text-xs text-muted-foreground">Jobs This Week</div>
            </div>
            <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3">
              <div className="text-2xl font-extrabold text-blue-600">
                {myJobs.filter(j => (statuses[String(j.id)] ?? jobStatusToTechStatus(j.status)) !== "completed").length}
              </div>
              <div className="text-xs text-muted-foreground">Remaining Today</div>
            </div>
            <div className="bg-amber-50 dark:bg-amber-900/20 rounded-lg p-3">
              <div className="text-2xl font-extrabold text-amber-600">94%</div>
              <div className="text-xs text-muted-foreground">On-Time Rate</div>
            </div>
            <div className="bg-purple-50 dark:bg-purple-900/20 rounded-lg p-3">
              <div className="text-2xl font-extrabold text-purple-600">
                {Math.round((completedCount / Math.max(myJobs.length, 1)) * 100)}%
              </div>
              <div className="text-xs text-muted-foreground">Completion Rate</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Job Completion Dialog */}
      <Dialog open={completeOpen} onOpenChange={setCompleteOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle2 className="size-5 text-emerald-600" />
              Complete Job — {completingJob?.customerName}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="rounded-xl border border-border p-3 text-sm space-y-1.5">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Type</span>
                <span className="font-medium">{completingJob ? serviceTypeLabel(completingJob.serviceType) : ""}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Address</span>
                <span className="font-medium text-right max-w-[60%]">{completingJob?.customerAddress}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Scheduled</span>
                <span className="font-medium">{completingJob?.scheduledTime ?? "—"}</span>
              </div>
            </div>
            <div>
              <Label className="text-xs">Work Notes</Label>
              <Textarea
                placeholder="Describe work performed, units serviced, findings..."
                rows={3}
                value={compNotes}
                onChange={e => setCompNotes(e.target.value)}
              />
            </div>
            <div>
              <Label className="text-xs">Deficiencies Found</Label>
              <Textarea
                placeholder="Any issues found (optional)..."
                rows={2}
                value={compDeficiencies}
                onChange={e => setCompDeficiencies(e.target.value)}
              />
            </div>
            <div className="border border-dashed border-muted-foreground/30 rounded-lg p-4 text-center">
              <Upload className="size-6 mx-auto text-muted-foreground mb-2" />
              <p className="text-xs text-muted-foreground">Drop photos here or click to upload</p>
              <Button variant="outline" size="sm" className="mt-2 gap-1.5 text-xs">
                <Camera className="size-3" /> Take Photo
              </Button>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setCompleteOpen(false)}>Cancel</Button>
              <Button className="gap-1.5 bg-emerald-600 hover:bg-emerald-700" onClick={confirmComplete}>
                <CheckCircle2 className="size-3.5" /> Mark Complete
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
