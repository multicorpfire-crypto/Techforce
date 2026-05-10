import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  CalendarDays, ChevronLeft, ChevronRight, Wrench, Zap, TrendingUp,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  getTeamCalendar, getOpenJobs, getEmployees, getWeekDates, formatWeekLabel, serviceTypeLabel, initials, roleLabel,
  type CalendarEntry, type ApiOpenJob, type ApiEmployee,
} from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getDayBg(type: string, hasJobs: boolean) {
  if (type === "shop") return "bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 font-bold border-red-200 dark:border-red-800";
  if (hasJobs) return "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800";
  return "bg-muted/50 text-muted-foreground border-border";
}

function getPriorityBadge(priority: string) {
  if (priority === "high") return <Badge variant="destructive" className="text-[10px]">HIGH</Badge>;
  if (priority === "medium") return <Badge variant="default" className="bg-amber-600 text-[10px]">MED</Badge>;
  return <Badge variant="secondary" className="text-[10px]">LOW</Badge>;
}

// ─── Main ─────────────────────────────────────────────────────────────────────

export function SchedulePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isManager = user?.role === "manager";

  const [weekOffset, setWeekOffset] = useState(0);
  const [calendar, setCalendar] = useState<CalendarEntry[]>([]);
  const [openJobs, setOpenJobs] = useState<ApiOpenJob[]>([]);
  const [employees, setEmployees] = useState<ApiEmployee[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      getTeamCalendar().then(setCalendar),
      getOpenJobs().then(setOpenJobs),
      getEmployees().then(setEmployees),
    ]).finally(() => setLoading(false));
  }, []);

  const weekDates = getWeekDates(weekOffset);
  const weekLabel = formatWeekLabel(weekOffset);

  // Build per-employee week grid from calendar entries
  const empMap: Record<number, {
    id: number; name: string; cert: string;
    byDate: Record<string, CalendarEntry[]>;
  }> = {};

  for (const entry of calendar) {
    if (!empMap[entry.employeeId]) {
      empMap[entry.employeeId] = {
        id: entry.employeeId,
        name: entry.employeeName,
        cert: entry.certification,
        byDate: {},
      };
    }
    if (!empMap[entry.employeeId].byDate[entry.date]) {
      empMap[entry.employeeId].byDate[entry.date] = [];
    }
    empMap[entry.employeeId].byDate[entry.date].push(entry);
  }

  // Merge in employees with no calendar entries so everyone shows up
  for (const emp of employees) {
    if (emp.isActive && !empMap[emp.id]) {
      empMap[emp.id] = {
        id: emp.id,
        name: emp.name,
        cert: emp.certifications[0] ?? "any",
        byDate: {},
      };
    }
  }

  const scheduleRows = Object.values(empMap);

  // Summary counts for this week
  const weekDateStrs = weekDates.map(d => d.date);
  let billableDays = 0;
  let shopDays = 0;

  for (const row of scheduleRows) {
    for (const date of weekDateStrs) {
      const entries = row.byDate[date] ?? [];
      if (entries.length > 0) billableDays++;
    }
  }

  // Shop days from employee data
  for (const emp of employees) {
    if (emp.isActive) shopDays += emp.shopDaysUsedYtd;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
            <CalendarDays className="size-6 text-primary shrink-0" /> Weekly Schedule
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">{weekLabel}</p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Button variant="outline" size="icon" className="size-8" onClick={() => setWeekOffset(w => w - 1)}>
            <ChevronLeft className="size-4" />
          </Button>
          <Button variant="outline" size="sm" className="text-xs" onClick={() => setWeekOffset(0)}>
            This Week
          </Button>
          <Button variant="outline" size="icon" className="size-8" onClick={() => setWeekOffset(w => w + 1)}>
            <ChevronRight className="size-4" />
          </Button>
          <Button variant="destructive" size="sm" className="ml-2 gap-1.5 text-xs" onClick={() => navigate("/dashboard")}>
            <Zap className="size-3.5" /> Emergency
          </Button>
        </div>
      </div>

      {/* Week Summary */}
      <div className="grid grid-cols-3 gap-3">
        <Card>
          <CardContent className="p-3 sm:p-4 text-center">
            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Billable Days</div>
            <div className="text-xl font-extrabold text-emerald-600">{loading ? "—" : billableDays}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 sm:p-4 text-center">
            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Shop Days YTD</div>
            <div className="text-xl font-extrabold text-red-600">{loading ? "—" : shopDays}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 sm:p-4 text-center">
            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Active Techs</div>
            <div className="text-xl font-extrabold text-primary">{employees.filter(e => e.isActive).length}</div>
          </CardContent>
        </Card>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-4 text-xs">
        <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-emerald-100 dark:bg-emerald-900/30 border border-emerald-300" /> Billable</span>
        <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-muted/50 border border-border" /> Available</span>
      </div>

      {/* Schedule Grid */}
      <div className="space-y-4">
        {loading && <p className="text-sm text-muted-foreground">Loading schedule…</p>}
        {scheduleRows.map(row => {
          const emp = employees.find(e => e.id === row.id);
          const shopPct = emp && emp.allowedShopDays > 0 ? (emp.shopDaysUsedYtd / emp.allowedShopDays) * 100 : 0;
          return (
            <Card key={row.id} className="overflow-hidden hover:shadow-md transition-shadow">
              <CardContent className="p-4 sm:p-5">
                {/* Employee Header */}
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="size-9 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary shrink-0">
                      {initials(row.name)}
                    </div>
                    <div>
                      <div className="font-bold text-base sm:text-lg leading-tight">{row.name}</div>
                      <div className="flex items-center gap-1.5">
                        <Badge variant="outline" className="text-[10px] sm:text-xs px-2 py-0 text-primary border-primary/40 font-semibold capitalize">
                          {row.cert.replace(/_/g, " ")}
                        </Badge>
                        {emp && (
                          <span className="text-xs text-muted-foreground">{roleLabel(emp.role)}</span>
                        )}
                      </div>
                    </div>
                  </div>
                  {emp && emp.shopDaysUsedYtd > 0 && (
                    <span className="text-xs sm:text-sm text-red-600 font-bold">
                      {emp.shopDaysUsedYtd}/{emp.allowedShopDays} shop days
                    </span>
                  )}
                </div>

                {/* Day Grid */}
                <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                  {weekDates.map((d, di) => {
                    const entries = row.byDate[d.date] ?? [];
                    const hasJobs = entries.length > 0;
                    const mainLabel = hasJobs
                      ? entries.length === 1
                        ? (entries[0].customerName ?? "").replace(/\s*-.*/, "").trim().split(" ").slice(0, 2).join(" ")
                        : `${entries.length} Jobs`
                      : "—";

                    return (
                      <div
                        key={di}
                        className={`rounded-xl border px-1.5 sm:px-3 py-2.5 sm:py-3 text-center transition-all ${getDayBg("billable", hasJobs)} ${hasJobs ? "cursor-pointer hover:scale-[1.02] hover:shadow-sm" : "opacity-50"}`}
                        onClick={() => {
                          if (entries.length === 1 && entries[0].jobId) navigate(`/jobs/${entries[0].jobId}`);
                        }}
                      >
                        <div className="text-[10px] sm:text-xs opacity-60 mb-0.5 font-medium">{d.label}</div>
                        <div className="text-xs sm:text-sm font-bold leading-tight">{mainLabel}</div>
                        {hasJobs && entries.length > 1 && (
                          <div className="hidden sm:block mt-1.5 space-y-0.5">
                            {entries.slice(0, 2).map((e, ei) => (
                              <div
                                key={ei}
                                className="text-[10px] leading-tight opacity-70 truncate cursor-pointer hover:opacity-100"
                                onClick={ev => {
                                  ev.stopPropagation();
                                  if (e.jobId) navigate(`/jobs/${e.jobId}`);
                                }}
                              >
                                {(e.customerName ?? "").replace(/\s*-.*/, "").trim()}
                              </div>
                            ))}
                            {entries.length > 2 && <div className="text-[9px] opacity-50">+{entries.length - 2} more</div>}
                          </div>
                        )}
                        {hasJobs && entries.length === 1 && (
                          <div className="hidden sm:block mt-1 text-[10px] opacity-60 leading-tight">
                            {serviceTypeLabel(entries[0].type)}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Footer */}
                {emp && (
                  <div className="mt-3 pt-2 border-t text-[11px] sm:text-xs text-muted-foreground flex items-center gap-1.5">
                    <Wrench className="size-3" />
                    Shop days: {emp.shopDaysUsedYtd}/{emp.allowedShopDays}
                    {isManager && (
                      <button
                        className="ml-auto text-primary hover:underline"
                        onClick={() => navigate("/profitability")}
                      >
                        View P&L →
                      </button>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Open Jobs Queue */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm flex items-center gap-1.5">
              <TrendingUp className="size-4 text-primary" /> Open Jobs — Available for Assignment
            </CardTitle>
            <Button size="sm" className="text-xs" onClick={() => navigate("/open-jobs")}>
              View All
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {openJobs.length === 0 && !loading && (
            <p className="text-sm text-muted-foreground text-center py-4">No open jobs awaiting assignment. 🎉</p>
          )}

          {/* Desktop */}
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-2 px-2 font-medium text-muted-foreground text-xs">Priority</th>
                  <th className="text-left py-2 px-2 font-medium text-muted-foreground text-xs">Job</th>
                  <th className="text-left py-2 px-2 font-medium text-muted-foreground text-xs">Client</th>
                  <th className="text-left py-2 px-2 font-medium text-muted-foreground text-xs">Cert Required</th>
                  <th className="text-left py-2 px-2 font-medium text-muted-foreground text-xs">Status</th>
                </tr>
              </thead>
              <tbody>
                {openJobs.map(job => (
                  <tr
                    key={job.id}
                    className={`border-b border-muted/50 hover:bg-muted/20 cursor-pointer transition-colors ${job.priority === "high" ? "bg-red-50/50 dark:bg-red-950/10" : ""}`}
                    onClick={() => navigate("/open-jobs")}
                  >
                    <td className="py-2.5 px-2">{getPriorityBadge(job.priority)}</td>
                    <td className="py-2.5 px-2 font-semibold text-xs">{job.title}</td>
                    <td className="py-2.5 px-2 text-xs text-muted-foreground">{job.clientName}</td>
                    <td className="py-2.5 px-2">
                      <Badge variant="outline" className="text-[10px] text-primary border-primary/40 capitalize">
                        {job.certRequired.replace(/_/g, " ")}
                      </Badge>
                    </td>
                    <td className="py-2.5 px-2 text-xs text-muted-foreground italic">
                      {job.assignedEmployeeName ?? "Unassigned"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile */}
          <div className="sm:hidden space-y-2">
            {openJobs.map(job => (
              <div key={job.id} className="border rounded-lg p-3 flex items-center justify-between gap-2 cursor-pointer hover:bg-muted/20" onClick={() => navigate("/open-jobs")}>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    {getPriorityBadge(job.priority)}
                    <span className="text-xs font-bold truncate">{job.title}</span>
                  </div>
                  <div className="text-[11px] text-muted-foreground">{job.clientName} · {job.certRequired}</div>
                </div>
                <Badge variant="outline" className="text-[10px] text-muted-foreground shrink-0">
                  {job.assignedEmployeeName ?? "Unassigned"}
                </Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
