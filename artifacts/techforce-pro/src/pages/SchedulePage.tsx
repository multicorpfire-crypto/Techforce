import { useState, useMemo } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { ConvexEmployee, ConvexJob, ConvexCustomer } from "@/lib/convex-types";
import { Calendar, ChevronLeft, ChevronRight, Plus, X, User } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { serviceTypeLabel, initials, formatCurrency } from "@/lib/utils";

const SERVICE_TYPES = [
  { value: "extinguisher_inspection",  label: "Extinguisher Inspection" },
  { value: "hood_suppression",         label: "Hood Suppression" },
  { value: "sprinkler_test",           label: "Sprinkler Test / Inspection" },
  { value: "fire_alarm_inspection",    label: "Fire Alarm Inspection" },
  { value: "backflow_test",            label: "Backflow Prevention Test" },
  { value: "exit_light_check",         label: "Exit / Emergency Lighting" },
  { value: "kitchen_suppression",      label: "Kitchen Suppression" },
  { value: "standpipe_test",           label: "Standpipe Test" },
  { value: "annual_inspection",        label: "Annual Inspection" },
  { value: "hydrostatic_test",         label: "Hydrostatic Test" },
  { value: "recharge",                 label: "Recharge" },
  { value: "other",                    label: "Other / Custom" },
];

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const STATUS_DOT: Record<string, string> = {
  scheduled:   "bg-blue-400",
  in_progress: "bg-amber-400",
  completed:   "bg-emerald-400",
  pending:     "bg-gray-300",
  return:      "bg-red-400",
  will_return: "bg-orange-400",
  reschedule:  "bg-purple-400",
};

function getMonday(d: Date): Date {
  const date = new Date(d);
  date.setHours(0, 0, 0, 0);
  const day = date.getDay();
  date.setDate(date.getDate() + (day === 0 ? -6 : 1 - day));
  return date;
}

