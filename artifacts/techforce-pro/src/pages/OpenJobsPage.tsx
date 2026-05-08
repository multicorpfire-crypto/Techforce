import { useState } from "react";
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
import { employees } from "@/lib/mockData";

// ─── Types ───────────────────────────────────────────────────────────────

type Priority = "high" | "medium" | "low";
type ServiceCategory = "suppression" | "extinguisher" | "sprinkler" | "exit-light" | "mixed";

interface OpenJob {
  id: string;
  type: string;
  client: string;
  address: string;
  cert: string;
  priority: Priority;
  revenue: number;
  dueDate: string;
  serviceCategory: ServiceCategory;
  notes: string;
}

// ─── Open Job Data ────────────────────────────────────────────────────────

const INITIAL_JOBS: OpenJob[] = [
  { id: "OJ-1", type: "Hood Suppression Check", client: "Chipotle — Rt 1", address: "8775 Baltimore National Pike, Ellicott City, MD", cert: "Suppression", priority: "high", revenue: 500, dueDate: "Jun 12", serviceCategory: "suppression", notes: "Annual inspection overdue" },
  { id: "OJ-2", type: "Emergency Standpipe Test", client: "Harbor Condos — Tower B", address: "102 Harbor Way, Baltimore, MD 21230", cert: "Sprinkler", priority: "high", revenue: 900, dueDate: "Jun 11", serviceCategory: "sprinkler", notes: "Board requested ASAP — code compliance" },
  { id: "OJ-3", type: "Hood Suppression Semi-Annual", client: "Olive Garden — Towson", address: "825 Dulaney Valley Rd, Towson, MD 21204", cert: "Suppression", priority: "high", revenue: 450, dueDate: "Jun 12", serviceCategory: "suppression", notes: "Due from last contract cycle" },
  { id: "OJ-4", type: "Sprinkler Flow Test", client: "Columbia Gateway", address: "8950 Route 108, Columbia, MD 21045", cert: "Sprinkler", priority: "high", revenue: 1200, dueDate: "Jun 11", serviceCategory: "sprinkler", notes: "Annual code requirement — authority notified" },
  { id: "OJ-5", type: "Exit Light Replacement (x8)", client: "Towson Mall", address: "825 Dulaney Valley Rd, Towson, MD 21204", cert: "Exit Lights", priority: "medium", revenue: 240, dueDate: "Jun 13", serviceCategory: "exit-light", notes: "Bulbs in stock on Truck #105" },
  { id: "OJ-6", type: "Extinguisher Annual (x20)", client: "BCOGov — Warehouse", address: "4100 Industrial Blvd, Baltimore, MD 21226", cert: "Extinguisher", priority: "medium", revenue: 500, dueDate: "Jun 16", serviceCategory: "extinguisher", notes: "" },
  { id: "OJ-7", type: "Extinguisher Round (x12)", client: "Patapsco HS", address: "8100 Wise Ave, Dundalk, MD 21222", cert: "Extinguisher", priority: "medium", revenue: 300, dueDate: "Jun 14", serviceCategory: "extinguisher", notes: "" },
  { id: "OJ-8", type: "Exit Light Inspection (x14)", client: "Metro Office Park — Bldg C", address: "460 Commerce Dr, Columbia, MD 21046", cert: "Exit Lights", priority: "medium", revenue: 280, dueDate: "Jun 15", serviceCategory: "exit-light", notes: "" },
  { id: "OJ-9", type: "Extinguisher Swap (x6)", client: "Sunrise Group Home", address: "78 Elm St, Essex, MD 21221", cert: "Extinguisher", priority: "low", revenue: 180, dueDate: "Jun 18", serviceCategory: "extinguisher", notes: "" },
  { id: "OJ-10", type: "Truck Inventory Check", client: "Internal — Shop", address: "9693 Gerwig Lane, Columbia, MD 21046", cert: "Any", priority: "low", revenue: 0, dueDate: "Jun 15", serviceCategory: "mixed", notes: "Monthly inventory cycle" },
];

// ─── Cert → employee matching ─────────────────────────────────────────────

function getEligibleTechs(cert: string) {
  if (cert === "Any") return employees.filter(e => e.role !== "admin");
  return employees.filter(e =>
    e.certs.some(c => c.toLowerCase().includes(cert.toLowerCase().replace("exit lights", "exit")))
  );
}

function aiPickTech(job: OpenJob, assigned: Record<string, string>) {
  const eligible = getEligibleTechs(job.cert);
  if (eligible.length === 0) return employees[0];
  // Pick the one with fewest other assigned jobs today (prefer lower shop days used)
  return eligible
    .filter(e => Object.values(assigned).filter(id => id === e.id).length < 3)
    .sort((a, b) => a.shopDaysUsed - b.shopDaysUsed)[0] ?? eligible[0];
}

