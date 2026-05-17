import { query } from "./_generated/server";
import { v } from "convex/values";

export const getDailyData = query({
  args: {
    employeeId: v.id("employees"),
    startDate: v.string(),
    endDate: v.string(),
    liveMinutesWorkedToday: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { employeeId, startDate, endDate, liveMinutesWorkedToday } = args;
    const emp = await ctx.db.get(employeeId);
    if (!emp) return { days: [] };

    const salary =
      typeof emp.salary === "number" ? emp.salary : Number(emp.salary ?? 60000);
    const dailyBurden = (salary * 1.3 + 10_000) / 260;
    const hourlyLabor = (salary * 1.3) / (260 * 8);
    const dailyOverhead = 10_000 / 260;

    const allJobs = await ctx.db
      .query("jobs")
      .withIndex("by_employee", q => q.eq("employeeId", employeeId))
      .collect();
    const jobsInRange = allJobs.filter(
      j => j.scheduledDate && j.scheduledDate >= startDate && j.scheduledDate <= endDate,
    );

    const allEntries = await ctx.db
      .query("timeEntries")
      .withIndex("by_employee", q => q.eq("employeeId", employeeId))
      .collect();
    const entriesInRange = allEntries.filter(
      e => e.date >= startDate && e.date <= endDate,
    );

    const today = new Date().toISOString().slice(0, 10);

    const result: {
      date: string;
      fillPct: number;
      isProfit: boolean;
      hasJobs: boolean;
      hasClockData: boolean;
      isCurrentlyIn: boolean;
    }[] = [];

    const cur = new Date(startDate + "T12:00:00Z");
    const endD = new Date(endDate + "T12:00:00Z");

    while (cur <= endD) {
      const date = cur.toISOString().slice(0, 10);

      const dayJobs = jobsInRange.filter(j => j.scheduledDate === date);
      const revenue = dayJobs.reduce((s, j) => s + (j.revenue ?? 0), 0);

      const dayEntries = entriesInRange
        .filter(e => e.date === date)
        .sort((a, b) => a.timestamp.localeCompare(b.timestamp));

      const hasClockData = dayEntries.length > 0;
      const lastType = dayEntries.length > 0 ? dayEntries[dayEntries.length - 1].type : null;
      const isCurrentlyIn = date === today && lastType === "in";

      let minutesWorked = 0;
      if (date === today && isCurrentlyIn && liveMinutesWorkedToday !== undefined) {
        minutesWorked = liveMinutesWorkedToday;
      } else {
        let i = 0;
        while (i < dayEntries.length) {
          if (dayEntries[i].type === "in") {
            const inMs = new Date(dayEntries[i].timestamp).getTime();
            const rest = dayEntries.slice(i + 1);
            const outIdx = rest.findIndex(e => e.type === "out");
            if (outIdx !== -1) {
              minutesWorked +=
                (new Date(rest[outIdx].timestamp).getTime() - inMs) / 60_000;
              i = i + 1 + outIdx + 1;
            } else {
              if (date === today) minutesWorked += (Date.now() - inMs) / 60_000;
              i++;
            }
          } else {
            i++;
          }
        }
      }

      const hoursWorked = minutesWorked / 60;
      const effectiveCost = hasClockData
        ? Math.max(hourlyLabor * hoursWorked + dailyOverhead, dailyOverhead)
        : dailyBurden;

      const fillPct =
        effectiveCost > 0
          ? Math.min((revenue / effectiveCost) * 100, 200)
          : revenue > 0
          ? 150
          : 0;

      const isProfit = revenue > effectiveCost;

      result.push({
        date,
        fillPct,
        isProfit,
        hasJobs: dayJobs.length > 0,
        hasClockData,
        isCurrentlyIn,
      });

      cur.setUTCDate(cur.getUTCDate() + 1);
    }

    return { days: result };
  },
});