function addDays(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

function dateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

const EMPTY_FORM = {
  date: "",
  time: "",
  employeeId: "",
  customerId: "",
  serviceType: "extinguisher_inspection",
  priority: "medium",
  revenue: "",
  notes: "",
};

export function SchedulePage() {
  const { user } = useAuth();
  const canSchedule = user?.role === "manager" || user?.role === "supervisor";

  const [weekStart, setWeekStart] = useState(() => getMonday(new Date()));
  const [showModal, setShowModal] = useState(false);
  const [saving,    setSaving]    = useState(false);
  const [form,      setForm]      = useState(EMPTY_FORM);

  const allJobs   = (useQuery(api.jobs.list, {}) ?? []) as ConvexJob[];
  const employees = (useQuery(api.employees.list)   ?? []) as ConvexEmployee[];
  const customers = (useQuery(api.customers.list)   ?? []) as ConvexCustomer[];
  const createJob = useMutation(api.jobs.create);

  const days = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart],
  );
  const todayKey        = dateKey(new Date());
  const activeEmployees = useMemo(() => employees.filter(e => e.isActive), [employees]);

  const jobsByDate = useMemo(() => {
    const map: Record<string, ConvexJob[]> = {};
    for (const j of allJobs) {
      if (j.scheduledDate) {
        (map[j.scheduledDate] ??= []).push(j);
      }
    }
    return map;
  }, [allJobs]);

  const empJobCounts = useMemo(() => {
    const weekKeys = days.map(dateKey);
    const map: Record<string, Record<string, number>> = {};
    for (const e of activeEmployees) {
      map[e._id] = Object.fromEntries(weekKeys.map(dk => [dk, 0]));
    }
    for (const j of allJobs) {
      if (j.scheduledDate && j.employeeId) {
        const row = map[j.employeeId as string];
        if (row) row[j.scheduledDate] = (row[j.scheduledDate] ?? 0) + 1;
      }
    }
    return map;
  }, [allJobs, activeEmployees, days]);

  function openModal(date: string) {
    setForm({ ...EMPTY_FORM, date });
    setShowModal(true);
  }

  async function handleCreate() {
    if (!form.customerId || !form.employeeId) {
      toast.error("Employee and customer are required");
      return;
    }
    if (!form.date) {
      toast.error("Date is required");
      return;
    }
    setSaving(true);
    try {
      await createJob({
        customerId:            form.customerId  as Id<"customers">,
        employeeId:            form.employeeId  as Id<"employees">,
        serviceType:           form.serviceType,
        scheduledDate:         form.date,
        scheduledTime:         form.time || undefined,
        priority:              form.priority,
        revenue:               form.revenue ? Number(form.revenue) : undefined,
        notes:                 form.notes || undefined,
        status:                "scheduled",
        certificationRequired: "any",
      });
      toast.success("Job scheduled!");
      setShowModal(false);
    } catch (e) {
      toast.error(String(e));
    } finally {
      setSaving(false);
    }
  }

  const weekLabel = weekStart.toLocaleDateString("en-US", {
    month: "long", day: "numeric", year: "numeric",
  });

  return (
    <div className="space-y-5">
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Calendar className="size-5" /> Schedule
          </h1>
          <p className="text-sm text-gray-500">Week of {weekLabel}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setWeekStart(d => addDays(d, -7))}
            className="p-2 rounded-lg border hover:bg-gray-50"
            aria-label="Previous week"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            onClick={() => setWeekStart(getMonday(new Date()))}
            className="px-3 py-1.5 text-sm border rounded-lg hover:bg-gray-50 font-medium"
          >
            Today
          </button>
          <button
            onClick={() => setWeekStart(d => addDays(d, 7))}
            className="p-2 rounded-lg border hover:bg-gray-50"
            aria-label="Next week"
          >
            <ChevronRight className="size-4" />
          </button>
          {canSchedule && (
            <button
              onClick={() => openModal(todayKey)}
              className="flex items-center gap-1.5 bg-red-600 text-white px-3 py-2 rounded-lg text-sm font-medium hover:bg-red-700"
            >
              <Plus className="size-4" /> Schedule Job
            </button>
          )}
        </div>
      </div>

      {/* ── 7-day grid ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-7 gap-1.5">
        {days.map((day, i) => {
          const dk      = dateKey(day);
          const isToday = dk === todayKey;
          const dayJobs = jobsByDate[dk] ?? [];

          return (
            <div
              key={dk}
              className={`rounded-xl border bg-white flex flex-col ${
                isToday ? "border-red-300 ring-1 ring-red-200" : "border-gray-200"
              }`}
              style={{ minHeight: "8rem" }}
            >
              {/* Day header — clickable to open modal */}
              <div
                className={`px-2 py-1.5 border-b rounded-t-xl ${
                  isToday ? "bg-red-50" : "bg-gray-50"
                } ${canSchedule ? "cursor-pointer hover:bg-red-100/50 transition-colors" : ""}`}
                onClick={() => canSchedule && openModal(dk)}
                title={canSchedule ? "Click to schedule a job on this day" : undefined}
              >
                <p className={`text-[10px] font-bold uppercase tracking-wide ${isToday ? "text-red-600" : "text-gray-400"}`}>
                  {DAY_NAMES[i]}
                </p>
                <p className={`text-lg font-extrabold leading-tight ${isToday ? "text-red-700" : "text-gray-700"}`}>
                  {day.getDate()}
                </p>
              </div>

              {/* Job list */}
              <div className="flex-1 p-1 space-y-0.5 overflow-y-auto" style={{ maxHeight: "9rem" }}>
                {dayJobs.map(j => (
                  <div
                    key={j._id}
                    className="text-[10px] bg-gray-50 hover:bg-gray-100 border border-gray-100 rounded px-1.5 py-1 leading-tight"
                  >
                    <div className="flex items-center gap-1 mb-0.5">
                      <span className={`size-1.5 rounded-full shrink-0 ${STATUS_DOT[j.status] ?? "bg-gray-300"}`} />
                      <span className="font-semibold truncate text-gray-700">
                        {j.employeeName ?? "Unassigned"}
                      </span>
                    </div>
                    <p className="text-gray-500 truncate pl-2.5">
                      {serviceTypeLabel(j.serviceType)}
                    </p>
                    {j.scheduledTime && (
                      <p className="text-gray-400 pl-2.5">{j.scheduledTime}</p>
                    )}
                  </div>
                ))}
                {dayJobs.length === 0 && (
                  <p className="text-[10px] text-gray-300 text-center pt-3">No jobs</p>
                )}
              </div>

              {/* Add button (manager / supervisor only) */}
              {canSchedule && (
                <button
                  onClick={() => openModal(dk)}
                  className="w-full py-1 text-gray-300 hover:text-red-600 hover:bg-red-50 transition-colors rounded-b-xl border-t text-[11px] flex items-center justify-center gap-0.5 shrink-0"
                >
                  <Plus className="size-3" /> Add
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* ── Employee overview table ─────────────────────────────────────── */}
      <div className="bg-white rounded-xl border overflow-x-auto">
        <div className="px-4 py-3 border-b">
          <h2 className="font-semibold text-sm">Team Overview — {weekLabel}</h2>
        </div>
        <table className="w-full text-xs">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-3 py-2 text-left font-semibold text-gray-600 min-w-[140px]">Employee</th>
              {days.map((d, i) => {
                const dk = dateKey(d);
                return (
                  <th
                    key={dk}
                    className={`px-2 py-2 text-center font-medium min-w-[40px] ${dk === todayKey ? "text-red-600" : "text-gray-500"}`}
                  >
                    {DAY_NAMES[i]}
                    <br />
                    <span className="text-[10px] font-normal">{d.getDate()}</span>
                  </th>
                );
              })}
              <th className="px-3 py-2 text-center text-gray-500">Util%</th>
              <th className="px-3 py-2 text-right text-gray-500">Bill Rate</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {activeEmployees.map(emp => {
              const counts = empJobCounts[emp._id] ?? {};
              const total  = Object.values(counts).reduce((s, n) => s + n, 0);
              return (
                <tr key={emp._id} className="hover:bg-gray-50">
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      <div className="size-6 rounded-full bg-red-100 text-red-700 flex items-center justify-center font-bold text-[9px] shrink-0">
                        {initials(emp.name)}
                      </div>
                      <div>
                        <p className="font-medium text-gray-800 leading-tight">{emp.name}</p>
                        <p className="text-[10px] text-gray-400 capitalize">
                          {emp.role.replace(/_/g, " ")}
                        </p>
                      </div>
                    </div>
                  </td>
                  {days.map(d => {
                    const dk  = dateKey(d);
                    const cnt = counts[dk] ?? 0;
                    return (
                      <td
                        key={dk}
                        className={`px-2 py-2 text-center ${dk === todayKey ? "bg-red-50/40" : ""}`}
                      >
                        {cnt > 0 ? (
                          <span className="inline-flex size-5 items-center justify-center rounded-full bg-red-100 text-red-700 font-bold text-[10px]">
                            {cnt}
                          </span>
                        ) : (
                          <span className="text-gray-200">—</span>
                        )}
                      </td>
                    );
                  })}
                  <td className="px-3 py-2 text-center">
                    <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-medium ${
                      emp.utilizationPct >= 80 ? "bg-green-100 text-green-700"
                      : emp.utilizationPct >= 60 ? "bg-yellow-100 text-yellow-700"
                      : "bg-red-100 text-red-700"
                    }`}>
                      {emp.utilizationPct}%
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right text-gray-600 font-medium">
                    {formatCurrency(emp.billableRate)}/hr
                  </td>
                </tr>
              );
            })}
            {activeEmployees.length === 0 && (
              <tr>
                <td colSpan={11} className="text-center py-8 text-gray-400">
                  No active employees found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* ── Schedule Job Modal ──────────────────────────────────────────── */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md max-h-[90vh] flex flex-col shadow-xl">
            {/* Sticky header */}
            <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b shrink-0">
              <h2 className="font-semibold text-lg flex items-center gap-2">
                <Calendar className="size-4 text-red-600" /> Schedule Job
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-100"
              >
                <X className="size-5" />
              </button>
            </div>

            {/* Scrollable body */}
            <div className="overflow-y-auto flex-1 px-6 py-4 space-y-3">
              {/* Date */}
              <div>
                <label className="text-xs font-medium text-gray-600 block mb-1">Date *</label>
                <input
                  type="date"
                  value={form.date}
                  onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>

              {/* Time */}
              <div>
                <label className="text-xs font-medium text-gray-600 block mb-1">
                  Time <span className="text-gray-400 font-normal">(optional)</span>
                </label>
                <input
                  type="time"
                  value={form.time}
                  onChange={e => setForm(f => ({ ...f, time: e.target.value }))}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>

              {/* Assign To */}
              <div>
                <label className="text-xs font-medium text-gray-600 flex items-center gap-1 mb-1">
                  <User className="size-3" /> Assign To *
                </label>
                <select
                  value={form.employeeId}
                  onChange={e => setForm(f => ({ ...f, employeeId: e.target.value }))}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                >
                  <option value="">Select employee…</option>
                  {activeEmployees.map(e => (
                    <option key={e._id} value={e._id}>
                      {e.name} — {e.role.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>
              </div>

              {/* Customer */}
              <div>
                <label className="text-xs font-medium text-gray-600 block mb-1">Customer *</label>
                <select
                  value={form.customerId}
                  onChange={e => setForm(f => ({ ...f, customerId: e.target.value }))}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                >
                  <option value="">Select customer…</option>
                  {customers.map(c => (
                    <option key={c._id} value={c._id}>{c.name}</option>
                  ))}
                </select>
              </div>

              {/* Service Type */}
              <div>
                <label className="text-xs font-medium text-gray-600 block mb-1">Service Type</label>
                <select
                  value={form.serviceType}
                  onChange={e => setForm(f => ({ ...f, serviceType: e.target.value }))}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                >
                  {SERVICE_TYPES.map(s => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
              </div>

              {/* Priority */}
              <div>
                <label className="text-xs font-medium text-gray-600 block mb-1">Priority</label>
                <select
                  value={form.priority}
                  onChange={e => setForm(f => ({ ...f, priority: e.target.value }))}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="emergency">Emergency</option>
                </select>
              </div>

              {/* Revenue */}
              <div>
                <label className="text-xs font-medium text-gray-600 block mb-1">
                  Revenue ($){" "}
                  <span className="text-gray-400 font-normal">
                    (auto-filled from customer pricing if left blank)
                  </span>
                </label>
                <input
                  type="number"
                  value={form.revenue}
                  onChange={e => setForm(f => ({ ...f, revenue: e.target.value }))}
                  placeholder="0.00"
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                  min={0}
                  step={0.01}
                />
              </div>

              {/* Notes */}
              <div>
                <label className="text-xs font-medium text-gray-600 block mb-1">Notes</label>
                <textarea
                  value={form.notes}
                  onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                  rows={2}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 resize-none"
                  placeholder="Access codes, special instructions…"
                />
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 pb-5 pt-3 border-t flex gap-2 shrink-0">
              <button
                onClick={() => setShowModal(false)}
                className="flex-1 border rounded-lg py-2 text-sm hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleCreate}
                disabled={saving}
                className="flex-1 bg-red-600 text-white rounded-lg py-2 text-sm font-medium hover:bg-red-700 disabled:opacity-50"
              >
                {saving ? "Scheduling…" : "Schedule Job"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
