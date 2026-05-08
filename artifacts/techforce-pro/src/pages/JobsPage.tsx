import { useNavigate } from "react-router-dom";
import {
  ArrowUpDown, Briefcase, Plus, Search, RefreshCw,
  Calendar, Users, Filter, Clock,
} from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from "@/components/ui/tabs";
import { todayJobs, returnJobs, rescheduleJobs, employees, customers } from "@/lib/mockData";

// ─── Types & helpers ──────────────────────────────────────────────────────────

interface TodayJob {
  id: string;
  client: string;
  type: string;
  techName: string;
  scheduledTime: string;
  scheduledDate: string;
  revenue: number;
  status: string;
  priority: string;
  certRequired: string;
  statusIcon: string;
  notes?: string;
  followUpDone?: boolean;
  recurring?: boolean;
}

function getStatusBadge(status: string) {
  if (status === "completed")  return <Badge variant="default" className="bg-emerald-600 text-[10px]">✅ Done</Badge>;
  if (status === "in-progress") return <Badge variant="default" className="bg-blue-600 text-[10px]">🔧 Active</Badge>;
  if (status === "return")      return <Badge variant="default" className="bg-amber-600 text-[10px]">🔄 Return</Badge>;
  if (status === "reschedule")  return <Badge variant="default" className="bg-primary text-[10px]">📅 Reschd</Badge>;
  if (status === "emergency")   return <Badge variant="destructive" className="text-[10px]">🚨 Emergency</Badge>;
  return <Badge variant="secondary" className="text-[10px]">⏳ Pending</Badge>;
}

function getPriorityBadge(priority: string) {
  if (priority === "high")   return <Badge variant="destructive" className="text-[10px]">HIGH</Badge>;
  if (priority === "medium") return <Badge variant="default" className="bg-amber-600 text-[10px]">MED</Badge>;
  return <Badge variant="secondary" className="text-[10px]">LOW</Badge>;
}

// ─── Dispatch Board ───────────────────────────────────────────────────────────

const TIME_SLOTS = ["7 AM", "8 AM", "9 AM", "10 AM", "11 AM", "12 PM", "1 PM", "2 PM", "3 PM", "4 PM", "5 PM"];

const SLOT_COLORS = [
  "bg-blue-100 dark:bg-blue-900/40 border-blue-200 dark:border-blue-700 text-blue-800 dark:text-blue-200",
  "bg-emerald-100 dark:bg-emerald-900/40 border-emerald-200 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200",
  "bg-violet-100 dark:bg-violet-900/40 border-violet-200 dark:border-violet-700 text-violet-800 dark:text-violet-200",
  "bg-amber-100 dark:bg-amber-900/40 border-amber-200 dark:border-amber-700 text-amber-800 dark:text-amber-200",
  "bg-rose-100 dark:bg-rose-900/40 border-rose-200 dark:border-rose-700 text-rose-800 dark:text-rose-200",
];

const DISPATCH_DATA: Record<string, { time: string; client: string; type: string; status: string; color: string }[]> = {
  "Sarah Johnson": [
    { time: "8 AM",  client: "ABC Restaurant",    type: "Hood Suppression",      status: "in-progress", color: SLOT_COLORS[0] },
    { time: "12 PM", client: "Olive Garden",       type: "Extinguisher Annual",   status: "pending",     color: SLOT_COLORS[1] },
  ],
  "Derek Williams": [
    { time: "7 AM",  client: "Lincoln Elementary", type: "Sprinkler Test",        status: "completed",   color: SLOT_COLORS[2] },
    { time: "1 PM",  client: "Metro Office Park",  type: "Sprinkler Inspection",  status: "pending",     color: SLOT_COLORS[3] },
  ],
  "Angela Davis": [
    { time: "9 AM",  client: "Harbor Condos",      type: "Extinguisher Annual",   status: "in-progress", color: SLOT_COLORS[4] },
    { time: "2 PM",  client: "Chipotle",            type: "Hood Suppression",      status: "pending",     color: SLOT_COLORS[0] },
  ],
  "Marcus Taylor": [
    { time: "8 AM",  client: "Sunrise Group Home", type: "Fire Safety Inspection","status": "pending",   color: SLOT_COLORS[1] },
  ],
  "Kevin Park": [
    { time: "10 AM", client: "Towson Town Center", type: "Extinguisher + Exit",   status: "pending",     color: SLOT_COLORS[2] },
    { time: "3 PM",  client: "Patapsco High",      type: "Sprinkler Annual",      status: "pending",     color: SLOT_COLORS[3] },
  ],
};

