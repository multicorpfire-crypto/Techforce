import { useState, useEffect } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { ConvexRecurringSchedule, ConvexCustomer, ConvexEmployee } from "@/lib/convex-types";
import { RefreshCw, Plus, X, Pause, Play, Bell, Info, Zap, Calendar } from "lucide-react";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { CustomerCombobox } from "@/components/CustomerCombobox";
import { AddressAutocomplete } from "@/components/AddressAutocomplete";

const FALLBACK_SERVICE_TYPES = [
  "Kitchen Suppression","Sprinkler Inspection","Fire Extinguisher",
  "Backflow Testing","Alarm Inspection","Hood Cleaning","Emergency Lighting",
];

const INTERVALS = ["monthly","quarterly","biannual","annual","custom"] as const;
type IntervalType = typeof INTERVALS[number];

const INTERVAL_LABELS: Record<string, string> = {
  monthly:   "Monthly",
  quarterly: "Quarterly (3 mo)",
  biannual:  "Every 6 months",
  "6months": "Every 6 months",
  annual:    "Annual",
  "1year":   "Annual",
  custom:    "Custom",
};

// NFPA compliance references shown as info badges
const NFPA_REFS: Record<string, string> = {
  suppression:        "NFPA 17A",
  "kitchen suppression": "NFPA 17A",
  "hood suppression": "NFPA 17A",
  extinguisher:       "NFPA 10",
  "fire extinguisher":"NFPA 10",
  sprinkler:          "NFPA 25",
  alarm:              "NFPA 72",
  "fire alarm":       "NFPA 72",
  backflow:           "State/Local",
  "hood cleaning":    "NFPA 96",
  "emergency lighting":"NFPA 101",
  "exit light":       "NFPA 101",
  standpipe:          "NFPA 25",
  "clean agent":      "NFPA 2001",
};

function getNfpaRef(serviceType: string): string | null {
  const lower = serviceType.toLowerCase();
  for (const [key, ref] of Object.entries(NFPA_REFS)) {
    if (lower.includes(key)) return ref;
  }
  return null;
}

const EMPTY_FORM = {
  customerId:       "",
  customerName:     "",
  isNewCustomer:    false,
  address:          "",
  locationId:       undefined as string | undefined,
  employeeId:       "",
  serviceType:      "",
  intervalType:     "annual" as IntervalType,
  customDays:       "",
  startDate:        "",
  revenue:          0,
  notes:            "",
  autoSchedule:     true,
  promptDaysBefore: 14,
};