// ─── Style helpers ────────────────────────────────────────────────────────

function getPriorityStyle(p: Priority) {
  if (p === "high")   return { badge: "destructive" as const, bar: "bg-red-500", label: "HIGH" };
  if (p === "medium") return { badge: "default" as const, bar: "bg-amber-500", label: "MED" };
  return { badge: "secondary" as const, bar: "bg-gray-400", label: "LOW" };
}

function getCatColor(cat: ServiceCategory) {
  const m: Record<ServiceCategory, string> = {
    suppression: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
    extinguisher: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
    sprinkler: "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300",
    "exit-light": "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
    mixed: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300",
  };
  return m[cat];
}

// ─── Component ────────────────────────────────────────────────────────────

export function OpenJobsPage() {
  const [filter, setFilter] = useState<"all" | Priority>("all");
  const [assigned, setAssigned] = useState<Record<string, string>>({}); // jobId → empId
  const [aiRunning, setAiRunning] = useState<string | null>(null); // jobId being AI-assigned
  const [aiResult, setAiResult] = useState<{ jobId: string; empId: string } | null>(null);
  const [bulkRunning, setBulkRunning] = useState(false);
  const [bulkDone, setBulkDone] = useState(false);
  const [detailJob, setDetailJob] = useState<OpenJob | null>(null);

  const filteredJobs = filter === "all"
    ? INITIAL_JOBS
    : INITIAL_JOBS.filter(j => j.priority === filter);

  const assignedCount = Object.keys(assigned).length;
  const totalRevenue = INITIAL_JOBS.reduce((s, j) => s + j.revenue, 0);
  const highCount = INITIAL_JOBS.filter(j => j.priority === "high").length;

  function runAI(job: OpenJob) {
    setAiRunning(job.id);
    setAiResult(null);
    setTimeout(() => {
      const pick = aiPickTech(job, assigned);
      setAiRunning(null);
      setAiResult({ jobId: job.id, empId: pick.id });
    }, 1200);
  }

  function acceptAI() {
    if (!aiResult) return;
    setAssigned(prev => ({ ...prev, [aiResult.jobId]: aiResult.empId }));
    setAiResult(null);
  }

  function rerunAI() {
    const job = INITIAL_JOBS.find(j => j.id === aiResult?.jobId);
    if (job) {
      setAiResult(null);
      runAI(job);
    }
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
    const unassignedHigh = INITIAL_JOBS.filter(j => j.priority === "high" && !assigned[j.id]);
    let delay = 0;
    const next: Record<string, string> = { ...assigned };
    for (const job of unassignedHigh) {
      delay += 400;
      setTimeout(() => {
        const pick = aiPickTech(job, next);
        next[job.id] = pick.id;
        setAssigned({ ...next });
      }, delay);
    }
    setTimeout(() => { setBulkRunning(false); setBulkDone(true); }, delay + 200);
  }

  const suggestedEmp = aiResult ? employees.find(e => e.id === aiResult.empId) : null;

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
            disabled={bulkRunning}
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
            <div className="text-2xl font-extrabold">{INITIAL_JOBS.length}</div>
            <div className="text-[10px] text-muted-foreground">{assignedCount} assigned, {INITIAL_JOBS.length - assignedCount} pending</div>
            <Progress value={(assignedCount / INITIAL_JOBS.length) * 100} className="h-1.5 mt-2" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-semibold text-muted-foreground uppercase mb-1">High Priority</div>
            <div className="text-2xl font-extrabold text-red-600">{highCount}</div>
            <div className="text-[10px] text-muted-foreground">{INITIAL_JOBS.filter(j => j.priority === "high" && assigned[j.id]).length} assigned</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-1 mb-1">
              <DollarSign className="size-3 text-emerald-600" />
              <div className="text-xs font-semibold text-muted-foreground uppercase">Potential Revenue</div>
            </div>
            <div className="text-2xl font-extrabold text-emerald-600">${totalRevenue.toLocaleString()}</div>
            <div className="text-[10px] text-muted-foreground">if all completed</div>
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
            <TabsTrigger value="all">All ({INITIAL_JOBS.length})</TabsTrigger>
            <TabsTrigger value="high" className="text-red-600 data-[state=active]:text-red-600">
              High ({highCount})
            </TabsTrigger>
            <TabsTrigger value="medium">Medium ({INITIAL_JOBS.filter(j => j.priority === "medium").length})</TabsTrigger>
            <TabsTrigger value="low">Low ({INITIAL_JOBS.filter(j => j.priority === "low").length})</TabsTrigger>
          </TabsList>
        </div>
      </Tabs>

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
                  Assign <strong>{INITIAL_JOBS.find(j => j.id === aiResult.jobId)?.client}</strong> →{" "}
                  <strong className="text-foreground">{suggestedEmp.name}</strong>{" "}
                  <span className="text-[11px]">({suggestedEmp.certs.join(", ")} · {suggestedEmp.shopDaysAllowed - suggestedEmp.shopDaysUsed} shop days left)</span>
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
          const assignedEmpId = assigned[job.id];
          const assignedEmp = assignedEmpId ? employees.find(e => e.id === assignedEmpId) : null;
          const isRunningAI = aiRunning === job.id;
          const eligible = getEligibleTechs(job.cert);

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
                      {job.client}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">{job.type}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <Badge variant={pStyle.badge} className="text-[9px]">{pStyle.label}</Badge>
                    {job.revenue > 0 && (
                      <div className="text-xs font-bold text-emerald-600 mt-1">${job.revenue.toLocaleString()}</div>
                    )}
                  </div>
                </div>

                {/* Meta */}
                <div className="space-y-1 text-xs text-muted-foreground">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="size-3 shrink-0" />
                    <span className="truncate">{job.address}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="flex items-center gap-1"><Clock className="size-3" /> Due {job.dueDate}</span>
                    <Badge variant="outline" className={`text-[9px] px-1.5 ${getCatColor(job.serviceCategory)}`}>
                      {job.cert}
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
                        {assignedEmp.avatar}
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">{assignedEmp.name}</div>
                        <div className="text-[10px] text-muted-foreground">{assignedEmp.certs.join(", ")}</div>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-[10px] text-red-500 hover:text-red-700 hover:bg-red-50"
                      onClick={() => unassign(job.id)}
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
                            <DropdownMenuItem key={emp.id} onClick={() => manualAssign(job.id, emp.id)}>
                              <div className="flex items-center gap-2">
                                <span className="size-5 rounded-full bg-primary/10 flex items-center justify-center text-[9px] font-bold text-primary">
                                  {emp.avatar}
                                </span>
                                <div>
                                  <div className="text-xs font-medium">{emp.name}</div>
                                  <div className="text-[10px] text-muted-foreground">{emp.shopDaysAllowed - emp.shopDaysUsed} shop days left</div>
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
              {detailJob?.client}
            </DialogTitle>
          </DialogHeader>
          {detailJob && (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-2">
                <div className="bg-muted/50 rounded-lg p-3">
                  <div className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">Service Type</div>
                  <div className="font-medium">{detailJob.type}</div>
                </div>
                <div className="bg-muted/50 rounded-lg p-3">
                  <div className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">Revenue</div>
                  <div className="font-bold text-emerald-600">${detailJob.revenue.toLocaleString()}</div>
                </div>
                <div className="bg-muted/50 rounded-lg p-3">
                  <div className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">Due Date</div>
                  <div className="font-medium">{detailJob.dueDate}</div>
                </div>
                <div className="bg-muted/50 rounded-lg p-3">
                  <div className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">Cert Required</div>
                  <div className="font-medium">{detailJob.cert}</div>
                </div>
              </div>
              <div className="bg-muted/50 rounded-lg p-3">
                <div className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">Address</div>
                <div className="font-medium flex items-center gap-1.5">
                  <MapPin className="size-3.5 text-muted-foreground" />
                  {detailJob.address}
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
                  {getEligibleTechs(detailJob.cert).map(emp => (
                    <div key={emp.id} className="flex items-center justify-between rounded-lg border p-2.5">
                      <div className="flex items-center gap-2">
                        <div className="size-8 rounded-full bg-primary/10 flex items-center justify-center text-[10px] font-bold text-primary">
                          {emp.avatar}
                        </div>
                        <div>
                          <div className="text-xs font-semibold">{emp.name}</div>
                          <div className="text-[10px] text-muted-foreground">{emp.certs.join(", ")} · {emp.shopDaysAllowed - emp.shopDaysUsed} shop days left</div>
                        </div>
                      </div>
                      {assigned[detailJob.id] === emp.id ? (
                        <Badge className="text-[9px] bg-emerald-600"><UserCheck className="size-3 mr-1" />Assigned</Badge>
                      ) : (
                        <Button size="sm" variant="outline" className="text-xs h-7" onClick={() => { manualAssign(detailJob.id, emp.id); setDetailJob(null); }}>
                          Assign
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setDetailJob(null)}>Close</Button>
                {!assigned[detailJob.id] && (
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
      {filteredJobs.length === 0 && (
        <Card>
          <CardContent className="py-16 text-center">
            <Zap className="size-10 text-muted-foreground mx-auto mb-3" />
            <div className="text-muted-foreground text-sm">No {filter} priority open jobs.</div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
