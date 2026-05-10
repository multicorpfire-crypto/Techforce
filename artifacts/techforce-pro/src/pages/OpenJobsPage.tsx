import { useState, useEffect } from "react";
import {
  Bot,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  Clock,
  DollarSign,
  MapPin,
  RefreshCw,
  Sparkles,
  User,
  UserCheck,
  X,
  Zap,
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  getOpenJobs,
  getEmployees,
  initials,
  type ApiOpenJob,
  type ApiEmployee,
} from "@/lib/api";

type Priority = "high" | "medium" | "low";

function getPriorityStyle(p: string) {
  if (p === "high")   return { badge: "destructive" as const, bar: "bg-red-500", label: "HIGH" };
  if (p === "medium") return { badge: "default" as const, bar: "bg-amber-500", label: "MED" };
  return { badge: "secondary" as const, bar: "bg-gray-400", label: "LOW" };
}

function getCertColor(cert: string): string {
  const c = cert.toLowerCase();
  if (c.includes("suppression"))  return "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300";
  if (c.includes("sprinkler"))    return "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300";
  if (c.includes("extinguisher")) return "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300";
  if (c.includes("exit"))         return "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300";
  return "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300";
}

function getEligibleTechs(cert: string, emps: ApiEmployee[]): ApiEmployee[] {
  if (!cert || cert === "Any" || cert === "any") return emps.filter(e => e.role !== "admin");
  return emps.filter(e =>
    e.certifications.some(c =>
      c.toLowerCase().includes(cert.toLowerCase().replace("exit lights", "exit").replace("extinguisher", "ext"))
    ) || e.certifications.length === 0
  );
}

function aiPickTech(
  job: ApiOpenJob,
  assigned: Record<string, string>,
  emps: ApiEmployee[],
): ApiEmployee | undefined {
  const eligible = getEligibleTechs(job.certRequired, emps);
  if (eligible.length === 0) return emps[0];
  return eligible
    .filter(e => Object.values(assigned).filter(id => id === String(e.id)).length < 3)
    .sort((a, b) => a.shopDaysUsedYtd - b.shopDaysUsedYtd)[0] ?? eligible[0];
}

