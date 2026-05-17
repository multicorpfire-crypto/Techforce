import { useState, useEffect } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { ConvexRecurringSchedule, ConvexCustomer, ConvexEmployee } from "@/lib/convex-types";
import { RefreshCw, Plus, X, Pause, Play } from "lucide-react";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/utils";
import { CustomerCombobox } from "@/components/CustomerCombobox";
import { AddressAutocomplete } from "@/components/AddressAutocomplete";

const FALLBACK_SERVICE_TYPES = ["Kitchen Suppression","Sprinkler Inspection","Fire Extinguisher","Backflow Testing","Alarm Inspection"];
const INTERVALS = ["monthly","quarterly","biannual","annual","custom"] as const;
type IntervalType = typeof INTERVALS[number];

const EMPTY_FORM = {
  customerId: "",
  customerName: "",
  isNewCustomer: false,
  address: "",
  locationId: undefined as string | undefined,
  employeeId: "",
  serviceType: "",
  intervalType: "quarterly" as IntervalType,
  customDays: "",
  startDate: "",
  revenue: 0,
  notes: "",
};

export function RecurringJobsPage() {
  const schedules = (useQuery(api.recurringSchedules.list) ?? []) as ConvexRecurringSchedule[];
  const customers = (useQuery(api.customers.list) ?? []) as ConvexCustomer[];
  const employees = (useQuery(api.employees.list) ?? []) as ConvexEmployee[];
  const rawSvcTypes = (useQuery(api.serviceTypes.listActive) ?? []) as any[];
  const SERVICE_TYPES = rawSvcTypes.length > 0 ? rawSvcTypes.map((s: any) => s.label) : FALLBACK_SERVICE_TYPES;

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const locations = (useQuery(
    api.customers.listLocations,
    form.customerId ? { customerId: form.customerId as Id<"customers"> } : "skip",
  ) ?? []) as any[];

  const create  = useMutation(api.recurringSchedules.create);
  const remove  = useMutation(api.recurringSchedules.remove);
  const pause   = useMutation(api.recurringSchedules.pause);
  const resume  = useMutation(api.recurringSchedules.resume);
  const quickCreate = useMutation(api.customers.quickCreate);

  function resetForm() {
    setForm(EMPTY_FORM);
    setShowForm(false);
  }

  function handleCustomerSelect(customer: any | null, rawName: string) {
    if (customer) {
      setForm(f => ({
        ...f,
        customerId: customer._id,
        customerName: customer.name,
        isNewCustomer: false,
        address: customer.address ?? "",
        locationId: undefined,
      }));
    } else {
      setForm(f => ({
        ...f,
        customerId: "",
        customerName: rawName,
        isNewCustomer: rawName.trim().length > 0,
        address: "",
        locationId: undefined,
      }));
    }
  }

  useEffect(() => {
    if (form.customerId && locations.length > 0 && !form.address) {
      const primary = locations.find((l: any) => l.isPrimary) ?? locations[0];
      if (primary) setForm(f => ({ ...f, address: primary.address, locationId: primary._id }));
    }
  }, [locations.length, form.customerId]);

  async function handleCreate() {
    if (!form.customerName.trim()) { toast.error("Customer is required"); return; }
    if (!form.startDate) { toast.error("Start date is required"); return; }
    if (!form.serviceType) { toast.error("Service type is required"); return; }
    try {
      let resolvedCustomerId: Id<"customers">;
      if (form.customerId) {
        resolvedCustomerId = form.customerId as Id<"customers">;
      } else {
        resolvedCustomerId = await quickCreate({ name: form.customerName.trim(), address: form.address || undefined });
        toast.success(`New customer "${form.customerName}" created`);
      }
      await create({
        customerId: resolvedCustomerId,
        employeeId: form.employeeId ? form.employeeId as Id<"employees"> : undefined,
        serviceType: form.serviceType,
        intervalType: form.intervalType,
        customDays: form.customDays ? Number(form.customDays) : undefined,
        startDate: form.startDate,
        revenue: form.revenue,
        notes: form.notes || undefined,
      });
      toast.success("Schedule created");
      resetForm();
    } catch (e) { toast.error(String(e)); }
  }

  const custMap = Object.fromEntries(customers.map(c => [c._id, c.name]));
  const empMap  = Object.fromEntries(employees.map(e => [e._id, e.name]));
  const statusColor: Record<string,string> = {
    active: "bg-green-100 text-green-700",
    paused: "bg-yellow-100 text-yellow-700",
    completed: "bg-gray-100 text-gray-600",
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <RefreshCw className="size-6" /> Recurring Schedules
          </h1>
          <p className="text-sm text-gray-500">{schedules.filter(s => s.status === "active").length} active</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-red-700"
        >
          <Plus className="size-4" /> New Schedule
        </button>
      </div>

      <div className="bg-white rounded-xl border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-xs text-gray-500 uppercase">
            <tr>
              <th className="px-4 py-3 text-left">Customer</th>
              <th className="px-4 py-3 text-left">Service</th>
              <th className="px-4 py-3 text-left">Interval</th>
              <th className="px-4 py-3 text-left">Next</th>
              <th className="px-4 py-3 text-left">Technician</th>
              <th className="px-4 py-3 text-right">Revenue</th>
              <th className="px-4 py-3 text-center">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y">
            {schedules.map(s => (
              <tr key={s._id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-medium">{custMap[s.customerId] ?? "—"}</td>
                <td className="px-4 py-3 text-gray-600">{s.serviceType}</td>
                <td className="px-4 py-3 capitalize text-gray-600">{s.intervalType}{s.customDays ? ` (${s.customDays}d)` : ""}</td>
                <td className="px-4 py-3 text-gray-600">{s.nextOccurrence}</td>
                <td className="px-4 py-3 text-gray-500">{s.employeeId ? empMap[s.employeeId] ?? "—" : "Unassigned"}</td>
                <td className="px-4 py-3 text-right">{formatCurrency(s.revenue)}</td>
                <td className="px-4 py-3 text-center">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColor[s.status] ?? ""}`}>
                    {s.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-center">
                  <div className="flex items-center justify-center gap-1">
                    {s.status === "active"
                      ? <button onClick={() => pause({ id: s._id })} className="text-gray-400 hover:text-amber-500"><Pause className="size-4" /></button>
                      : <button onClick={() => resume({ id: s._id })} className="text-gray-400 hover:text-green-500"><Play className="size-4" /></button>}
                    <button
                      onClick={() => { if (confirm("Delete schedule?")) remove({ id: s._id }); }}
                      className="text-gray-400 hover:text-red-500"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {schedules.length === 0 && (
              <tr><td colSpan={8} className="px-4 py-12 text-center text-gray-400">No recurring schedules</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* New Schedule Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">New Recurring Schedule</h2>
              <button onClick={resetForm}><X className="size-5" /></button>
            </div>

            {/* Customer */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-gray-700">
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
              <label className="text-xs font-semibold text-gray-700">Job Address / Location</label>
              <AddressAutocomplete
                value={form.address}
                onChange={(addr, locId) => setForm(f => ({ ...f, address: addr, locationId: locId }))}
                savedLocations={locations}
                placeholder="Select saved location or type address…"
              />
            </div>

            {/* Service Type */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-gray-700">Service Type *</label>
              <select
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                value={form.serviceType}
                onChange={e => setForm(f => ({ ...f, serviceType: e.target.value }))}
              >
                <option value="">Select service type…</option>
                {SERVICE_TYPES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>

            {/* Interval + Start Date */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-700">Interval</label>
                <select
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                  value={form.intervalType}
                  onChange={e => setForm(f => ({ ...f, intervalType: e.target.value as IntervalType }))}
                >
                  {INTERVALS.map(i => <option key={i} value={i}>{i}</option>)}
                </select>
              </div>
              {form.intervalType === "custom" ? (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-gray-700">Every (days)</label>
                  <input
                    type="number" min="1"
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                    value={form.customDays}
                    onChange={e => setForm(f => ({ ...f, customDays: e.target.value }))}
                  />
                </div>
              ) : (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-gray-700">Start Date *</label>
                  <input
                    type="date"
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                    value={form.startDate}
                    onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))}
                  />
                </div>
              )}
            </div>
            {form.intervalType === "custom" && (
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-700">Start Date *</label>
                <input
                  type="date"
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                  value={form.startDate}
                  onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))}
                />
              </div>
            )}

            {/* Technician + Revenue */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-700">Technician</label>
                <select
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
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
                <label className="text-xs font-semibold text-gray-700">Revenue ($)</label>
                <input
                  type="number" min="0"
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                  value={form.revenue}
                  onChange={e => setForm(f => ({ ...f, revenue: Number(e.target.value) }))}
                />
              </div>
            </div>

            {/* Notes */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-gray-700">Notes</label>
              <input
                type="text"
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                placeholder="Optional notes…"
                value={form.notes}
                onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
              />
            </div>

            <div className="flex gap-2 pt-1">
              <button onClick={handleCreate} className="flex-1 bg-red-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-red-700">
                Create Schedule
              </button>
              <button onClick={resetForm} className="flex-1 border py-2 rounded-lg text-sm hover:bg-gray-50">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
