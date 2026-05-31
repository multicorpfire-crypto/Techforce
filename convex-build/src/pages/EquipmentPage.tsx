import { useState, useMemo } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  Wrench, Search, Filter, AlertTriangle, CheckCircle2,
  Clock, Flame, Plus, X, ChevronDown, Building2,
  CalendarDays, ShieldAlert, Package,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

type Equip = {
  _id: Id<"equipment">;
  customerId: Id<"customers">;
  customerName?: string;
  locationName?: string;
  locationAddress?: string;
  equipmentType: string;
  agentType?: string;
  size?: string;
  pressureType?: string;
  manufacturer?: string;
  modelNumber?: string;
  serialNumber?: string;
  manufactureDate?: string;
  lastInspectionDate?: string;
  nextInspectionDue?: string;
  last6YearService?: string;
  lastHydroTest?: string;
  condition?: string;
  floorLocationDetail?: string;
  barcode?: string;
  notes?: string;
  sfEquipmentId?: string;
};

function StatusBadge({ item }: { item: Equip }) {
  const today = new Date().toISOString().slice(0, 10);
  const in30 = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  const due = item.nextInspectionDue;

  if (item.condition === "Condemned")
    return <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400"><ShieldAlert className="size-3" /> Condemned</span>;
  if (due && due < today)
    return <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400"><AlertTriangle className="size-3" /> Overdue</span>;
  if (due && due <= in30)
    return <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400"><Clock className="size-3" /> Due Soon</span>;
  return <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400"><CheckCircle2 className="size-3" /> Current</span>;
}

function formatDate(d?: string) {
  if (!d) return "—";
  try { return new Date(d + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); }
  catch { return d; }
}

