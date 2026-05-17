import { useState, useEffect, useMemo } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

type Period = "day" | "week" | "month";

type DayData = {
  date: string;
  fillPct: number;
  isProfit: boolean;
  hasJobs: boolean;
  hasClockData: boolean;
  isCurrentlyIn: boolean;
};

type Bar = {
  label: string;
  shortLabel: string;
  date: string;
  fillPct: number;
  isProfit: boolean;
  hasJobs: boolean;
  hasClockData: boolean;
  isCurrentlyIn: boolean;
  isCurrentPeriod: boolean;
};

function offsetDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function isoWeekKey(dateStr: string): string {
  const d = new Date(dateStr + "T12:00:00Z");
  const jan4 = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const weekNum = Math.ceil(
    ((d.getTime() - jan4.getTime()) / 86_400_000 + jan4.getUTCDay() + 1) / 7,
  );
  return `${d.getUTCFullYear()}-W${String(weekNum).padStart(2, "0")}`;
}

const DOW_SHORT = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const MON_SHORT = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

export function ProfitPulseWidget({
  employeeId,
  clockedIn,
  clockInTimestamp,
}: {
  employeeId: Id<"employees"> | null | undefined;
  clockedIn: boolean;
  clockInTimestamp: string | null;
}) {
  const [period, setPeriod] = useState<Period>("day");
  const [liveMinutes, setLiveMinutes] = useState(0);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const today = new Date().toISOString().slice(0, 10);

  const startDate = useMemo(() => {
    if (period === "day")   return offsetDays(today, -13);
    if (period === "week")  return offsetDays(today, -55);
    return offsetDays(today, -179);
  }, [period, today]);

  useEffect(() => {
    if (!clockedIn || !clockInTimestamp) { setLiveMinutes(0); return; }
    const tick = () => {
      const ms = Date.now() - new Date(clockInTimestamp).getTime();
      setLiveMinutes(Math.max(0, ms / 60_000));
    };
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, [clockedIn, clockInTimestamp]);

  const queryArgs = employeeId
    ? {
        employeeId,
        startDate,
        endDate: today,
        ...(clockedIn && liveMinutes > 0 ? { liveMinutesWorkedToday: liveMinutes } : {}),
      }
    : "skip";

  const data = useQuery(api.profitPulse.getDailyData, queryArgs as any);

  const bars = useMemo((): Bar[] => {
    const days = data?.days as DayData[] | undefined;
    if (!days) return [];

    if (period === "day") {
      return days.slice(-14).map(d => {
        const dt = new Date(d.date + "T12:00:00Z");
        return {
          ...d,
          label: dt.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
          shortLabel: DOW_SHORT[dt.getUTCDay()],
          isCurrentPeriod: d.date === today,
        };
      });
    }

    if (period === "week") {
      const weeks = new Map<string, DayData[]>();
      for (const d of days) {
        const wk = isoWeekKey(d.date);
        if (!weeks.has(wk)) weeks.set(wk, []);
        weeks.get(wk)!.push(d);
      }
      const todayWk = isoWeekKey(today);
      return [...weeks.entries()].slice(-8).map(([wk, wdays]) => {
        const avg = wdays.reduce((s, d) => s + d.fillPct, 0) / wdays.length;
        const profCnt = wdays.filter(d => d.isProfit).length;
        const num = wk.split("-W")[1];
        return {
          date: wdays[wdays.length - 1].date,
          label: `Week of ${new Date(wdays[0].date + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric" })}`,
          shortLabel: `W${num}`,
          fillPct: avg,
          isProfit: profCnt > wdays.length / 2,
          hasJobs: wdays.some(d => d.hasJobs),
          hasClockData: wdays.some(d => d.hasClockData),
          isCurrentlyIn: wdays.some(d => d.isCurrentlyIn),
          isCurrentPeriod: wk === todayWk,
        };
      });
    }

    const months = new Map<string, DayData[]>();
    for (const d of days) {
      const mo = d.date.slice(0, 7);
      if (!months.has(mo)) months.set(mo, []);
      months.get(mo)!.push(d);
    }
    const todayMo = today.slice(0, 7);
    return [...months.entries()].slice(-6).map(([mo, mdays]) => {
      const avg = mdays.reduce((s, d) => s + d.fillPct, 0) / mdays.length;
      const profCnt = mdays.filter(d => d.isProfit).length;
      const dt = new Date(mo + "-15T12:00:00Z");
      return {
        date: mdays[mdays.length - 1].date,
        label: dt.toLocaleDateString("en-US", { month: "long", year: "numeric" }),
        shortLabel: MON_SHORT[dt.getUTCMonth()],
        fillPct: avg,
        isProfit: profCnt > mdays.length / 2,
        hasJobs: mdays.some(d => d.hasJobs),
        hasClockData: mdays.some(d => d.hasClockData),
        isCurrentlyIn: mdays.some(d => d.isCurrentlyIn),
        isCurrentPeriod: mo === todayMo,
      };
    });
  }, [data, period, today]);

  const isLive = bars.some(b => b.isCurrentlyIn);
  const CHART_H = 84;
  const BREAK_H = 64;

  function barH(pct: number) {
    if (pct <= 0) return 2;
    return Math.min((pct / 100) * BREAK_H, CHART_H);
  }

  function barColor(b: Bar) {
    if (!b.hasJobs && !b.hasClockData) return "bg-gray-200 dark:bg-gray-700";
    if (b.isProfit) return "bg-emerald-500";
    if (b.fillPct >= 50) return "bg-amber-400";
    return "bg-red-500";
  }

  function tooltipText(b: Bar) {
    if (!b.hasJobs && !b.hasClockData) return "No activity";
    if (b.isProfit) return "Profitable ✓";
    if (b.fillPct >= 50) return "Partially covered";
    return "At a loss";
  }

  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border overflow-hidden">
      <div className="h-1 bg-gradient-to-r from-red-600 via-amber-400 to-emerald-500" />
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TrendingUp className="size-4 text-emerald-600" />
            <span className="text-sm font-semibold">Profit Pulse</span>
            {isLive && (
              <span className="flex items-center gap-1 text-[10px] font-medium text-emerald-600 bg-emerald-50 dark:bg-emerald-950 px-1.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse inline-block" />
                Live
              </span>
            )}
          </div>
          <div className="flex border rounded-lg overflow-hidden text-[10px] font-medium">
            {(["day", "week", "month"] as Period[]).map(p => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={cn(
                  "px-2.5 py-1 transition-colors",
                  period === p
                    ? "bg-red-600 text-white"
                    : "text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800",
                )}
              >
                {p === "day" ? "14D" : p === "week" ? "8W" : "6M"}
              </button>
            ))}
          </div>
        </div>

        {!data ? (
          <div className="h-24 flex items-center justify-center text-xs text-gray-400 animate-pulse">
            Loading…
          </div>
        ) : bars.length === 0 ? (
          <div className="h-24 flex flex-col items-center justify-center gap-1 text-gray-400">
            <TrendingUp className="size-6 text-gray-300" />
            <span className="text-xs">No data yet — clock in to start tracking</span>
          </div>
        ) : (
          <div className="space-y-1">
            <div
              className="relative flex items-end gap-px"
              style={{ height: CHART_H }}
            >
              <div
                className="absolute left-0 right-0 border-t border-dashed border-gray-300 dark:border-gray-600 pointer-events-none z-0"
                style={{ bottom: BREAK_H }}
              />
              <div
                className="absolute right-0 text-[8px] text-gray-400 pointer-events-none"
                style={{ bottom: BREAK_H + 2 }}
              >
                break-even
              </div>

              {bars.map((bar, i) => {
                const h = barH(bar.fillPct);
                const isHov = hoveredIdx === i;
                return (
                  <div
                    key={bar.date}
                    className="flex-1 flex flex-col items-center justify-end relative"
                    style={{ height: CHART_H }}
                    onMouseEnter={() => setHoveredIdx(i)}
                    onMouseLeave={() => setHoveredIdx(null)}
                  >
                    {isHov && (
                      <div className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 bg-gray-900 text-white text-[9px] rounded px-1.5 py-0.5 whitespace-nowrap z-20 pointer-events-none shadow-lg">
                        <div className="font-medium">{bar.label}</div>
                        <div>{tooltipText(bar)}</div>
                      </div>
                    )}

                    {bar.isCurrentlyIn && (
                      <div
                        className="absolute inset-x-0 flex items-center justify-center z-10"
                        style={{ bottom: h / 2 - 4 }}
                      >
                        <span className="size-2 rounded-full bg-emerald-400 animate-ping opacity-75" />
                      </div>
                    )}

                    <div
                      className={cn(
                        "w-full rounded-t-sm transition-all duration-500 relative z-0",
                        barColor(bar),
                        bar.isCurrentPeriod && "ring-1 ring-inset ring-gray-500/40",
                      )}
                      style={{ height: h }}
                    />
                  </div>
                );
              })}
            </div>

            <div className="flex gap-px">
              {bars.map(bar => (
                <div
                  key={bar.date}
                  className={cn(
                    "flex-1 text-center text-[8px] leading-none pt-0.5 truncate",
                    bar.isCurrentPeriod
                      ? "font-bold text-red-600"
                      : "text-gray-400",
                  )}
                >
                  {bar.shortLabel}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center gap-3 text-[9px] text-gray-400 flex-wrap pt-0.5 border-t">
          <span className="flex items-center gap-1">
            <span className="size-2 rounded-sm bg-emerald-500 inline-block" /> Profitable
          </span>
          <span className="flex items-center gap-1">
            <span className="size-2 rounded-sm bg-amber-400 inline-block" /> Partial
          </span>
          <span className="flex items-center gap-1">
            <span className="size-2 rounded-sm bg-red-500 inline-block" /> Loss
          </span>
          <span className="flex items-center gap-1">
            <span className="size-2 rounded-sm bg-gray-200 inline-block" /> No data
          </span>
          {isLive && (
            <span className="ml-auto text-emerald-600 flex items-center gap-1 font-medium">
              <span className="size-1.5 bg-emerald-500 rounded-full animate-pulse inline-block" />
              Updating live every 30s
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