export function OpenJobsPage() {
  const [openJobs, setOpenJobs] = useState<ApiOpenJob[]>([]);
  const [employees, setEmployees] = useState<ApiEmployee[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | Priority>("all");
  const [assigned, setAssigned] = useState<Record<string, string>>({}); // jobId → empId (strings)
  const [aiRunning, setAiRunning] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<{ jobId: string; empId: string } | null>(null);
  const [bulkRunning, setBulkRunning] = useState(false);
  const [bulkDone, setBulkDone] = useState(false);
  const [detailJob, setDetailJob] = useState<ApiOpenJob | null>(null);

  useEffect(() => {
    Promise.all([getOpenJobs(), getEmployees()])
      .then(([jobs, emps]) => {
        setOpenJobs(jobs);
        setEmployees(emps);
        // Seed existing assignments from DB
        const init: Record<string, string> = {};
        for (const j of jobs) {
          if (j.assignedEmployeeId) init[String(j.id)] = String(j.assignedEmployeeId);
        }
        setAssigned(init);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filteredJobs = filter === "all"
    ? openJobs
    : openJobs.filter(j => j.priority === filter);

  const assignedCount = Object.keys(assigned).length;
  const highCount = openJobs.filter(j => j.priority === "high").length;

  function runAI(job: ApiOpenJob) {
    setAiRunning(String(job.id));
    setAiResult(null);
    setTimeout(() => {
      const pick = aiPickTech(job, assigned, employees);
      setAiRunning(null);
      if (pick) setAiResult({ jobId: String(job.id), empId: String(pick.id) });
    }, 1200);
  }

  function acceptAI() {
    if (!aiResult) return;
    setAssigned(prev => ({ ...prev, [aiResult.jobId]: aiResult.empId }));
    setAiResult(null);
  }

  function rerunAI() {
    const job = openJobs.find(j => String(j.id) === aiResult?.jobId);
    if (job) { setAiResult(null); runAI(job); }
  }

  function manualAssign(jobId: string, empId: string) {
    setAssigned(prev => ({ ...prev, [jobId]: empId }));
  }

  function unassign(jobId: string) {
    setAssigned(prev => {
      const next = { ...prev };
      delete next[jobId];
      return next;
    });
  }

  function runBulkAI() {
    setBulkRunning(true);
    setBulkDone(false);
    const unassignedHigh = openJobs.filter(j => j.priority === "high" && !assigned[String(j.id)]);
    let delay = 0;
    const next: Record<string, string> = { ...assigned };
    for (const job of unassignedHigh) {
      delay += 400;
      setTimeout(() => {
        const pick = aiPickTech(job, next, employees);
        if (pick) {
          next[String(job.id)] = String(pick.id);
          setAssigned({ ...next });
        }
      }, delay);
    }
    setTimeout(() => { setBulkRunning(false); setBulkDone(true); }, delay + 200);
  }

  const suggestedEmp = aiResult ? employees.find(e => String(e.id) === aiResult.empId) : null;
  const suggestedJobName = aiResult ? openJobs.find(j => String(j.id) === aiResult.jobId)?.clientName : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
            <Briefcase className="size-6 text-primary shrink-0" />
            Open Jobs
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Unscheduled jobs ready for dispatch — assign techs manually or with AI
          </p>
        </div>
        <div className="flex gap-2 self-start sm:self-auto">
          <Button
            variant={bulkDone ? "outline" : "default"}
            size="sm"
            className="gap-1.5"
            disabled={bulkRunning || loading}
            onClick={bulkRunning ? undefined : runBulkAI}
          >
            {bulkRunning
              ? <><RefreshCw className="size-3.5 animate-spin" /> Assigning…</>
              : bulkDone
                ? <><CheckCircle2 className="size-3.5 text-emerald-600" /> All High Priority Assigned</>
                : <><Sparkles className="size-3.5" /> AI Auto-Assign All High Priority</>}
          </Button>
        </div>
      </div>

      {/* Stats bar */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-semibold text-muted-foreground uppercase mb-1">Total Open</div>
            <div className="text-2xl font-extrabold">{openJobs.length}</div>
            <div className="text-[10px] text-muted-foreground">{assignedCount} assigned, {openJobs.length - assignedCount} pending</div>
            <Progress value={openJobs.length ? (assignedCount / openJobs.length) * 100 : 0} className="h-1.5 mt-2" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-semibold text-muted-foreground uppercase mb-1">High Priority</div>
            <div className="text-2xl font-extrabold text-red-600">{highCount}</div>
            <div className="text-[10px] text-muted-foreground">
              {openJobs.filter(j => j.priority === "high" && assigned[String(j.id)]).length} assigned
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-1 mb-1">
              <DollarSign className="size-3 text-emerald-600" />
              <div className="text-xs font-semibold text-muted-foreground uppercase">Eligible Techs</div>
            </div>
            <div className="text-2xl font-extrabold text-emerald-600">{employees.filter(e => e.role !== "admin").length}</div>
            <div className="text-[10px] text-muted-foreground">available for dispatch</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-semibold text-muted-foreground uppercase mb-1">AI Recommendations</div>
            <div className="text-2xl font-extrabold text-primary">{assignedCount}</div>
            <div className="text-[10px] text-muted-foreground">jobs matched to techs</div>
          </CardContent>
        </Card>
      </div>

      {/* Filter Tabs */}
      <Tabs value={filter} onValueChange={v => setFilter(v as typeof filter)}>
        <div className="overflow-x-auto">
          <TabsList className="w-max min-w-full sm:w-auto">
            <TabsTrigger value="all">All ({openJobs.length})</TabsTrigger>
            <TabsTrigger value="high" className="text-red-600 data-[state=active]:text-red-600">
              High ({highCount})
            </TabsTrigger>
            <TabsTrigger value="medium">Medium ({openJobs.filter(j => j.priority === "medium").length})</TabsTrigger>
            <TabsTrigger value="low">Low ({openJobs.filter(j => j.priority === "low").length})</TabsTrigger>
          </TabsList>
        </div>
      </Tabs>

      {/* Loading state */}
      {loading && (
        <div className="text-center py-8 text-muted-foreground text-sm">Loading open jobs…</div>
      )}

      {/* AI Result Banner */}
      {aiResult && suggestedEmp && (
        <Card className="border-primary/40 bg-primary/5">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-full bg-primary/10 flex items-center justify-center">
                <Bot className="size-5 text-primary" />
              </div>
              <div className="flex-1">
                <div className="text-sm font-bold text-primary flex items-center gap-1.5">
                  <Sparkles className="size-3.5" /> AI Recommendation
                </div>
                <p className="text-sm text-muted-foreground">
                  Assign <strong>{suggestedJobName}</strong> →{" "}
                  <strong className="text-foreground">{suggestedEmp.name}</strong>{" "}
                  <span className="text-[11px]">
                    ({suggestedEmp.certifications.slice(0, 2).join(", ") || "General"} · {suggestedEmp.allowedShopDays - suggestedEmp.shopDaysUsedYtd} shop days left)
                  </span>
                </p>
              </div>
              <div className="flex gap-2 shrink-0">
                <Button size="sm" className="gap-1.5 bg-emerald-600 hover:bg-emerald-700" onClick={acceptAI}>
                  <CheckCircle2 className="size-3.5" /> Accept
                </Button>
                <Button size="sm" variant="outline" className="gap-1.5" onClick={rerunAI}>
                  <RefreshCw className="size-3.5" /> Re-run
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setAiResult(null)}>
                  <X className="size-3.5" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Job Cards */}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {filteredJobs.map(job => {
          const pStyle = getPriorityStyle(job.priority);
          const jobKey = String(job.id);
          const assignedEmpId = assigned[jobKey];
          const assignedEmp = assignedEmpId ? employees.find(e => String(e.id) === assignedEmpId) : null;
          const isRunningAI = aiRunning === jobKey;
          const eligible = getEligibleTechs(job.certRequired, employees);

          return (
            <Card
              key={job.id}
              className={`overflow-hidden transition-all hover:shadow-md ${assignedEmp ? "ring-1 ring-emerald-400/50" : ""}`}
            >
              <div className={`h-1 ${pStyle.bar}`} />
              <CardContent className="p-4 space-y-3">
                {/* Header row */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3
                      className="text-sm font-bold text-primary cursor-pointer hover:underline leading-tight"
                      onClick={() => setDetailJob(job)}
                    >
                      {job.clientName}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">{job.title}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <Badge variant={pStyle.badge} className="text-[9px]">{pStyle.label}</Badge>
                  </div>
                </div>

                {/* Meta */}
                <div className="space-y-1 text-xs text-muted-foreground">
                  <div className="flex items-center gap-3">
                    <Badge variant="outline" className={`text-[9px] px-1.5 ${getCertColor(job.certRequired)}`}>
                      {job.certRequired || "Any cert"}
                    </Badge>
                  </div>
                  {job.notes && (
                    <p className="text-[11px] italic bg-muted/40 rounded px-2 py-1">{job.notes}</p>
                  )}
                </div>

                {/* Assignment area */}
                {assignedEmp ? (
                  <div className="flex items-center justify-between bg-emerald-50 dark:bg-emerald-900/20 rounded-lg p-2">
                    <div className="flex items-center gap-2">
                      <div className="size-7 rounded-full bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center text-[10px] font-bold text-emerald-700">
                        {initials(assignedEmp.name)}
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">{assignedEmp.name}</div>
                        <div className="text-[10px] text-muted-foreground">
                          {assignedEmp.certifications.slice(0, 2).join(", ") || "General"}
                        </div>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-[10px] text-red-500 hover:text-red-700 hover:bg-red-50"
                      onClick={() => unassign(jobKey)}
                    >
                      <X className="size-3 mr-1" /> Unassign
                    </Button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1 gap-1.5 text-xs"
                      disabled={isRunningAI}
                      onClick={() => runAI(job)}
                    >
                      {isRunningAI
                        ? <><RefreshCw className="size-3 animate-spin" /> Thinking…</>
                        : <><Sparkles className="size-3" /> AI Assign</>}
                    </Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button size="sm" variant="outline" className="gap-1.5 text-xs">
                          <User className="size-3" /> Manual <ChevronDown className="size-3" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {eligible.length === 0 ? (
                          <DropdownMenuItem disabled>No eligible techs</DropdownMenuItem>
                        ) : (
                          eligible.map(emp => (
                            <DropdownMenuItem key={emp.id} onClick={() => manualAssign(jobKey, String(emp.id))}>
                              <div className="flex items-center gap-2">
                                <span className="size-5 rounded-full bg-primary/10 flex items-center justify-center text-[9px] font-bold text-primary">
                                  {initials(emp.name)}
                                </span>
                                <div>
                                  <div className="text-xs font-medium">{emp.name}</div>
                                  <div className="text-[10px] text-muted-foreground">
                                    {emp.allowedShopDays - emp.shopDaysUsedYtd} shop days left
                                  </div>
                                </div>
                              </div>
                            </DropdownMenuItem>
                          ))
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Job Detail Dialog */}
      <Dialog open={!!detailJob} onOpenChange={open => { if (!open) setDetailJob(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Briefcase className="size-5 text-primary" />
              {detailJob?.clientName}
            </DialogTitle>
          </DialogHeader>
          {detailJob && (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-2">
                <div className="bg-muted/50 rounded-lg p-3">
                  <div className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">Job Title</div>
                  <div className="font-medium">{detailJob.title}</div>
                </div>
                <div className="bg-muted/50 rounded-lg p-3">
                  <div className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">Priority</div>
                  <Badge variant={getPriorityStyle(detailJob.priority).badge} className="text-[9px]">
                    {detailJob.priority.toUpperCase()}
                  </Badge>
                </div>
                <div className="bg-muted/50 rounded-lg p-3 col-span-2">
                  <div className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">Cert Required</div>
                  <div className="font-medium">{detailJob.certRequired || "Any"}</div>
                </div>
              </div>
              {detailJob.notes && (
                <div className="bg-amber-50 dark:bg-amber-900/20 rounded-lg p-3">
                  <div className="text-[10px] font-semibold text-amber-600 uppercase mb-1">Notes</div>
                  <div className="text-muted-foreground">{detailJob.notes}</div>
                </div>
              )}
              <div>
                <div className="text-[10px] font-semibold text-muted-foreground uppercase mb-2">Eligible Technicians</div>
                <div className="space-y-2">
                  {getEligibleTechs(detailJob.certRequired, employees).map(emp => (
                    <div key={emp.id} className="flex items-center justify-between rounded-lg border p-2.5">
                      <div className="flex items-center gap-2">
                        <div className="size-8 rounded-full bg-primary/10 flex items-center justify-center text-[10px] font-bold text-primary">
                          {initials(emp.name)}
                        </div>
                        <div>
                          <div className="text-xs font-semibold">{emp.name}</div>
                          <div className="text-[10px] text-muted-foreground">
                            {emp.certifications.slice(0, 2).join(", ") || "General"} · {emp.allowedShopDays - emp.shopDaysUsedYtd} shop days left
                          </div>
                        </div>
                      </div>
                      {assigned[String(detailJob.id)] === String(emp.id) ? (
                        <Badge className="text-[9px] bg-emerald-600"><UserCheck className="size-3 mr-1" />Assigned</Badge>
                      ) : (
                        <Button size="sm" variant="outline" className="text-xs h-7" onClick={() => { manualAssign(String(detailJob.id), String(emp.id)); setDetailJob(null); }}>
                          Assign
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setDetailJob(null)}>Close</Button>
                {!assigned[String(detailJob.id)] && (
                  <Button className="gap-1.5" onClick={() => { runAI(detailJob); setDetailJob(null); }}>
                    <Sparkles className="size-3.5" /> AI Auto-Assign
                  </Button>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Empty state */}
      {!loading && filteredJobs.length === 0 && (
        <Card>
          <CardContent className="py-16 text-center">
            <Zap className="size-10 text-muted-foreground mx-auto mb-3" />
            <div className="text-muted-foreground text-sm">No {filter === "all" ? "" : filter + " priority"} open jobs.</div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