export function EquipmentPage() {
  const { user } = useAuth();
  const orgId = user?.organizationId as Id<"organizations"> | undefined;

  const allEquipment = (useQuery(api.equipment.list, { organizationId: orgId }) ?? []) as Equip[];
  const customers = (useQuery(api.customers.list, { organizationId: orgId }) ?? []) as any[];
  const stats = useQuery(api.equipment.getStats, { organizationId: orgId }) as any;
  const removeEquipment = useMutation(api.equipment.remove);

  const [search, setSearch] = useState("");
  const [filterCondition, setFilterCondition] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [selectedCustomer, setSelectedCustomer] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);
  const in30  = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

  const filtered = useMemo(() => {
    let list = allEquipment;
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(e =>
        (e.customerName ?? "").toLowerCase().includes(q) ||
        (e.locationName ?? "").toLowerCase().includes(q) ||
        (e.serialNumber ?? "").toLowerCase().includes(q) ||
        (e.barcode ?? "").toLowerCase().includes(q) ||
        (e.manufacturer ?? "").toLowerCase().includes(q) ||
        (e.modelNumber ?? "").toLowerCase().includes(q) ||
        (e.equipmentType ?? "").toLowerCase().includes(q)
      );
    }
    if (selectedCustomer) list = list.filter(e => String(e.customerId) === selectedCustomer);
    if (filterCondition !== "all") list = list.filter(e => (e.condition ?? "").toLowerCase() === filterCondition.toLowerCase());
    if (filterStatus === "overdue") list = list.filter(e => e.nextInspectionDue && e.nextInspectionDue < today);
    else if (filterStatus === "due_soon") list = list.filter(e => e.nextInspectionDue && e.nextInspectionDue >= today && e.nextInspectionDue <= in30);
    else if (filterStatus === "current") list = list.filter(e => !e.nextInspectionDue || e.nextInspectionDue > in30);
    return list;
  }, [allEquipment, search, selectedCustomer, filterCondition, filterStatus, today, in30]);

  async function handleDelete(id: Id<"equipment">) {
    try {
      await removeEquipment({ id });
      toast.success("Equipment removed");
      setConfirmDelete(null);
    } catch (e) {
      toast.error(String(e));
    }
  }

  const uniqueCustomers = [...new Map(allEquipment.map(e => [String(e.customerId), { id: String(e.customerId), name: e.customerName ?? "Unknown" }])).values()];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Wrench className="size-6 text-orange-500" /> Equipment Tracker
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Fire extinguisher tracking, inspection schedules &amp; service history
          </p>
        </div>
      </div>

      {/* KPI tiles */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: "Total Units",  value: stats.total,     color: "bg-blue-50 dark:bg-blue-950/30",    text: "text-blue-700 dark:text-blue-300" },
            { label: "Overdue",      value: stats.overdue,   color: "bg-red-50 dark:bg-red-950/30",     text: "text-red-700 dark:text-red-300", icon: <AlertTriangle className="size-4 text-red-500" /> },
            { label: "Due ≤ 30 Days",value: stats.dueSoon,   color: "bg-amber-50 dark:bg-amber-950/30", text: "text-amber-700 dark:text-amber-300", icon: <Clock className="size-4 text-amber-500" /> },
            { label: "Condemned",    value: stats.condemned,  color: "bg-rose-50 dark:bg-rose-950/30",   text: "text-rose-700 dark:text-rose-300", icon: <ShieldAlert className="size-4 text-rose-500" /> },
            { label: "Fair / Worn",  value: stats.fair,       color: "bg-orange-50 dark:bg-orange-950/30",text: "text-orange-700 dark:text-orange-300" },
            { label: "Good / Exc.",  value: stats.good,       color: "bg-emerald-50 dark:bg-emerald-950/30",text: "text-emerald-700 dark:text-emerald-300", icon: <CheckCircle2 className="size-4 text-emerald-500" /> },
          ].map(({ label, value, color, text, icon }) => (
            <div key={label} className={`${color} rounded-xl p-4`}>
              <div className="flex items-center justify-between mb-1">
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400">{label}</p>
                {icon}
              </div>
              <p className={`text-2xl font-bold ${text}`}>{value ?? "—"}</p>
            </div>
          ))}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-52">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-gray-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by customer, serial, barcode…"
            className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
          />
        </div>

        <select
          value={selectedCustomer}
          onChange={e => setSelectedCustomer(e.target.value)}
          className="text-sm border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300"
        >
          <option value="">All Customers</option>
          {uniqueCustomers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>

        <select
          value={filterStatus}
          onChange={e => setFilterStatus(e.target.value)}
          className="text-sm border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300"
        >
          <option value="all">All Statuses</option>
          <option value="overdue">Overdue</option>
          <option value="due_soon">Due ≤ 30 Days</option>
          <option value="current">Current</option>
        </select>

        <select
          value={filterCondition}
          onChange={e => setFilterCondition(e.target.value)}
          className="text-sm border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300"
        >
          <option value="all">All Conditions</option>
          <option value="Excellent">Excellent</option>
          <option value="Good">Good</option>
          <option value="Fair">Fair</option>
          <option value="Poor">Poor</option>
          <option value="Condemned">Condemned</option>
        </select>

        {(search || selectedCustomer || filterStatus !== "all" || filterCondition !== "all") && (
          <button
            onClick={() => { setSearch(""); setSelectedCustomer(""); setFilterStatus("all"); setFilterCondition("all"); }}
            className="text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 flex items-center gap-1"
          >
            <X className="size-3.5" /> Clear
          </button>
        )}

        <span className="ml-auto text-sm text-gray-500 dark:text-gray-400">{filtered.length} units</span>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <div className="text-center py-16 text-gray-400 dark:text-gray-600">
          <Package className="size-12 mx-auto mb-3 opacity-30" />
          <p className="font-medium">No equipment found</p>
          <p className="text-sm mt-1">Import equipment data from the Data Management page.</p>
        </div>
      ) : (
        <div className="rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden bg-white dark:bg-gray-900">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-800 text-xs text-gray-500 dark:text-gray-400 uppercase border-b border-gray-200 dark:border-gray-700">
              <tr>
                <th className="px-4 py-3 text-left">Customer / Location</th>
                <th className="px-4 py-3 text-left">Type / Agent</th>
                <th className="px-4 py-3 text-left">Serial / Barcode</th>
                <th className="px-4 py-3 text-left">Last Inspected</th>
                <th className="px-4 py-3 text-left">Next Due</th>
                <th className="px-4 py-3 text-left">Condition</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {filtered.map(item => (
                <>
                  <tr
                    key={item._id}
                    className={`hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer transition-colors ${expandedId === item._id ? "bg-orange-50/40 dark:bg-orange-950/10" : ""}`}
                    onClick={() => setExpandedId(expandedId === item._id ? null : item._id)}
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-900 dark:text-white">{item.customerName ?? "Unknown"}</p>
                      {item.locationName && <p className="text-xs text-gray-500 dark:text-gray-400">{item.locationName}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-gray-800 dark:text-gray-200">{item.equipmentType}</p>
                      {item.agentType && <p className="text-xs text-gray-500 dark:text-gray-400">{item.agentType}{item.size ? ` · ${item.size}` : ""}</p>}
                    </td>
                    <td className="px-4 py-3">
                      {item.serialNumber && <p className="font-mono text-xs text-gray-700 dark:text-gray-300">S/N: {item.serialNumber}</p>}
                      {item.barcode && <p className="font-mono text-xs text-gray-500 dark:text-gray-400">BC: {item.barcode}</p>}
                    </td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{formatDate(item.lastInspectionDate)}</td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-400">
                      <span className={item.nextInspectionDue && item.nextInspectionDue < today ? "text-red-600 dark:text-red-400 font-semibold" : ""}>
                        {formatDate(item.nextInspectionDue)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-gray-600 dark:text-gray-400">{item.condition ?? "—"}</span>
                    </td>
                    <td className="px-4 py-3"><StatusBadge item={item} /></td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1" onClick={e => e.stopPropagation()}>
                        <button
                          onClick={() => setExpandedId(expandedId === item._id ? null : item._id)}
                          className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400"
                          title="View details"
                        >
                          <ChevronDown className={`size-4 transition-transform ${expandedId === item._id ? "rotate-180" : ""}`} />
                        </button>
                        {confirmDelete === item._id ? (
                          <div className="flex items-center gap-1 text-xs">
                            <button onClick={() => handleDelete(item._id)} className="px-2 py-1 rounded bg-red-600 text-white hover:bg-red-700">Yes</button>
                            <button onClick={() => setConfirmDelete(null)} className="px-2 py-1 rounded border hover:bg-gray-50 dark:hover:bg-gray-800">No</button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setConfirmDelete(item._id)}
                            className="p-1.5 rounded hover:bg-red-50 dark:hover:bg-red-950/30 text-gray-400 dark:text-gray-500 hover:text-red-600 dark:hover:text-red-400"
                            title="Delete"
                          >
                            <X className="size-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                  {expandedId === item._id && (
                    <tr key={`${item._id}-detail`} className="bg-orange-50/30 dark:bg-orange-950/10">
                      <td colSpan={8} className="px-6 py-4">
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 text-xs">
                          {[
                            ["Equipment ID", item.sfEquipmentId],
                            ["Manufacturer", item.manufacturer],
                            ["Model Number", item.modelNumber],
                            ["Pressure Type", item.pressureType],
                            ["Manufacture Date", formatDate(item.manufactureDate)],
                            ["Last 6-Year Service", formatDate(item.last6YearService)],
                            ["Last Hydro Test", formatDate(item.lastHydroTest)],
                            ["Floor / Location", item.floorLocationDetail],
                            ["Location Address", item.locationAddress],
                            ["Barcode", item.barcode],
                            ["Notes", item.notes],
                          ].filter(([, v]) => v).map(([label, value]) => (
                            <div key={String(label)}>
                              <p className="text-gray-500 dark:text-gray-400 font-medium mb-0.5">{label}</p>
                              <p className="text-gray-800 dark:text-gray-200">{value}</p>
                            </div>
                          ))}
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