export function RecurringJobsPage() {
  const { user } = useAuth();
  const isManager = user?.role === "manager";
  const schedules  = (useQuery(api.recurringSchedules.list) ?? []) as ConvexRecurringSchedule[];
  const dueSoon    = (useQuery(api.recurringSchedules.dueSoon, { days: 30 }) ?? []) as any[];
  const orgId = user?.organizationId as any;
  const customers  = (useQuery(api.customers.list, { organizationId: orgId }) ?? []) as ConvexCustomer[];
  const employees  = (useQuery(api.employees.list, { organizationId: orgId }) ?? []) as ConvexEmployee[];
  const rawSvcTypes = (useQuery(api.serviceTypes.listActive) ?? []) as any[];
  const SERVICE_TYPES = rawSvcTypes.length > 0 ? rawSvcTypes.map((s: any) => s.label) : FALLBACK_SERVICE_TYPES;

  const [showForm, setShowForm]     = useState(false);
  const [form, setForm]             = useState(EMPTY_FORM);
  const [filterStatus, setFilterStatus] = useState<"all"|"active"|"paused">("all");
  const [dismissedAlerts, setDismissedAlerts] = useState<Set<string>>(new Set());

  const locations = (useQuery(
    api.customers.listLocations,
    form.customerId ? { customerId: form.customerId as Id<"customers"> } : "skip",
  ) ?? []) as any[];

  const create      = useMutation(api.recurringSchedules.create);
  const remove      = useMutation(api.recurringSchedules.remove);
  const pause       = useMutation(api.recurringSchedules.pause);
  const resume      = useMutation(api.recurringSchedules.resume);
  const advanceNext = useMutation(api.recurringSchedules.advanceNext);
  const quickCreate = useMutation(api.customers.quickCreate);

  function resetForm() { setForm(EMPTY_FORM); setShowForm(false); }

  function handleCustomerSelect(customer: any | null, rawName: string) {
    if (customer) {
      setForm(f => ({ ...f, customerId: customer._id, customerName: customer.name,
        isNewCustomer: false, address: customer.address ?? "", locationId: undefined }));
    } else {
      setForm(f => ({ ...f, customerId: "", customerName: rawName,
        isNewCustomer: rawName.trim().length > 0, address: "", locationId: undefined }));
    }
  }

  useEffect(() => {
    if (form.customerId && locations.length > 0 && !form.address) {
      const primary = locations.find((l: any) => l.isPrimary) ?? locations[0];
      if (primary) setForm(f => ({ ...f, address: primary.address, locationId: primary._id }));
    }
  }, [locations.length, form.customerId]);

  // Auto-suggest NFPA interval when service type changes
  useEffect(() => {
    if (!form.serviceType) return;
    const lower = form.serviceType.toLowerCase();
    const isSupp = lower.includes("suppression") || lower.includes("hood");
    if (isSupp && form.intervalType === "annual") {
      setForm(f => ({ ...f, intervalType: "biannual" }));
      toast.info("NFPA 17A: Suppression systems require semi-annual (6-month) inspection — interval updated.");
    }
  }, [form.serviceType]);

  async function handleCreate() {
    if (!form.customerName.trim()) { toast.error("Customer is required"); return; }
    if (!form.startDate) { toast.error("Start date is required"); return; }
    if (!form.serviceType) { toast.error("Service type is required"); return; }
    try {
      let resolvedCustomerId: Id<"customers">;
      if (form.customerId) {
        resolvedCustomerId = form.customerId as Id<"customers">;
      } else {
        resolvedCustomerId = await quickCreate({ name: form.customerName.trim(), address: form.address || undefined, organizationId: orgId });
        toast.success(`New customer "${form.customerName}" created`);
      }
      await create({
        customerId:       resolvedCustomerId,
        employeeId:       form.employeeId ? form.employeeId as Id<"employees"> : undefined,
        serviceType:      form.serviceType,
        intervalType:     form.intervalType,
        customDays:       form.customDays ? Number(form.customDays) : undefined,
        startDate:        form.startDate,
        revenue:          form.revenue,
        notes:            form.notes || undefined,
        autoSchedule:     form.autoSchedule,
        promptDaysBefore: form.promptDaysBefore,
        locationAddress:  form.address || undefined,
        organizationId:   orgId,
      });
      toast.success("Recurring schedule created");
      resetForm();
    } catch (e) { toast.error(String(e)); }
  }

  const empMap      = Object.fromEntries(employees.map(e => [e._id, e.name]));
  const statusColor: Record<string,string> = {
    active:    "bg-green-100 text-green-700",
    paused:    "bg-yellow-100 text-yellow-700",
    completed: "bg-gray-100 text-gray-600",
  };

  const visibleSchedules = schedules.filter(s =>
    filterStatus === "all" ? true : s.status === filterStatus
  );

  // Alert rows: due within 30 days and not dismissed
  const alertRows = dueSoon.filter((s: any) => !dismissedAlerts.has(s._id));

  // Days-until-due color
  function dueColor(days: number) {
    if (days <= 7)  return "text-red-600 font-semibold";
    if (days <= 14) return "text-amber-600 font-semibold";
    return "text-green-700";
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <RefreshCw className="size-6" /> Recurring Schedules
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {schedules.filter(s => s.status === "active").length} active
            {dueSoon.length > 0 && (
              <span className="ml-2 inline-flex items-center gap-1 text-amber-600 font-medium">
                <Bell className="size-3.5" /> {dueSoon.length} due within 30 days
              </span>
            )}
          </p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-red-700"
        >
          <Plus className="size-4" /> New Schedule
        </button>
      </div>

      {/* ── Due-Soon Alert Banner ── */}
      {alertRows.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-amber-800 flex items-center gap-2">
              <Bell className="size-4" /> {alertRows.length} inspection{alertRows.length !== 1 ? "s" : ""} due within 30 days
            </p>
            <button
              onClick={() => setDismissedAlerts(new Set(alertRows.map((s: any) => s._id)))}
              className="text-xs text-amber-600 hover:text-amber-800 underline"
            >
              Dismiss all
            </button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {alertRows.map((s: any) => (
              <div key={s._id} className="flex items-start justify-between gap-2 bg-white dark:bg-gray-800 rounded-lg border border-amber-200 dark:border-amber-800 px-3 py-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">{s.customerName}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{s.serviceType}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <Calendar className="size-3 text-gray-400 dark:text-gray-500" />
                    <span className="text-xs text-gray-500">{s.nextOccurrence}</span>
                    <span className={`text-xs ${dueColor(s.daysUntilDue)}`}>
                      {s.daysUntilDue === 0 ? "Due today" : `${s.daysUntilDue}d`}
                    </span>
                    {s.autoSchedule && (
                      <span className="text-[10px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                        <Zap className="size-2.5" /> auto
                      </span>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => setDismissedAlerts(prev => new Set([...prev, s._id]))}
                  className="text-gray-300 hover:text-gray-500 shrink-0"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── NFPA Compliance Reference Card ── */}
      <details className="rounded-xl border bg-white dark:bg-gray-900 dark:border-gray-700">
        <summary className="px-4 py-3 cursor-pointer text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2 select-none">
          <Info className="size-4 text-blue-500" />
          NFPA Inspection Frequency Reference
          <span className="ml-auto text-xs text-gray-400 dark:text-gray-500">expand</span>
        </summary>
        <div className="px-4 pb-4 pt-1 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
          {[
            { code: "NFPA 10",   desc: "Fire Extinguisher",          freq: "Annual" },
            { code: "NFPA 17A",  desc: "Kitchen/Hood Suppression",   freq: "Every 6 months" },
            { code: "NFPA 25",   desc: "Sprinkler / Standpipe",      freq: "Annual (quarterly for wet alarm valves)" },
            { code: "NFPA 72",   desc: "Fire Alarm",                  freq: "Annual" },
            { code: "NFPA 96",   desc: "Hood Cleaning",               freq: "Quarterly (high-vol) / Semi-annual" },
            { code: "NFPA 101",  desc: "Emergency / Exit Lighting",   freq: "Annual" },
            { code: "NFPA 2001", desc: "Clean Agent Systems",         freq: "Every 6 months" },
            { code: "State/Local",desc: "Backflow Prevention",        freq: "Annual" },
          ].map(r => (
            <div key={r.code} className="rounded-lg bg-gray-50 dark:bg-gray-800 border dark:border-gray-700 p-2.5 space-y-0.5">
              <p className="font-semibold text-blue-700 dark:text-blue-400">{r.code}</p>
              <p className="text-gray-700 dark:text-gray-300">{r.desc}</p>
              <p className="text-gray-500 dark:text-gray-400 italic">{r.freq}</p>
            </div>
          ))}
        </div>
      </details>

      {/* ── Filter + Table ── */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border dark:border-gray-700 overflow-hidden">
        {/* Filter row */}
        <div className="px-4 py-2.5 border-b dark:border-gray-700 bg-gray-50 dark:bg-gray-800/60 flex items-center gap-2">
          {(["all","active","paused"] as const).map(s => (
            <button
              key={s}
              onClick={() => setFilterStatus(s)}
              className={`px-3 py-1 text-xs rounded-full font-medium transition-colors capitalize ${
                filterStatus === s ? "bg-primary text-primary-foreground" : "hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400"
              }`}
            >
              {s}
            </button>
          ))}
          <span className="ml-auto text-xs text-gray-400 dark:text-gray-500">{visibleSchedules.length} schedule{visibleSchedules.length !== 1 ? "s" : ""}</span>
        </div>

        <table className="w-full text-sm">
          <thead className="bg-gray-50 dark:bg-gray-800/60 text-xs text-gray-500 dark:text-gray-400 uppercase">
            <tr>
              <th className="px-4 py-3 text-left">Customer</th>
              <th className="px-4 py-3 text-left">Service</th>
              <th className="px-4 py-3 text-left">Interval</th>
              <th className="px-4 py-3 text-left">Next Due</th>
              <th className="px-4 py-3 text-left">Technician</th>
              {isManager && <th className="px-4 py-3 text-right">Revenue</th>}
              <th className="px-4 py-3 text-center">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y">
            {visibleSchedules.map(s => {
              const nfpaRef = getNfpaRef(s.serviceType);
              const today   = new Date().toISOString().slice(0, 10);
              const daysUntil = Math.ceil(
                (new Date((s as any).nextOccurrence + "T12:00:00").getTime() - Date.now()) / 86400000
              );
              const isDue   = (s as any).nextOccurrence <= today;
              const isSoon  = daysUntil <= 30 && !isDue;
              return (
                <tr key={s._id} className={`hover:bg-gray-50 dark:hover:bg-gray-800/40 divide-y dark:divide-gray-800 ${isDue ? "bg-red-50/40 dark:bg-red-900/10" : isSoon ? "bg-amber-50/30 dark:bg-amber-900/10" : ""}`}>
                  <td className="px-4 py-3 font-medium">
                    <div>{(s as any).customerName ?? "—"}</div>
                    {(s as any).locationAddress && (
                      <div className="text-xs text-gray-400 dark:text-gray-500 truncate max-w-[180px]">{(s as any).locationAddress}</div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-400">
                    <div className="flex items-center gap-1.5">
                      {s.serviceType}
                      {nfpaRef && (
                        <span className="text-[10px] bg-blue-50 text-blue-600 border border-blue-200 px-1.5 py-0.5 rounded-full font-medium">
                          {nfpaRef}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-400">
                    <div>{INTERVAL_LABELS[s.intervalType] ?? s.intervalType}{s.customDays ? ` (${s.customDays}d)` : ""}</div>
                    <div className="flex gap-1 mt-0.5">
                      {(s as any).autoSchedule && (
                        <span className="text-[10px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                          <Zap className="size-2.5" /> auto-schedule
                        </span>
                      )}
                      {(s as any).promptDaysBefore && (
                        <span className="text-[10px] bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                          <Bell className="size-2.5" /> {(s as any).promptDaysBefore}d notice
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className={isDue ? "text-red-600 font-semibold" : isSoon ? "text-amber-600 font-medium" : "text-gray-600"}>
                      {(s as any).nextOccurrence}
                    </div>
                    {isDue && <div className="text-xs text-red-500 font-medium">OVERDUE</div>}
                    {isSoon && <div className="text-xs text-amber-500">{daysUntil}d away</div>}
                  </td>
                  <td className="px-4 py-3 text-gray-500 dark:text-gray-400">
                    {s.employeeId ? empMap[s.employeeId as string] ?? "—" : "Unassigned"}
                  </td>
                  {isManager && <td className="px-4 py-3 text-right">{formatCurrency(s.revenue)}</td>}
                  <td className="px-4 py-3 text-center">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColor[s.status] ?? ""}`}>
                      {s.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <div className="flex items-center justify-center gap-1">
                      {isDue && (
                        <button
                          onClick={async () => { await advanceNext({ id: s._id }); toast.success("Advanced to next cycle"); }}
                          title="Mark done — advance to next cycle"
                          className="text-gray-400 hover:text-blue-500"
                        >
                          <RefreshCw className="size-4" />
                        </button>
                      )}
                      {s.status === "active"
                        ? <button onClick={() => pause({ id: s._id })} title="Pause" className="text-gray-400 hover:text-amber-500"><Pause className="size-4" /></button>
                        : <button onClick={() => resume({ id: s._id })} title="Resume" className="text-gray-400 hover:text-green-500"><Play className="size-4" /></button>}
                      <button
                        onClick={() => { if (confirm("Delete this recurring schedule?")) remove({ id: s._id }); }}
                        className="text-gray-400 hover:text-red-500"
                      >
                        <X className="size-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {visibleSchedules.length === 0 && (
              <tr><td colSpan={8} className="px-4 py-12 text-center text-gray-400">No recurring schedules</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* ── New Schedule Modal ── */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">New Recurring Schedule</h2>
              <button onClick={resetForm} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"><X className="size-5" /></button>
            </div>

            {/* Customer */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                Customer *
                {form.isNewCustomer && (
                  <span className="ml-2 text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full font-medium">New</span>
                )}
              </label>
              <CustomerCombobox
                customers={customers as any[]}
                value={form.customerId}
                inputValue={form.customerName}
                onSelect={handleCustomerSelect}
              />
            </div>

            {/* Address */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">Job Address / Location</label>
              <AddressAutocomplete
                value={form.address}
                onChange={(addr, locId) => setForm(f => ({ ...f, address: addr, locationId: locId }))}
                savedLocations={locations}
                placeholder="Select saved location or type address…"
              />
            </div>

            {/* Service Type */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">Service Type *</label>
              <select
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 dark:bg-gray-800 dark:border-gray-700 dark:text-gray-100"
                value={form.serviceType}
                onChange={e => setForm(f => ({ ...f, serviceType: e.target.value }))}
              >
                <option value="">Select service type…</option>
                {SERVICE_TYPES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
              {form.serviceType && getNfpaRef(form.serviceType) && (
                <p className="text-xs text-blue-600 flex items-center gap-1">
                  <Info className="size-3" />
                  {getNfpaRef(form.serviceType)} — interval auto-adjusted per code
                </p>
              )}
            </div>

            {/* Interval + Start Date */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">Interval</label>
                <select
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 dark:bg-gray-800 dark:border-gray-700 dark:text-gray-100"
                  value={form.intervalType}
                  onChange={e => setForm(f => ({ ...f, intervalType: e.target.value as IntervalType }))}
                >
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly (3 months)</option>
                  <option value="biannual">Every 6 months</option>
                  <option value="annual">Annual</option>
                  <option value="custom">Custom</option>
                </select>
              </div>
              {form.intervalType === "custom" ? (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">Every (days)</label>
                  <input
                    type="number" min="1"
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 dark:bg-gray-800 dark:border-gray-700 dark:text-gray-100"
                    value={form.customDays}
                    onChange={e => setForm(f => ({ ...f, customDays: e.target.value }))}
                  />
                </div>
              ) : (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">Start Date *</label>
                  <input
                    type="date"
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 dark:bg-gray-800 dark:border-gray-700 dark:text-gray-100"
                    value={form.startDate}
                    onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))}
                  />
                </div>
              )}
            </div>
            {form.intervalType === "custom" && (
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">Start Date *</label>
                <input
                  type="date"
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 dark:bg-gray-800 dark:border-gray-700 dark:text-gray-100"
                  value={form.startDate}
                  onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))}
                />
              </div>
            )}

            {/* Technician + Revenue */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">Technician</label>
                <select
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 dark:bg-gray-800 dark:border-gray-700 dark:text-gray-100"
                  value={form.employeeId}
                  onChange={e => setForm(f => ({ ...f, employeeId: e.target.value }))}
                >
                  <option value="">Unassigned</option>
                  {employees.filter((e: any) => (e as any).isActive).map(e => (
                    <option key={e._id} value={e._id}>{e.name}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">Revenue ($)</label>
                <input
                  type="number" min="0"
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 dark:bg-gray-800 dark:border-gray-700 dark:text-gray-100"
                  value={form.revenue}
                  onChange={e => setForm(f => ({ ...f, revenue: Number(e.target.value) }))}
                />
              </div>
            </div>

            {/* Auto-schedule + Prompt */}
            <div className="rounded-lg border dark:border-gray-700 bg-gray-50 dark:bg-gray-800/60 p-3 space-y-3">
              <p className="text-xs font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                <Zap className="size-3.5 text-blue-500" /> Scheduling Behavior
              </p>
              <label className="flex items-center gap-2 text-xs cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={form.autoSchedule}
                  onChange={e => setForm(f => ({ ...f, autoSchedule: e.target.checked }))}
                  className="accent-blue-600 size-3.5"
                />
                <span className="text-gray-700 dark:text-gray-300">
                  <span className="font-medium">Auto-schedule</span> — create a job automatically when the next occurrence is reached
                </span>
              </label>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                  Prompt {form.promptDaysBefore} days before due date
                </label>
                <input
                  type="range" min="3" max="60" step="1"
                  value={form.promptDaysBefore}
                  onChange={e => setForm(f => ({ ...f, promptDaysBefore: Number(e.target.value) }))}
                  className="w-full accent-red-600"
                />
                <div className="flex justify-between text-[10px] text-gray-400 dark:text-gray-500">
                  <span>3 days</span><span>30 days</span><span>60 days</span>
                </div>
              </div>
            </div>

            {/* Notes */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">Notes</label>
              <input
                type="text"
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 dark:bg-gray-800 dark:border-gray-700 dark:text-gray-100 dark:placeholder-gray-500"
                placeholder="Optional notes…"
                value={form.notes}
                onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
              />
            </div>

            <div className="flex gap-2 pt-1">
              <button onClick={handleCreate} className="flex-1 bg-red-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-red-700">
                Create Schedule
              </button>
              <button onClick={resetForm} className="flex-1 border dark:border-gray-700 py-2 rounded-lg text-sm hover:bg-gray-50 dark:hover:bg-gray-800 dark:text-gray-300">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
