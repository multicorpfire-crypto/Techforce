import { useState, useEffect } from "react";
import { useQuery, useMutation } from "convex/react";
import { JobSearchBar, applyJobSearch, type JobSearchCriteria } from "@/components/JobSearchBar";
import { AddJobDialog } from "@/components/AddJobDialog";
import { AddressAutocomplete } from "@/components/AddressAutocomplete";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  Briefcase, Filter, MapPin, Plus, X, Edit2, Search,
  ChevronDown, ChevronUp, Calendar, User, DollarSign, AlertCircle, Phone, Users,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { statusColor, formatCurrency } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { EmptyState } from "@/components/EmptyState";

const STATUSES = [
  "pending","in_progress","completed","return","reschedule","will_return",
  "emergency","drop_off","private_job",
];
const STATUS_LABELS: Record<string,string> = {
  pending: "Pending", in_progress: "In Progress", completed: "Completed",
  return: "Return Visit", reschedule: "Reschedule", will_return: "Will Return",
  emergency: "Emergency", drop_off: "Drop Off", private_job: "Private Job",
};
const SERVICE_TYPES = [
  "extinguisher_inspection","sprinkler_test","hood_suppression","exit_light_check",
  "fire_alarm_test","standpipe_test","kitchen_suppression","other",
];

const EMPTY_FORM = {
  customerId: "" as string,
  locationId: "" as string,
  locationName: "" as string,
  jobName: "" as string,
  serviceType: "",
  scheduledDate: "",
  scheduledTime: "09:00",
  priority: "medium",
  revenue: 0,
  notes: "",
  employeeId: "" as string,
  address: "" as string,
};

function jobDisplayName(job: any): string {
  if (job.jobName?.trim()) return job.jobName.trim();
  // Fall back to street address only (first segment before comma)
  const addr = job.locationAddress || job.locationName || "";
  if (addr) {
    const parts = addr.split(" — ");
    const street = parts[parts.length - 1].split(",")[0].trim();
    if (street) return street;
  }
  return job.serviceType?.replace(/_/g, " ") ?? "—";
}

