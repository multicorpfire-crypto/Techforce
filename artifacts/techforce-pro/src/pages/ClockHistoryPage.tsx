import { useEffect, useState } from "react";
import {
  CalendarDays,
  Clock,
  LogIn,
  LogOut,
  MapPin,
  Timer,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { employees } from "@/lib/mockData";
import {
  computeHoursWorked,
  getMyClockHistory,
  groupByDate,
  seedClockHistoryIfNeeded,
  type ClockEntry,
} from "@/lib/clockHistory";

// ─── Helpers ──────────────────────────────────────────────────────────────

function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
}

function fmtDuration(ms: number) {
  if (ms <= 0) return "—";
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function pairDuration(entries: ClockEntry[]): string {
  const sorted = [...entries].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  let lastIn: ClockEntry | null = null;
  let totalMs = 0;
  for (const e of sorted) {
    if (e.type === "in")  { lastIn = e; }
    else if (e.type === "out" && lastIn) {
      totalMs += new Date(e.timestamp).getTime() - new Date(lastIn.timestamp).getTime();
      lastIn = null;
    }
  }
  // If still clocked in, show elapsed up to now
  if (lastIn) {
    totalMs += Date.now() - new Date(lastIn.timestamp).getTime();
  }
  return fmtDuration(totalMs);
}

function isoDateRange(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

// ─── Component ────────────────────────────────────────────────────────────

export function ClockHistoryPage() {
  const { user } = useAuth();
  const userId   = user?.id ?? "";
  const me       = employees.find(e => e.id === userId) ?? employees[0];

  const [history, setHistory] = useState<ClockEntry[]>([]);

  useEffect(() => {
    seedClockHistoryIfNeeded();
    setHistory(getMyClockHistory(me.id));
  }, [me.id]);

  // ── Stats ──────────────────────────────────────────────────────────────
  const thisWeekCutoff  = isoDateRange(7);
  const thisMonthCutoff = isoDateRange(30);

  const thisWeek  = history.filter(e => e.timestamp.slice(0, 10) >= thisWeekCutoff);
  const thisMonth = history.filter(e => e.timestamp.slice(0, 10) >= thisMonthCutoff);

  const weekHours  = computeHoursWorked(thisWeek);
  const monthHours = computeHoursWorked(thisMonth);

  const weekDays  = new Set(thisWeek.map(e => e.timestamp.slice(0, 10))).size;
  const monthDays = new Set(thisMonth.map(e => e.timestamp.slice(0, 10))).size;

  const grouped = groupByDate(history);

  // Determine current clock state from most-recent entry today
  const todayKey = new Date().toISOString().slice(0, 10);
  const todayEntries = history.filter(e => e.timestamp.slice(0, 10) === todayKey);
  const isClockedIn  = todayEntries.length > 0 && todayEntries[todayEntries.length - 1].type === "in";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
            <Clock className="size-6 text-primary shrink-0" /> Clock History
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            {me.name} — your personal clock-in/out record
          </p>
        </div>
        <Badge
          variant="outline"
          className={`self-start sm:self-auto gap-1.5 px-3 py-1.5 text-xs font-semibold ${
            isClockedIn
              ? "border-emerald-400 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20"
              : "border-gray-300 bg-muted text-muted-foreground"
          }`}
        >
          <div className={`size-2 rounded-full ${isClockedIn ? "bg-emerald-500 animate-pulse" : "bg-gray-400"}`} />
          {isClockedIn ? "Currently Clocked In" : "Currently Clocked Out"}
        </Badge>
      </div>

      {/* Stats */}
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">This Week</div>
            <div className="text-2xl font-extrabold">{weekHours.toFixed(1)}<span className="text-sm font-normal ml-1">hrs</span></div>
            <div className="text-[10px] text-muted-foreground">{weekDays} day{weekDays !== 1 ? "s" : ""} worked</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">This Month</div>
            <div className="text-2xl font-extrabold">{monthHours.toFixed(1)}<span className="text-sm font-normal ml-1">hrs</span></div>
            <div className="text-[10px] text-muted-foreground">{monthDays} day{monthDays !== 1 ? "s" : ""} worked</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">Avg / Day</div>
            <div className="text-2xl font-extrabold">
              {weekDays > 0 ? (weekHours / weekDays).toFixed(1) : "—"}
              {weekDays > 0 && <span className="text-sm font-normal ml-1">hrs</span>}
            </div>
            <div className="text-[10px] text-muted-foreground">last 7 days</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">Total Entries</div>
            <div className="text-2xl font-extrabold">{history.length}</div>
            <div className="text-[10px] text-muted-foreground">all time records</div>
          </CardContent>
        </Card>
      </div>

      {/* History list */}
      {grouped.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Clock className="size-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">No clock history on record yet.</p>
            <p className="text-xs text-muted-foreground mt-1">Clock in from the My Work page to start tracking.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {grouped.map(group => (
            <Card key={group.dateKey}>
              <CardHeader className="pb-2 pt-4 px-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CalendarDays className="size-4 text-primary" />
                    <CardTitle className="text-sm">{group.dateLabel}</CardTitle>
                    {group.dateKey === todayKey && (
                      <Badge className="text-[9px] h-4 px-1 bg-primary">Today</Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Timer className="size-3.5" />
                    <span className="font-semibold">{pairDuration(group.entries)}</span>
                  </div>
                </div>
                <CardDescription className="text-xs">
                  {group.entries.filter(e => e.type === "in").length} clock-in · {group.entries.filter(e => e.type === "out").length} clock-out
                </CardDescription>
              </CardHeader>
              <CardContent className="px-4 pb-4">
                <div className="space-y-2">
                  {group.entries.map(e => (
                    <div key={e.id} className="flex items-center gap-3 rounded-lg border bg-muted/20 px-3 py-2.5">
                      <div className={`size-7 rounded-full flex items-center justify-center shrink-0 ${
                        e.type === "in"
                          ? "bg-emerald-100 dark:bg-emerald-900/30"
                          : "bg-red-100 dark:bg-red-900/30"
                      }`}>
                        {e.type === "in"
                          ? <LogIn  className="size-3.5 text-emerald-700 dark:text-emerald-400" />
                          : <LogOut className="size-3.5 text-red-700 dark:text-red-400" />
                        }
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`text-xs font-semibold ${e.type === "in" ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}`}>
                            {e.type === "in" ? "Clocked In" : "Clocked Out"}
                          </span>
                          <span className="text-xs text-muted-foreground">{fmtTime(e.timestamp)}</span>
                        </div>
                        {e.location && (
                          <div className="text-[10px] text-muted-foreground flex items-center gap-1 mt-0.5">
                            <MapPin className="size-2.5 shrink-0" />
                            <span className="truncate">{e.location}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
