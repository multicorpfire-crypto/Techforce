import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  Clock, LogIn, LogOut, Users, Timer, CalendarDays, CheckCircle2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { initials } from "@/lib/utils";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "numeric", minute: "2-digit", hour12: true,
  });
}

function fmtHours(ms: number) {
  if (ms <= 0) return "0h 0m";
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function computeSessionMs(entries: { type: string; timestamp: string }[]): number {
  const sorted = [...entries].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  let total = 0;
  let lastIn: string | null = null;
  for (const e of sorted) {
    if (e.type === "in") { lastIn = e.timestamp; }
    else if (e.type === "out" && lastIn) {
      total += new Date(e.timestamp).getTime() - new Date(lastIn).getTime();
      lastIn = null;
    }
  }
  if (lastIn) total += Date.now() - new Date(lastIn).getTime();
  return total;
}

function roleLabel(role: string) {
  const map: Record<string, string> = {
    suppression_lead: "Suppression Lead",
    sprinkler_tech:   "Sprinkler Tech",
    extinguisher_tech:"Ext. Tech",
    helper:           "Helper",
    admin:            "Admin",
    supervisor:       "Supervisor",
  };
  return map[role] ?? role;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function TeamClockPage() {
  const { user } = useAuth();
  const isManager = user?.role === "manager";
  const orgId = user?.organizationId as any;
  const employees   = (useQuery(api.employees.list, { organizationId: orgId })     ?? []) as any[];
  const todayEntries = (useQuery(api.timeEntries.listToday) ?? []) as any[];
  const allEntries  = (useQuery(api.timeEntries.listAll)   ?? []) as any[];

  const today = new Date().toISOString().slice(0, 10);

  // Per-employee summary for TODAY
  const empStats = useMemo(() => {
    return employees.filter(e => e.isActive !== false).map(emp => {
      const mine = todayEntries.filter((e: any) => String(e.employeeId) === String(emp._id));
      const sorted = [...mine].sort((a: any, b: any) => a.timestamp.localeCompare(b.timestamp));
      const lastEntry = sorted[sorted.length - 1];
      const isClockedIn = lastEntry?.type === "in";
      const firstIn = sorted.find((e: any) => e.type === "in");
      const sessionMs = computeSessionMs(mine);

      // Yesterday and 7-day avg
      const weekEntries = allEntries.filter((e: any) => {
        const d = e.timestamp.slice(0, 10);
        const daysAgo = (new Date(today).getTime() - new Date(d).getTime()) / 86400000;
        return String(e.employeeId) === String(emp._id) && daysAgo < 7 && daysAgo >= 0;
      });
      const weekMs = computeSessionMs(weekEntries);
      const weekDays = new Set(weekEntries.map((e: any) => e.timestamp.slice(0, 10))).size;
      const avgHoursPerDay = weekDays > 0 ? (weekMs / 3600000) / weekDays : 0;

      return {
        emp,
        isClockedIn,
        clockInTime: firstIn ? fmtTime(firstIn.timestamp) : null,
        clockOutTime: !isClockedIn && lastEntry?.type === "out" ? fmtTime(lastEntry.timestamp) : null,
        hoursToday: sessionMs / 3600000,
        sessionMs,
        avgHoursPerDay,
        entryCount: mine.length,
        location: lastEntry?.location,
      };
    });
  }, [employees, todayEntries, allEntries, today]);

  const clockedInCount  = empStats.filter(s => s.isClockedIn).length;
  const clockedOutCount = empStats.filter(s => !s.isClockedIn && s.entryCount > 0).length;
  const notStarted      = empStats.filter(s => s.entryCount === 0).length;
  const totalHoursToday = empStats.reduce((sum, s) => sum + s.hoursToday, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
          <Clock className="size-6 text-primary" /> Team Clock
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })} · Live attendance overview
        </p>
      </div>

      {/* KPI bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-4">
            <div className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">Clocked In</div>
            <div className="text-3xl font-extrabold text-emerald-600">{clockedInCount}</div>
            <div className="text-[10px] text-muted-foreground">of {empStats.length} active</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">Clocked Out</div>
            <div className="text-3xl font-extrabold text-amber-600">{clockedOutCount}</div>
            <div className="text-[10px] text-muted-foreground">done for the day</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">Not Started</div>
            <div className="text-3xl font-extrabold text-gray-400">{notStarted}</div>
            <div className="text-[10px] text-muted-foreground">no entries today</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">Team Hours Today</div>
            <div className="text-3xl font-extrabold">{totalHoursToday.toFixed(1)}</div>
            <div className="text-[10px] text-muted-foreground">hrs across all staff</div>
          </CardContent>
        </Card>
      </div>

      {/* Employee grid */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {empStats.map(({ emp, isClockedIn, clockInTime, clockOutTime, hoursToday, sessionMs, avgHoursPerDay, entryCount, location }) => (
          <Card key={emp._id} className={`relative overflow-hidden transition-shadow ${isClockedIn ? "shadow-md ring-1 ring-emerald-200" : ""}`}>
            {/* Status strip */}
            <div className={`absolute left-0 top-0 bottom-0 w-1 ${
              isClockedIn ? "bg-emerald-500" :
              entryCount > 0 ? "bg-amber-400" : "bg-gray-200"
            }`} />
            <CardHeader className="pb-2 pt-4 pl-5 pr-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="size-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                    <span className="text-xs font-bold text-primary">{initials(emp.name)}</span>
                  </div>
                  <div className="min-w-0">
                    <CardTitle className="text-sm truncate">{emp.name}</CardTitle>
                    <p className="text-[10px] text-muted-foreground">{roleLabel(emp.role)}</p>
                  </div>
                </div>
                <Badge
                  variant="outline"
                  className={`shrink-0 text-[9px] h-5 px-1.5 gap-1 ${
                    isClockedIn
                      ? "border-emerald-400 bg-emerald-50 text-emerald-700"
                      : entryCount > 0
                      ? "border-amber-400 bg-amber-50 text-amber-700"
                      : "border-gray-300 bg-muted text-muted-foreground"
                  }`}
                >
                  <div className={`size-1.5 rounded-full ${
                    isClockedIn ? "bg-emerald-500 animate-pulse" :
                    entryCount > 0 ? "bg-amber-500" : "bg-gray-400"
                  }`} />
                  {isClockedIn ? "In" : entryCount > 0 ? "Out" : "—"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="pl-5 pr-4 pb-4 space-y-2">
              {/* Times */}
              <div className="grid grid-cols-2 gap-2">
                <div className="bg-muted/40 rounded-md px-2.5 py-2">
                  <div className="flex items-center gap-1 text-[9px] text-muted-foreground mb-0.5">
                    <LogIn className="size-2.5 text-emerald-600" /> Clock In
                  </div>
                  <div className="text-xs font-semibold">{clockInTime ?? "—"}</div>
                </div>
                <div className="bg-muted/40 rounded-md px-2.5 py-2">
                  <div className="flex items-center gap-1 text-[9px] text-muted-foreground mb-0.5">
                    <LogOut className="size-2.5 text-red-500" /> Clock Out
                  </div>
                  <div className="text-xs font-semibold">{clockOutTime ?? (isClockedIn ? "Active" : "—")}</div>
                </div>
              </div>

              {/* Hours */}
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1 text-muted-foreground">
                  <Timer className="size-3" /> Today
                </span>
                <span className="font-bold">{entryCount > 0 ? fmtHours(sessionMs) : "—"}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1 text-muted-foreground">
                  <CalendarDays className="size-3" /> 7-Day Avg
                </span>
                <span className="font-semibold">{avgHoursPerDay > 0 ? `${avgHoursPerDay.toFixed(1)}h/day` : "—"}</span>
              </div>

              {/* Hourly cost — managers only */}
              {isManager && emp.hourlyRate && (
                <div className="flex items-center justify-between text-xs border-t pt-1.5 mt-1">
                  <span className="text-muted-foreground">Labor cost today</span>
                  <span className="font-semibold text-red-600">
                    ${(emp.hourlyRate * hoursToday).toFixed(0)}
                  </span>
                </div>
              )}

              {/* Location */}
              {location && isClockedIn && (
                <p className="text-[9px] text-muted-foreground truncate border-t pt-1.5 mt-1">{location}</p>
              )}

              {/* Not started badge */}
              {entryCount === 0 && (
                <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground bg-muted/40 rounded px-2 py-1.5">
                  <CheckCircle2 className="size-3" /> No clock activity today
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {empStats.length === 0 && (
        <Card>
          <CardContent className="py-16 text-center">
            <Users className="size-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">No active employees found.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