// ── Edit Job Modal ────────────────────────────────────────────────────────────
function EditJobModal({
  job, employees, open, onClose, isManager,
}: {
  job: any; employees: any[]; open: boolean; onClose: () => void; isManager: boolean;
}) {
  const updateJob = useMutation(api.jobs.update);
  const dynSt = (useQuery(api.jobStatuses.list) ?? []) as Array<{ key: string; label: string }>;
  const allStOpts = dynSt.length > 0 ? dynSt.map(s => s.key) : STATUSES;
  function lblSt(k: string) { return dynSt.find(s => s.key === k)?.label ?? STATUS_LABELS[k] ?? k.replace(/_/g, " "); }
  const _editSvcTypes = (useQuery(api.serviceTypes.listActive) ?? []) as any[];
  const dynamicServiceTypes = _editSvcTypes.length > 0 ? _editSvcTypes.map((s: any) => s.label) : SERVICE_TYPES;
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && job) {
      setForm({
        customerId: job.customerId ?? "",
        locationId: job.locationId ?? "",
        locationName: job.locationName ?? "",
        jobName: job.jobName ?? "",
        serviceType: job.serviceType ?? "",
        scheduledDate: job.scheduledDate ?? "",
        scheduledTime: job.scheduledTime ?? "09:00",
        priority: job.priority ?? "medium",
        revenue: job.revenue ?? 0,
        notes: job.notes ?? "",
        employeeId: job.employeeId ?? "",
        address: job.locationName ?? "",
      });
    }
  }, [open, job]);

  if (!open || !job) return null;

  async function handleSave() {
    setSaving(true);
    try {
      await updateJob({
        id: job._id as Id<"jobs">,
        jobName: form.jobName.trim() || undefined,
        locationName: form.address.trim() || undefined,
        serviceType: form.serviceType || undefined,
        scheduledDate: form.scheduledDate || undefined,
        scheduledTime: form.scheduledTime || undefined,
        priority: form.priority || undefined,
        ...(isManager ? { revenue: Number(form.revenue) } : {}),
        employeeId: (form.employeeId || undefined) as Id<"employees"> | undefined,
        status: job.status,
        notes: form.notes || undefined,
      });
      toast.success("Job updated");
      onClose();
    } catch (e) { toast.error(String(e)); }
    finally { setSaving(false); }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-bold text-lg flex items-center gap-2">
            <Edit2 className="size-4 text-red-600" /> Edit Job
          </h2>
          <button onClick={onClose}><X className="size-5 text-gray-400 hover:text-gray-700 dark:text-gray-300" /></button>
        </div>
        <div className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-1">Customer</label>
            <p className="text-sm font-medium text-gray-800 dark:text-gray-200 bg-gray-50 dark:bg-gray-800 rounded-lg px-3 py-2 border">{job.customerName}</p>
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-1">Job Name *</label>
            <input
              type="text"
              value={form.jobName}
              onChange={e => setForm(f => ({ ...f, jobName: e.target.value }))}
              placeholder="e.g. Springbrook Elementary School"
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-1">Job Address / Location</label>
            <AddressAutocomplete
              value={form.address}
              onChange={addr => setForm(f => ({ ...f, address: addr }))}
              placeholder="Type job address…"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-1">Service Type</label>
            <select value={form.serviceType} onChange={e => setForm(f => ({ ...f, serviceType: e.target.value }))}
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500">
              {dynamicServiceTypes.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-1">Date</label>
              <input type="date" value={form.scheduledDate} onChange={e => setForm(f => ({ ...f, scheduledDate: e.target.value }))}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500" />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-1">Time</label>
              <input type="time" value={form.scheduledTime} onChange={e => setForm(f => ({ ...f, scheduledTime: e.target.value }))}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-1">Status</label>
              <select value={job.status}
                onChange={async e => {
                  try { await updateJob({ id: job._id, status: e.target.value }); toast.success("Status updated"); }
                  catch (err) { toast.error(String(err)); }
                }}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500">
                {allStOpts.map(s => <option key={s} value={s}>{lblSt(s)}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-1">Priority</label>
              <select value={form.priority} onChange={e => setForm(f => ({ ...f, priority: e.target.value }))}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500">
                {["low","medium","high"].map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
          </div>
          <div className={`grid gap-3 ${isManager ? "grid-cols-2" : "grid-cols-1"}`}>
            {isManager && (
              <div>
                <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-1">Revenue ($)</label>
                <input type="number" value={form.revenue} onChange={e => setForm(f => ({ ...f, revenue: Number(e.target.value) }))}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500" />
              </div>
            )}
            <div>
              <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-1">Assigned Tech</label>
              <select value={form.employeeId} onChange={e => setForm(f => ({ ...f, employeeId: e.target.value }))}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500">
                <option value="">Unassigned</option>
                {employees.filter(e => e.isActive).map(e => <option key={e._id} value={e._id}>{e.name}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-1">Notes</label>
            <textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} rows={3}
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 resize-none" />
          </div>
        </div>
        <div className="flex gap-3 mt-6">
          <button onClick={onClose} className="flex-1 border rounded-lg py-2.5 text-sm hover:bg-gray-50 dark:hover:bg-gray-800 dark:bg-gray-800 font-medium">Cancel</button>
          <button onClick={handleSave} disabled={saving}
            className="flex-1 bg-red-600 text-white rounded-lg py-2.5 text-sm font-semibold hover:bg-red-700 disabled:opacity-50">
            {saving ? "Saving…" : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export function JobsPage() {
  const { user } = useAuth();
  const isManager = user?.role === "manager";
  const canEdit = user?.role === "manager" || user?.role === "supervisor";

  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editJob, setEditJob] = useState<any>(null);
  const [sortField, setSortField] = useState<"scheduledDate" | "customerName" | "revenue" | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const navigate = useNavigate();

  const orgId = user?.organizationId as import("@/convex/_generated/dataModel").Id<"organizations"> | undefined;
  const rawJobs    = (useQuery(api.jobs.list, { ...(statusFilter ? { status: statusFilter } : {}), organizationId: orgId }) ?? []) as any[];
  const customers  = (useQuery(api.customers.list,  { organizationId: orgId }) ?? []) as any[];
  const employees  = (useQuery(api.employees.list,  { organizationId: orgId }) ?? []) as any[];
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const updateJob  = useMutation(api.jobs.update);
  const deleteJob  = useMutation(api.jobs.remove);
  const dynamicStatuses = (useQuery(api.jobStatuses.list) ?? []) as Array<{ key: string; label: string }>;
  const allStatusKeys = dynamicStatuses.length > 0 ? dynamicStatuses.map(s => s.key) : STATUSES;
  function getStatusLabel(key: string) { return dynamicStatuses.find(s => s.key === key)?.label ?? STATUS_LABELS[key] ?? key.replace(/_/g, " "); }
  const rawSvcTypes = (useQuery(api.serviceTypes.listActive) ?? []) as any[];
  const dynamicServiceTypes = rawSvcTypes.length > 0 ? rawSvcTypes.map((s: any) => s.label) : SERVICE_TYPES;
  const [searchCriteria, setSearchCriteria] = useState<JobSearchCriteria>({ c1: { type: "", value: "" }, c2: { type: "", value: "" }, freeText: "" });
  const createJob  = useMutation(api.jobs.create);

  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const locations = (useQuery(
    api.customers.listLocations,
    form.customerId ? { customerId: form.customerId as Id<"customers"> } : "skip",
  ) ?? []) as any[];

  // Filter + sort
  let jobs = applyJobSearch(rawJobs, searchCriteria);
  if (sortField) {
    jobs = [...jobs].sort((a, b) => {
      const av = a[sortField] ?? "";
      const bv = b[sortField] ?? "";
      const cmp = String(av).localeCompare(String(bv), undefined, { numeric: true });
      return sortDir === "asc" ? cmp : -cmp;
    });
  }

  function toggleSort(field: typeof sortField) {
    if (sortField === field) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortField(field); setSortDir("asc"); }
  }

  function SortIcon({ field }: { field: typeof sortField }) {
    if (sortField !== field) return <ChevronDown className="size-3 text-gray-300" />;
    return sortDir === "asc" ? <ChevronUp className="size-3 text-gray-500 dark:text-gray-400" /> : <ChevronDown className="size-3 text-gray-500 dark:text-gray-400" />;
  }

  // ── Bulk selection helpers ──────────────────────────────────────────────────
  const allSelected = jobs.length > 0 && jobs.every((j: any) => selectedIds.has(j._id));
  function toggleSelectAll() { setSelectedIds(allSelected ? new Set() : new Set(jobs.map((j: any) => j._id))); }
  function toggleSelectOne(id: string) {
    setSelectedIds(prev => { const s = new Set(prev); s.has(id) ? s.delete(id) : s.add(id); return s; });
  }
  async function handleBatchStatus(status: string) {
    const ids = Array.from(selectedIds);
    await Promise.all(ids.map(id => updateJob({ id: id as any, status })));
    toast.success(`Updated ${ids.length} job${ids.length !== 1 ? "s" : ""} → ${status.replace(/_/g, " ")}`);
    setSelectedIds(new Set());
  }
  async function handleBatchDelete() {
    if (!confirm(`Delete ${selectedIds.size} job${selectedIds.size !== 1 ? "s" : ""}? This cannot be undone.`)) return;
    const ids = Array.from(selectedIds);
    await Promise.all(ids.map(id => deleteJob({ id: id as any })));
    toast.success(`Deleted ${ids.length} job${ids.length !== 1 ? "s" : ""}`);
    setSelectedIds(new Set());
  }

  function handleCustomerChange(custId: string) {
    setForm(f => ({ ...f, customerId: custId, locationId: "", locationName: "" }));
  }

  function handleLocationChange(locId: string) {
    const loc = locations.find((l: any) => l._id === locId);
    setForm(f => ({ ...f, locationId: locId, locationName: loc?.name ?? "" }));
  }

  async function handleSave() {
    if (!form.customerId || !form.serviceType || !form.scheduledDate) {
      toast.error("Customer, service type, and date are required");
      return;
    }
    setSaving(true);
    try {
      const jid = await createJob({
        customerId: form.customerId as Id<"customers">,
        locationId: form.locationId ? form.locationId as Id<"customerLocations"> : undefined,
        locationName: form.locationName || undefined,
        employeeId: (form.employeeId || undefined) as Id<"employees"> | undefined,
        serviceType: form.serviceType,
        scheduledDate: form.scheduledDate,
        scheduledTime: form.scheduledTime,
        priority: form.priority as any,
        revenue: form.revenue,
        notes: form.notes || undefined,
      });
      toast.success("Job created");
      setShowForm(false);
      setForm(EMPTY_FORM);
      navigate(`/jobs/${jid}`);
    } catch (e) { toast.error(String(e)); } finally { setSaving(false); }
  }

  // KPI totals
  const totalRevenue = jobs.reduce((s: number, j: any) => s + (j.revenue ?? 0), 0);
  const pendingCount = jobs.filter((j: any) => j.status === "pending").length;
  const inProgressCount = jobs.filter((j: any) => j.status === "in_progress").length;
  const completedCount = jobs.filter((j: any) => j.status === "completed").length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Briefcase className="size-6 text-red-600" /> Jobs
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">{jobs.length} jobs</p>
        </div>
        {canEdit && (
          <button onClick={() => setShowForm(true)}
            className="flex items-center gap-2 bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-red-700">
            <Plus className="size-4" /> New Job
          </button>
        )}
      </div>

      {/* KPI strip (manager only) */}
      {isManager && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <KPICard label="Total Revenue" value={formatCurrency(totalRevenue)} icon={<DollarSign className="size-4 text-green-600" />} />
          <KPICard label="Pending" value={String(pendingCount)} icon={<AlertCircle className="size-4 text-amber-500" />} />
          <KPICard label="In Progress" value={String(inProgressCount)} icon={<RefreshCwIcon />} />
          <KPICard label="Completed" value={String(completedCount)} icon={<CheckIcon />} />
        </div>
      )}

      {/* Filters */}
      <div className="space-y-2">
        <JobSearchBar
          customers={customers}
          serviceTypes={dynamicServiceTypes}
          value={searchCriteria}
          onChange={setSearchCriteria}
          placeholder="Search jobs by customer, service, location…"
        />
        <div className="flex items-center gap-1.5 border rounded-lg px-3 py-2 bg-white dark:bg-gray-900 self-start w-fit">
          <Filter className="size-3.5 text-gray-400" />
          <select value={statusFilter ?? ""} onChange={e => setStatusFilter(e.target.value || undefined)}
            className="text-sm focus:outline-none bg-transparent">
            <option value="">All statuses</option>
            {allStatusKeys.map(s => <option key={s} value={s}>{getStatusLabel(s)}</option>)}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border dark:border-gray-700 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[700px]">
            <thead className="bg-gray-50 dark:bg-gray-800 text-xs text-gray-500 dark:text-gray-400 uppercase border-b dark:border-gray-700">
              <tr>
                {canEdit && (
                  <th className="pl-4 pr-2 py-3 w-8">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      className="rounded border-gray-300 dark:border-gray-600"
                    />
                  </th>
                )}
                <th className="px-4 py-3 text-left">
                  <button className="flex items-center gap-1 hover:text-gray-800 dark:text-gray-200 dark:hover:text-gray-100" onClick={() => toggleSort("customerName")}>
                    Job <SortIcon field="customerName" />
                  </button>
                </th>
                <th className="px-4 py-3 text-left">Location</th>
                <th className="px-4 py-3 text-left">Service</th>
                <th className="px-4 py-3 text-left">
                  <button className="flex items-center gap-1 hover:text-gray-800 dark:text-gray-200" onClick={() => toggleSort("scheduledDate")}>
                    Date <SortIcon field="scheduledDate" />
                  </button>
                </th>
                <th className="px-4 py-3 text-left">Assigned To</th>
                {isManager ? (
                  <th className="px-4 py-3 text-right">
                    <button className="flex items-center gap-1 hover:text-gray-800 dark:text-gray-200 ml-auto" onClick={() => toggleSort("revenue")}>
                      Revenue <SortIcon field="revenue" />
                    </button>
                  </th>
                ) : (
                  <th className="px-4 py-3 text-left">Contact</th>
                )}
                <th className="px-4 py-3 text-center">Status</th>
                {canEdit && <th className="px-4 py-3 text-center w-20">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y">
              {jobs.length === 0 && (
                <tr>
                  <td colSpan={canEdit ? (isManager ? 8 : 7) : (isManager ? 7 : 6)} className="py-0">
                    <EmptyState
                      icon={Briefcase}
                      title="No jobs found"
                      description="Schedule your first job to start tracking service visits and revenue."
                      action={isManager ? { label: "Schedule Job", onClick: () => setShowForm(true) } : undefined}
                    />
                  </td>
                </tr>
              )}
              {jobs.map((job: any) => (
                <tr key={job._id} className={`hover:bg-gray-50 dark:hover:bg-gray-800 dark:bg-gray-800 dark:hover:bg-gray-800 group transition-colors ${selectedIds.has(job._id) ? "bg-blue-50 dark:bg-blue-900/20" : ""}`}>
                  {canEdit && (
                    <td className="pl-4 pr-2 py-3 w-8" onClick={e => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selectedIds.has(job._id)}
                        onChange={() => toggleSelectOne(job._id)}
                        className="rounded border-gray-300 dark:border-gray-600"
                      />
                    </td>
                  )}
                  <td className="px-4 py-3 cursor-pointer" onClick={() => navigate(`/jobs/${job._id}`)}>
                    <span className="font-semibold block leading-tight">
                      {jobDisplayName(job)}
                    </span>
                    <span className="text-xs text-gray-400 dark:text-gray-500">{job.customerName}</span>
                  </td>
                  <td className="px-4 py-3 text-gray-500 dark:text-gray-400 text-xs cursor-pointer" onClick={() => navigate(`/jobs/${job._id}`)}>
                    {job.locationName
                      ? <span className="flex items-center gap-1"><MapPin className="size-3 shrink-0" />{job.locationName}</span>
                      : <span className="text-gray-300">—</span>}
                  </td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-400 cursor-pointer capitalize" onClick={() => navigate(`/jobs/${job._id}`)}>
                    {job.serviceType.replace(/_/g, " ")}
                  </td>
                  <td className="px-4 py-3 text-gray-500 dark:text-gray-400 cursor-pointer" onClick={() => navigate(`/jobs/${job._id}`)}>
                    <span className="flex items-center gap-1">
                      <Calendar className="size-3 text-gray-300" />{job.scheduledDate ?? "—"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-500 dark:text-gray-400 cursor-pointer" onClick={() => navigate(`/jobs/${job._id}`)}>
                    <div className="flex items-center gap-1 flex-wrap">
                      <User className="size-3 text-gray-300 shrink-0" />
                      <span>{job.employeeName ?? "—"}</span>
                      {(job.additionalTechnicianNames ?? []).length > 0 && (
                        <span className="flex items-center gap-0.5 text-xs text-blue-600 font-medium ml-0.5">
                          <Users className="size-3" />+{(job.additionalTechnicianNames ?? []).length}
                        </span>
                      )}
                    </div>
                  </td>
                  {isManager ? (
                    <td className="px-4 py-3 text-right font-semibold cursor-pointer" onClick={() => navigate(`/jobs/${job._id}`)}>
                      {formatCurrency(job.revenue ?? 0)}
                    </td>
                  ) : (
                    <td className="px-4 py-3 text-gray-500 dark:text-gray-400 cursor-pointer" onClick={() => navigate(`/jobs/${job._id}`)}>
                      {job.customerContactPhone ? (
                        <a href={`tel:${job.customerContactPhone}`} onClick={e => e.stopPropagation()}
                          className="flex items-center gap-1 text-blue-600 hover:underline text-xs">
                          <Phone className="size-3 shrink-0" />{job.customerContactPhone}
                        </a>
                      ) : (
                        <span className="text-gray-300">—</span>
                      )}
                    </td>
                  )}
                  <td className="px-4 py-3 text-center cursor-pointer" onClick={() => navigate(`/jobs/${job._id}`)}>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${statusColor(job.status)}`}>
                      {getStatusLabel(job.status)}
                    </span>
                  </td>
                      {canEdit && (
                    <td className="px-4 py-3 text-center">
                      <button
                        onClick={(e) => { e.stopPropagation(); setEditJob(job); }}
                        className="opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center gap-1 text-xs border rounded px-2 py-1 hover:bg-gray-100 dark:hover:bg-gray-700 dark:bg-gray-800 text-gray-600 dark:text-gray-400">
                        <Edit2 className="size-3" /> Edit
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bulk action floating toolbar */}
      {selectedIds.size > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 bg-gray-900 text-white px-5 py-3 rounded-2xl shadow-2xl shadow-black/40 animate-in slide-in-from-bottom-4 duration-200">
          <span className="text-sm font-semibold mr-2 text-white/80">{selectedIds.size} selected</span>
          <button onClick={() => handleBatchStatus("completed")} className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors">
            ✓ Complete
          </button>
          <button onClick={() => handleBatchStatus("in_progress")} className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors">
            ↻ In Progress
          </button>
          <button onClick={() => handleBatchStatus("pending")} className="flex items-center gap-1.5 bg-amber-600 hover:bg-amber-700 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors">
            ⏱ Pending
          </button>
          <button onClick={handleBatchDelete} className="flex items-center gap-1.5 bg-red-700 hover:bg-red-800 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors">
            🗑 Delete
          </button>
          <button onClick={() => setSelectedIds(new Set())} className="ml-1 text-white/50 hover:text-white/90 text-xs px-2">
            ✕
          </button>
        </div>
      )}

      <AddJobDialog open={showForm} onClose={() => setShowForm(false)} onSaved={() => setShowForm(false)} />

      {/* Old inline form (kept for reference — replaced by AddJobDialog above) */}
      {false && showForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-bold text-lg flex items-center gap-2">
                <Plus className="size-4 text-red-600" /> New Job
              </h2>
              <button onClick={() => { setShowForm(false); setForm(EMPTY_FORM); }}>
                <X className="size-5 text-gray-400 hover:text-gray-700 dark:text-gray-300" />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-1">Customer *</label>
                <select value={form.customerId} onChange={e => handleCustomerChange(e.target.value)}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500">
                  <option value="">Select customer…</option>
                  {customers.map((c: any) => <option key={c._id} value={c._id}>{c.name}</option>)}
                </select>
              </div>
              {form.customerId && locations.length > 0 && (
                <div>
                  <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-1 flex items-center gap-1">
                    <MapPin className="size-3" /> Location / Site
                  </label>
                  <select value={form.locationId} onChange={e => handleLocationChange(e.target.value)}
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500">
                    <option value="">— Primary / any location —</option>
                    {locations.map((l: any) => (
                      <option key={l._id} value={l._id}>{l.name}{l.isPrimary ? " (Primary)" : ""} — {l.address}</option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-1">Service Type *</label>
                <select value={form.serviceType} onChange={e => setForm(f => ({ ...f, serviceType: e.target.value }))}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500">
                  <option value="">Select service type…</option>
                  {dynamicServiceTypes.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-1">Date *</label>
                  <input type="date" value={form.scheduledDate} onChange={e => setForm(f => ({ ...f, scheduledDate: e.target.value }))}
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-1">Time</label>
                  <input type="time" value={form.scheduledTime} onChange={e => setForm(f => ({ ...f, scheduledTime: e.target.value }))}
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500" />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-1">Assign Technician</label>
                <select value={form.employeeId} onChange={e => setForm(f => ({ ...f, employeeId: e.target.value }))}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500">
                  <option value="">Unassigned — assign later</option>
                  {employees.filter((e: any) => e.isActive).map((e: any) => <option key={e._id} value={e._id}>{e.name}</option>)}
                </select>
              </div>
              <div className={`grid gap-3 ${isManager ? "grid-cols-2" : "grid-cols-1"}`}>
                <div>
                  <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-1">Priority</label>
                  <select value={form.priority} onChange={e => setForm(f => ({ ...f, priority: e.target.value }))}
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500">
                    {["low","medium","high"].map(p => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
                {isManager && (
                  <div>
                    <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-1">Revenue ($)</label>
                    <input type="number" value={form.revenue} onChange={e => setForm(f => ({ ...f, revenue: Number(e.target.value) }))}
                      className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500" />
                  </div>
                )}
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-1">Notes</label>
                <textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} rows={2}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 resize-none" />
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => { setShowForm(false); setForm(EMPTY_FORM); }}
                className="flex-1 border rounded-lg py-2.5 text-sm hover:bg-gray-50 dark:hover:bg-gray-800 dark:bg-gray-800 font-medium">Cancel</button>
              <button onClick={handleSave} disabled={saving}
                className="flex-1 bg-red-600 text-white rounded-lg py-2.5 text-sm font-semibold hover:bg-red-700 disabled:opacity-50">
                {saving ? "Creating…" : "Create Job"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Job Modal */}
      <EditJobModal
        job={editJob}
        employees={employees}
        open={!!editJob}
        onClose={() => setEditJob(null)}
        isManager={isManager}
      />
    </div>
  );
}

function KPICard({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="bg-white dark:bg-gray-900 border rounded-xl p-4 flex items-center gap-3">
      <div className="size-9 rounded-full bg-gray-50 dark:bg-gray-800 border flex items-center justify-center shrink-0">{icon}</div>
      <div>
        <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
        <p className="font-bold text-base">{value}</p>
      </div>
    </div>
  );
}
function RefreshCwIcon() { return <svg className="size-4 text-blue-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>; }
function CheckIcon() { return <svg className="size-4 text-green-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M20 6 9 17l-5-5"/></svg>; }