function DispatchBoard() {
  const techNames = Object.keys(DISPATCH_DATA);
  const navigate = useNavigate();

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="text-xs" style={{ minWidth: 900 }}>
            <thead>
              <tr className="border-b border-border bg-muted/30">
                <th className="sticky left-0 z-10 bg-muted/80 backdrop-blur text-left px-4 py-3 font-semibold text-muted-foreground w-36 min-w-[144px]">
                  Technician
                </th>
                {TIME_SLOTS.map(slot => (
                  <th key={slot} className="px-2 py-3 text-center font-medium text-muted-foreground w-24 min-w-[96px]">
                    {slot}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {techNames.map(tech => {
                const jobs = DISPATCH_DATA[tech];
                const jobsBySlot = Object.fromEntries(jobs.map(j => [j.time, j]));
                return (
                  <tr key={tech} className="hover:bg-muted/10 transition-colors">
                    <td className="sticky left-0 z-10 bg-card px-4 py-3 font-semibold text-sm border-r border-border">
                      <div className="flex items-center gap-2">
                        <div className="size-7 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary text-xs shrink-0">
                          {tech.split(" ").map(w => w[0]).join("")}
                        </div>
                        <span className="truncate">{tech.split(" ")[0]}</span>
                      </div>
                    </td>
                    {TIME_SLOTS.map(slot => {
                      const job = jobsBySlot[slot];
                      return (
                        <td key={slot} className="px-1.5 py-2 align-top">
                          {job ? (
                            <div
                              className={`rounded-lg border px-2 py-1.5 cursor-pointer hover:opacity-80 transition-opacity ${job.color}`}
                              onClick={() => navigate("/jobs")}
                              title={`${job.client} — ${job.type}`}
                            >
                              <div className="font-semibold truncate text-[11px]">{job.client}</div>
                              <div className="text-[10px] opacity-75 truncate">{job.type}</div>
                              <div className="text-[9px] mt-0.5 opacity-60 capitalize">{job.status.replace("-", " ")}</div>
                            </div>
                          ) : (
                            <div className="h-14 rounded-lg border border-dashed border-border/40 bg-muted/10 flex items-center justify-center opacity-30 hover:opacity-60 cursor-pointer transition-opacity"
                              title="Click to assign job">
                              <Plus className="size-3 text-muted-foreground" />
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        <span className="font-semibold">Status:</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-emerald-500 shrink-0" /> Completed</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-blue-500 shrink-0" /> In Progress</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-muted-foreground/40 shrink-0" /> Pending</span>
        <span className="ml-auto text-[11px]">Click any cell to view job details or assign a technician</span>
      </div>

      {/* Tech summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {techNames.map(tech => {
          const jobs    = DISPATCH_DATA[tech];
          const done    = jobs.filter(j => j.status === "completed").length;
          const active  = jobs.filter(j => j.status === "in-progress").length;
          const pending = jobs.filter(j => j.status === "pending").length;
          return (
            <Card key={tech} className="hover:border-primary/30 transition-colors cursor-pointer" onClick={() => navigate("/employees")}>
              <CardContent className="p-3">
                <div className="flex items-center gap-2 mb-2">
                  <div className="size-8 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary text-xs">
                    {tech.split(" ").map(w => w[0]).join("")}
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-xs truncate">{tech.split(" ")[0]}</div>
                    <div className="text-[10px] text-muted-foreground">{jobs.length} jobs today</div>
                  </div>
                </div>
                <div className="flex gap-2 text-[10px]">
                  <span className="text-emerald-600 font-medium">{done} done</span>
                  {active > 0 && <span className="text-blue-600 font-medium">{active} active</span>}
                  <span className="text-muted-foreground">{pending} pending</span>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export function JobsPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [techFilter, setTechFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [createOpen, setCreateOpen] = useState(false);

  const allJobs = (todayJobs as TodayJob[]);

  const filteredJobs = allJobs.filter(j => {
    const matchSearch = j.client.toLowerCase().includes(search.toLowerCase()) ||
      j.techName.toLowerCase().includes(search.toLowerCase()) ||
      j.type.toLowerCase().includes(search.toLowerCase());
    const matchTech = techFilter === "all" || j.techName === techFilter;
    const matchStatus = statusFilter === "all" || j.status === statusFilter;
    return matchSearch && matchTech && matchStatus;
  });

  const uniqueTechs = [...new Set(allJobs.map(j => j.techName))];

  const todayRevenue     = allJobs.reduce((s, j) => s + j.revenue, 0);
  const completedRevenue = allJobs.filter(j => j.status === "completed").reduce((s, j) => s + j.revenue, 0);
  const completedCount   = allJobs.filter(j => j.status === "completed").length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
            <Briefcase className="size-6 text-primary shrink-0" />
            Job Management
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {allJobs.length} jobs today · ${todayRevenue.toLocaleString()} revenue · {completedCount} completed (${completedRevenue.toLocaleString()})
          </p>
        </div>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="gap-1.5 self-start sm:self-auto">
              <Plus className="size-3.5" /> Create Job
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Create New Job</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Customer</Label>
                  <Select>
                    <SelectTrigger><SelectValue placeholder="Select customer" /></SelectTrigger>
                    <SelectContent>
                      {customers.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Assigned Tech</Label>
                  <Select>
                    <SelectTrigger><SelectValue placeholder="Select tech" /></SelectTrigger>
                    <SelectContent>
                      {employees.map(e => <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <Label className="text-xs">Job Type</Label>
                <Input placeholder="e.g. Hood Suppression Inspection" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Scheduled Date</Label>
                  <Input type="date" />
                </div>
                <div>
                  <Label className="text-xs">Scheduled Time</Label>
                  <Input type="time" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Revenue ($)</Label>
                  <Input type="number" placeholder="0" />
                </div>
                <div>
                  <Label className="text-xs">Priority</Label>
                  <Select>
                    <SelectTrigger><SelectValue placeholder="Priority" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="low">Low</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Service Type</Label>
                  <Select>
                    <SelectTrigger><SelectValue placeholder="Service type" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="suppression">Suppression</SelectItem>
                      <SelectItem value="extinguisher">Extinguisher</SelectItem>
                      <SelectItem value="sprinkler">Sprinkler</SelectItem>
                      <SelectItem value="exit-light">Exit Light</SelectItem>
                      <SelectItem value="mixed">Mixed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-end">
                  <div className="flex items-center gap-2 pb-2">
                    <input type="checkbox" id="recurring" className="rounded" />
                    <Label htmlFor="recurring" className="text-xs cursor-pointer">Recurring job</Label>
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
                <Button onClick={() => setCreateOpen(false)}>Create Job</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Tabs defaultValue="all" className="space-y-4">
        {/* Tab bar + filters */}
        <div className="flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <TabsList className="w-full sm:w-auto">
              <TabsTrigger value="all" className="text-xs">
                <Briefcase className="size-3 mr-1" /> All ({allJobs.length})
              </TabsTrigger>
              <TabsTrigger value="dispatch" className="text-xs">
                <Users className="size-3 mr-1" /> Dispatch Board
              </TabsTrigger>
              <TabsTrigger value="returns" className="gap-1 text-xs">
                <RefreshCw className="size-3" /> Returns
                <span className="ml-0.5 rounded-full bg-amber-600 text-white text-[10px] size-4 inline-flex items-center justify-center">
                  {returnJobs.length}
                </span>
              </TabsTrigger>
              <TabsTrigger value="reschedule" className="gap-1 text-xs">
                <Calendar className="size-3" /> Reschedule
                <span className="ml-0.5 rounded-full bg-primary text-white text-[10px] size-4 inline-flex items-center justify-center">
                  {rescheduleJobs.length}
                </span>
              </TabsTrigger>
            </TabsList>
          </div>

          {/* Search + filter row (only for All tab) */}
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
              <Input placeholder="Search jobs…" className="pl-8 h-9" value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <Select value={techFilter} onValueChange={setTechFilter}>
              <SelectTrigger className="h-9 w-40 text-xs">
                <Filter className="size-3.5 mr-1.5 text-muted-foreground" />
                <SelectValue placeholder="All techs" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-xs">All Techs</SelectItem>
                {uniqueTechs.map(t => <SelectItem key={t} value={t} className="text-xs">{t}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-9 w-36 text-xs">
                <Clock className="size-3.5 mr-1.5 text-muted-foreground" />
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all"          className="text-xs">All Statuses</SelectItem>
                <SelectItem value="pending"      className="text-xs">Pending</SelectItem>
                <SelectItem value="in-progress"  className="text-xs">In Progress</SelectItem>
                <SelectItem value="completed"    className="text-xs">Completed</SelectItem>
                <SelectItem value="return"       className="text-xs">Return</SelectItem>
                <SelectItem value="emergency"    className="text-xs">Emergency</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* All Jobs */}
        <TabsContent value="all">
          {/* Desktop Table */}
          <Card className="hidden md:block">
            <CardContent className="pt-6">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b-2 border-foreground/20">
                    <th className="text-left py-3 px-2 font-semibold text-xs uppercase tracking-wider text-muted-foreground">Time</th>
                    <th className="text-left py-3 px-2 font-semibold text-xs uppercase tracking-wider text-muted-foreground">Priority</th>
                    <th className="text-left py-3 px-2 font-semibold text-xs uppercase tracking-wider text-muted-foreground">
                      <span className="flex items-center gap-1">Client / Job <ArrowUpDown className="size-3" /></span>
                    </th>
                    <th className="text-left py-3 px-2 font-semibold text-xs uppercase tracking-wider text-muted-foreground">Tech</th>
                    <th className="text-left py-3 px-2 font-semibold text-xs uppercase tracking-wider text-muted-foreground">Cert</th>
                    <th className="text-right py-3 px-2 font-semibold text-xs uppercase tracking-wider text-muted-foreground">Revenue</th>
                    <th className="text-left py-3 px-2 font-semibold text-xs uppercase tracking-wider text-muted-foreground">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredJobs.map(job => (
                    <tr
                      key={job.id}
                      className="border-b border-muted/50 hover:bg-muted/20 transition-colors cursor-pointer"
                      onClick={() => navigate(`/jobs/${job.id}`)}
                    >
                      <td className="py-3 px-2 text-xs font-medium">{job.scheduledTime}</td>
                      <td className="py-3 px-2">{getPriorityBadge(job.priority)}</td>
                      <td className="py-3 px-2">
                        <div className="flex items-center gap-1.5">
                          <div className="font-semibold text-xs text-primary hover:underline">{job.client}</div>
                          {job.recurring && (
                            <Badge variant="secondary" className="text-[9px] px-1 py-0 bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300 gap-0.5">
                              <RefreshCw className="size-2" /> Recurring
                            </Badge>
                          )}
                        </div>
                        <div className="text-[11px] text-muted-foreground">{job.type}</div>
                      </td>
                      <td className="py-3 px-2 text-xs">{job.techName}</td>
                      <td className="py-3 px-2">
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0 text-primary border-primary/40">{job.certRequired}</Badge>
                      </td>
                      <td className="py-3 px-2 text-right text-xs font-bold text-emerald-600">${job.revenue.toLocaleString()}</td>
                      <td className="py-3 px-2">{getStatusBadge(job.status)}</td>
                    </tr>
                  ))}
                  {filteredJobs.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-sm text-muted-foreground">
                        No jobs match your filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>

          {/* Mobile Cards */}
          <div className="md:hidden space-y-2">
            {filteredJobs.map(job => (
              <Card key={job.id} className="cursor-pointer hover:shadow-sm transition-shadow"
                onClick={() => navigate(`/jobs/${job.id}`)}>
                <CardContent className="p-3">
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                        <span className="text-sm">{job.statusIcon}</span>
                        <span className="text-sm font-bold truncate text-primary">{job.client}</span>
                        {job.recurring && (
                          <Badge variant="secondary" className="text-[9px] px-1 py-0 bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300">
                            Recurring
                          </Badge>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground truncate">{job.type}</div>
                    </div>
                    <span className="text-sm font-bold text-emerald-600 shrink-0">${job.revenue.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-muted-foreground">{job.scheduledTime}</span>
                    <span className="text-muted-foreground">·</span>
                    <span className="text-muted-foreground">{job.techName}</span>
                    <span className="ml-auto">{getStatusBadge(job.status)}</span>
                  </div>
                </CardContent>
              </Card>
            ))}
            {filteredJobs.length === 0 && (
              <Card>
                <CardContent className="py-12 text-center text-sm text-muted-foreground">
                  No jobs match your filters.
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        {/* Dispatch Board */}
        <TabsContent value="dispatch">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="size-8 rounded-lg bg-primary/10 flex items-center justify-center">
                <Users className="size-4 text-primary" />
              </div>
              <div>
                <div className="font-semibold text-sm">Today's Dispatch Board</div>
                <div className="text-xs text-muted-foreground">Visual overview of technician assignments — {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</div>
              </div>
            </div>
            <DispatchBoard />
          </div>
        </TabsContent>

        {/* Returns */}
        <TabsContent value="returns">
          <div className="space-y-3">
            {returnJobs.length === 0 ? (
              <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">No return jobs.</CardContent></Card>
            ) : returnJobs.map(job => (
              <Card key={job.id} className="border-amber-200 dark:border-amber-800 cursor-pointer hover:shadow-sm"
                onClick={() => navigate(`/jobs/${job.id}`)}>
                <CardContent className="p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-lg">🔄</span>
                      <div>
                        <span className="font-semibold text-sm">{job.techName}</span>
                        <span className="text-muted-foreground text-sm"> — {job.client}</span>
                      </div>
                    </div>
                    <Badge variant="default" className="bg-amber-600 text-xs self-start sm:self-auto">Pending Return</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mb-1">{job.type}</p>
                  <p className="text-xs bg-amber-100/60 dark:bg-amber-900/20 p-2 rounded-lg">{job.notes}</p>
                  <div className="flex items-center justify-between mt-2 text-xs text-muted-foreground">
                    <span>Scheduled: {job.scheduledDate}</span>
                    <span className="font-bold text-emerald-600">${job.revenue.toLocaleString()}</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* Reschedules */}
        <TabsContent value="reschedule">
          <div className="space-y-3">
            {rescheduleJobs.length === 0 ? (
              <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">No rescheduled jobs.</CardContent></Card>
            ) : rescheduleJobs.map(job => (
              <Card
                key={job.id}
                className={`cursor-pointer hover:shadow-sm ${job.followUpDone ? "border-emerald-200 dark:border-emerald-800" : "border-primary/30"}`}
                onClick={() => navigate(`/jobs/${job.id}`)}
              >
                <CardContent className="p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{job.followUpDone ? "✅" : "📅"}</span>
                      <div>
                        <span className="font-semibold text-sm">{job.techName}</span>
                        <span className="text-muted-foreground text-sm"> — {job.client}</span>
                      </div>
                    </div>
                    {job.followUpDone
                      ? <Badge variant="default" className="bg-emerald-600 text-xs self-start sm:self-auto">Ready</Badge>
                      : <Badge className="bg-primary text-xs self-start sm:self-auto">⚠ Confirm Follow-up</Badge>
                    }
                  </div>
                  <p className="text-xs text-muted-foreground mb-1">{job.type}</p>
                  <p className="text-xs bg-muted/50 p-2 rounded-lg"><strong>Note:</strong> {job.notes}</p>
                  <div className="flex items-center justify-between mt-3">
                    <Button size="sm" variant={job.followUpDone ? "outline" : "default"}
                      className="text-xs h-7" onClick={e => e.stopPropagation()}>
                      {job.followUpDone ? "Reschedule Job" : "Confirm Follow-Up"}
                    </Button>
                    <span className="text-xs font-bold text-emerald-600">${job.revenue.toLocaleString()}</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
