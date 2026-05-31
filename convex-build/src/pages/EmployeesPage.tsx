import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  Award, Calendar, ChevronDown, ChevronUp, Clock,
  DollarSign, Pencil, Plus, Trash2, TrendingUp, Users, Wrench, X,
} from "lucide-react";
import { toast } from "sonner";
import { cn, roleLabel, initials, formatCurrency } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { EmptyState } from "@/components/EmptyState";

const ROLES = [
  { value: "suppression_lead",  label: "Suppression Lead" },
  { value: "sprinkler_tech",    label: "Sprinkler Tech" },
  { value: "extinguisher_tech", label: "Extinguisher Tech" },
  { value: "helper",            label: "Helper / Apprentice" },
  { value: "admin",             label: "Admin" },
];
const CERTS = ["suppression", "sprinkler", "extinguisher", "standpipe", "exit_lights", "alarm"];

type Emp = {
  _id: Id<"employees">;
  name: string; role: string; salary: number; billableRate: number;
  homeZip: string; certifications: string[]; allowedShopDays: number;
  shopDaysUsedYtd: number; allowedTrainingDays: number; trainingDaysUsedYtd: number;
  utilizationPct: number; isActive: boolean;
  hourlyRate?: number | null;
  hoursPerDay?: number | null;
};

type PayType = "hourly" | "salary";

const BLANK = {
  name: "", role: "extinguisher_tech",
  payType: "hourly" as PayType,
  hourlyRate: 26.44,
  hoursPerDay: 8,
  salary: 55000,
  billableRate: 900,
  homeZip: "21046", certifications: [] as string[], allowedShopDays: 5,
  shopDaysUsedYtd: 0, allowedTrainingDays: 3, trainingDaysUsedYtd: 0,
  utilizationPct: 85, isActive: true,
};

/** Return the effective hourly rate for an employee */
function effectiveHourly(emp: Emp): number {
  if (emp.hourlyRate != null && emp.hourlyRate > 0) return emp.hourlyRate;
  return emp.salary / 2080;
}

function Bar({ value, className }: { value: number; className?: string }) {
  return (
    <div className="w-full bg-gray-200 rounded-full h-2">
      <div className={cn("h-2 rounded-full transition-all bg-red-600", className)} style={{ width: `${Math.min(value, 100)}%` }} />
    </div>
  );
}

function EmployeeModal({
  editing, form, setForm, saving, onSave, onClose,
}: {
  editing: Emp | null;
  form: typeof BLANK;
  setForm: React.Dispatch<React.SetStateAction<typeof BLANK>>;
  saving: boolean;
  onSave: () => void;
  onClose: () => void;
}) {
  const toggleCert = (c: string) =>
    setForm(f => ({ ...f, certifications: f.certifications.includes(c) ? f.certifications.filter(x => x !== c) : [...f.certifications, c] }));

  const derivedSalary = Math.round(form.hourlyRate * form.hoursPerDay * 260);
  const derivedHourly = (form.salary / (form.hoursPerDay * 260)).toFixed(2);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-lg">{editing ? "Edit Employee" : "Add Employee"}</h2>
          <button onClick={onClose} className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700 dark:bg-gray-800"><X className="size-5 text-gray-500 dark:text-gray-400" /></button>
        </div>
        <div className="space-y-3">
          {/* Name + Zip */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1">Full Name *</label>
              <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500" placeholder="John Smith" />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1">Home Zip</label>
              <input value={form.homeZip} onChange={e => setForm(f => ({ ...f, homeZip: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500" placeholder="21046" />
            </div>
          </div>

          {/* Role */}
          <div>
            <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1">Role *</label>
            <select value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500">
              {ROLES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
            </select>
          </div>

          {/* Pay type toggle */}
          <div>
            <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1">Pay Type</label>
            <div className="flex rounded-lg border overflow-hidden text-sm font-medium">
              <button
                type="button"
                onClick={() => setForm(f => ({ ...f, payType: "hourly" }))}
                className={cn("flex-1 py-2 transition-colors", form.payType === "hourly" ? "bg-red-600 text-white" : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 dark:bg-gray-800")}
              >Hourly</button>
              <button
                type="button"
                onClick={() => setForm(f => ({ ...f, payType: "salary" }))}
                className={cn("flex-1 py-2 transition-colors border-l", form.payType === "salary" ? "bg-red-600 text-white" : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 dark:bg-gray-800")}
              >Annual Salary</button>
            </div>
          </div>

          {/* Pay inputs — conditional on type */}
          {form.payType === "hourly" ? (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1">Hourly Rate ($/hr) *</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">$</span>
                  <input
                    type="number" step="0.01" min="0"
                    value={form.hourlyRate}
                    onChange={e => setForm(f => ({ ...f, hourlyRate: Number(e.target.value) }))}
                    className="w-full border rounded-lg pl-6 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                </div>
                <p className="text-[10px] text-gray-400 mt-0.5">≈ {formatCurrency(derivedSalary)}/yr</p>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1">Hours / Day</label>
                <input
                  type="number" step="0.5" min="1" max="24"
                  value={form.hoursPerDay}
                  onChange={e => setForm(f => ({ ...f, hoursPerDay: Number(e.target.value) }))}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1">Annual Salary ($) *</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">$</span>
                  <input
                    type="number" step="1000" min="0"
                    value={form.salary}
                    onChange={e => setForm(f => ({ ...f, salary: Number(e.target.value) }))}
                    className="w-full border rounded-lg pl-6 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                </div>
                <p className="text-[10px] text-gray-400 mt-0.5">≈ ${derivedHourly}/hr</p>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1">Hours / Day</label>
                <input
                  type="number" step="0.5" min="1" max="24"
                  value={form.hoursPerDay}
                  onChange={e => setForm(f => ({ ...f, hoursPerDay: Number(e.target.value) }))}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>
            </div>
          )}

          {/* Bill Rate */}
          <div>
            <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1">Bill Rate ($/day)</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">$</span>
              <input type="number" value={form.billableRate} onChange={e => setForm(f => ({ ...f, billableRate: Number(e.target.value) }))} className="w-full border rounded-lg pl-6 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500" />
            </div>
          </div>

          {/* Shop / Training days */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1">Shop Days Allowed/yr</label>
              <input type="number" value={form.allowedShopDays} onChange={e => setForm(f => ({ ...f, allowedShopDays: Number(e.target.value) }))} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500" />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1">Shop Days Used YTD</label>
              <input type="number" value={form.shopDaysUsedYtd} onChange={e => setForm(f => ({ ...f, shopDaysUsedYtd: Number(e.target.value) }))} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1">Training Days Allowed</label>
              <input type="number" value={form.allowedTrainingDays} onChange={e => setForm(f => ({ ...f, allowedTrainingDays: Number(e.target.value) }))} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500" />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1">Utilization %</label>
              <input type="number" value={form.utilizationPct} onChange={e => setForm(f => ({ ...f, utilizationPct: Number(e.target.value) }))} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500" />
            </div>
          </div>

          {/* Certifications */}
          <div>
            <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1">Certifications</label>
            <div className="flex flex-wrap gap-2">
              {CERTS.map(c => (
                <button
                  key={c} type="button" onClick={() => toggleCert(c)}
                  className={cn("px-2.5 py-1 rounded-lg text-xs border transition-colors font-medium",
                    form.certifications.includes(c)
                      ? "bg-red-600 text-white border-red-600"
                      : "border-gray-300 text-gray-600 dark:text-gray-400 hover:border-red-400"
                  )}
                >{c}</button>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={form.isActive} onChange={e => setForm(f => ({ ...f, isActive: e.target.checked }))} className="rounded" />
            Active employee
          </label>
        </div>
        <div className="flex gap-2 mt-5">
          <button onClick={onClose} className="flex-1 border rounded-lg py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-800 dark:bg-gray-800 transition-colors">Cancel</button>
          <button onClick={onSave} disabled={saving || !form.name} className="flex-1 bg-red-600 text-white rounded-lg py-2 text-sm font-medium hover:bg-red-700 disabled:opacity-50 transition-colors">
            {saving ? "Saving…" : editing ? "Save Changes" : "Add Employee"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function EmployeesPage() {
  const { user } = useAuth();
  const isManager = user?.role === "manager";
  const orgId = user?.organizationId as Id<"employees"> | undefined;
  const employees = (useQuery(api.employees.list, { organizationId: orgId as any }) ?? []) as Emp[];
  const createEmployee = useMutation(api.employees.create);
  const updateEmployee = useMutation(api.employees.update);
  const deleteEmployee = useMutation(api.employees.remove);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Emp | null>(null);
  const [form, setForm] = useState<typeof BLANK>({ ...BLANK });
  const [deleteTarget, setDeleteTarget] = useState<Emp | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const active = employees.filter(e => e.isActive !== false);
  const avgUtil = active.length > 0
    ? Math.round(active.reduce((s, e) => s + e.utilizationPct, 0) / active.length) : 0;
  const avgHourly = active.length > 0
    ? active.reduce((s, e) => s + effectiveHourly(e), 0) / active.length : 0;

  function openAdd() { setForm({ ...BLANK }); setEditing(null); setShowForm(true); }
  function openEdit(e: Emp) {
    const hasHourly = e.hourlyRate != null && e.hourlyRate > 0;
    setForm({
      name: e.name, role: e.role,
      payType: hasHourly ? "hourly" : "salary",
      hourlyRate: hasHourly ? e.hourlyRate! : Number((e.salary / 2080).toFixed(2)),
      hoursPerDay: e.hoursPerDay ?? 8,
      salary: e.salary,
      billableRate: e.billableRate,
      homeZip: e.homeZip,
      certifications: [...e.certifications],
      allowedShopDays: e.allowedShopDays,
      shopDaysUsedYtd: e.shopDaysUsedYtd,
      allowedTrainingDays: e.allowedTrainingDays,
      trainingDaysUsedYtd: e.trainingDaysUsedYtd,
      utilizationPct: e.utilizationPct,
      isActive: e.isActive,
    });
    setEditing(e); setShowForm(true);
  }

  async function handleSave() {
    setSaving(true);
    try {
      // Derive salary ↔ hourlyRate from whichever mode the user chose
      const hrs = form.hoursPerDay || 8;
      const hourlyRate = form.payType === "hourly"
        ? form.hourlyRate
        : Number((form.salary / (hrs * 260)).toFixed(2));
      const salary = form.payType === "salary"
        ? form.salary
        : Math.round(form.hourlyRate * hrs * 260);

      const { payType: _payType, ...formFields } = form;
      const payload = { ...formFields, salary, hourlyRate, hoursPerDay: hrs, organizationId: orgId as any };

      if (editing) {
        await updateEmployee({ id: editing._id, ...payload });
        toast.success("Employee updated");
      } else {
        await createEmployee(payload);
        toast.success(`${form.name} added`);
      }
      setShowForm(false);
    } catch (e) { toast.error(String(e)); }
    finally { setSaving(false); }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteEmployee({ id: deleteTarget._id });
      toast.success(`${deleteTarget.name} removed`);
      setDeleteTarget(null);
    } catch (e) { toast.error(String(e)); }
    finally { setDeleting(false); }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
            <Users className="size-6 text-red-600 shrink-0" /> Employees
          </h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1 text-sm">{active.length} active technicians · Multicorp Fire Protection Services</p>
        </div>
        {isManager && (
          <button onClick={openAdd} className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors font-medium self-start sm:self-auto">
            <Plus className="size-3.5" /> Add Employee
          </button>
        )}
      </div>

      {/* Summary Stats */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <div className="bg-white dark:bg-gray-900 rounded-xl border p-4">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Active Techs</span>
            <Award className="size-4 text-red-600" />
          </div>
          <div className="text-xl font-extrabold">{active.length}</div>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border p-4">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Avg Utilization</span>
            <TrendingUp className="size-4 text-emerald-600" />
          </div>
          <div className="text-xl font-extrabold">{avgUtil}%</div>
        </div>
        {isManager && (
          <>
            <div className="bg-white dark:bg-gray-900 rounded-xl border p-4">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Avg Hourly Rate</span>
                <Clock className="size-4 text-emerald-600" />
              </div>
              <div className="text-xl font-extrabold">
                ${avgHourly > 0 ? avgHourly.toFixed(2) : "—"}/hr
              </div>
            </div>
            <div className="bg-white dark:bg-gray-900 rounded-xl border p-4">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Shop Days Used</span>
                <Calendar className="size-4 text-blue-600" />
              </div>
              <div className="text-xl font-extrabold">{active.reduce((s, e) => s + e.shopDaysUsedYtd, 0)}</div>
            </div>
          </>
        )}
      </div>

      {/* Employee Cards */}
      {employees.length === 0 ? (
        <div className="bg-white dark:bg-gray-900 rounded-xl border">
          <EmptyState
            icon={Users}
            title="No employees yet"
            description="Add your first technician or team member to start scheduling jobs and tracking performance."
            action={isManager ? { label: "Add Employee", onClick: openAdd } : undefined}
          />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {employees.map(emp => {
            const isExpanded = expandedId === emp._id;
            const shopPct = emp.allowedShopDays > 0 ? (emp.shopDaysUsedYtd / emp.allowedShopDays) * 100 : 0;
            const utilColor = emp.utilizationPct >= 90 ? "text-emerald-600" : emp.utilizationPct >= 85 ? "text-amber-600" : "text-red-600";
            const hourly = effectiveHourly(emp);
            const hrs = emp.hoursPerDay ?? 8;

            return (
              <div key={emp._id} className="bg-white dark:bg-gray-900 rounded-xl border hover:shadow-md transition-shadow overflow-hidden">
                <div className={cn("h-1", emp.utilizationPct >= 90 ? "bg-emerald-500" : emp.utilizationPct >= 85 ? "bg-amber-500" : "bg-red-500")} />
                <div className="p-4 pb-2">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="size-12 rounded-full bg-red-100 flex items-center justify-center text-sm font-bold text-red-700">
                        {initials(emp.name)}
                      </div>
                      <div>
                        <div className="text-base font-bold text-gray-900 dark:text-white">{emp.name}</div>
                        <div className="text-xs text-gray-500 dark:text-gray-400">{roleLabel(emp.role)}</div>
                        <span className={cn("text-[10px] px-1.5 py-0.5 rounded-full font-medium mt-0.5 inline-block",
                          emp.isActive !== false ? "bg-emerald-100 text-emerald-700" : "bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400"
                        )}>{emp.isActive !== false ? "Active" : "Inactive"}</span>
                      </div>
                    </div>
                    {isManager && (
                      <div className="flex items-center gap-0.5">
                        <button onClick={() => openEdit(emp)} className="flex items-center gap-0.5 px-2 py-1 text-[10px] text-gray-500 dark:text-gray-400 hover:text-red-600 rounded transition-colors">
                          <Pencil className="size-3" /> Edit
                        </button>
                        <button onClick={() => setDeleteTarget(emp)} className="p-1 text-gray-400 hover:text-red-600 rounded transition-colors">
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="px-4 pb-4 space-y-4">
                  {/* Certifications */}
                  <div className="flex flex-wrap gap-1.5">
                    {emp.certifications.map(cert => (
                      <span key={cert} className="text-[10px] px-2 py-0.5 rounded-full border border-red-200 text-red-700 font-medium capitalize">
                        {cert.replace(/_/g, " ")}
                      </span>
                    ))}
                    {emp.certifications.length === 0 && (
                      <span className="text-[10px] text-gray-400">No certs on file</span>
                    )}
                  </div>

                  {/* Finance stats — managers only */}
                  {isManager && (
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="bg-emerald-50 rounded-lg p-2.5">
                        <div className="text-[10px] text-emerald-600 font-medium flex items-center justify-center gap-0.5"><Clock className="size-2.5" /> Hourly</div>
                        <div className="text-sm font-extrabold text-emerald-700">${hourly.toFixed(2)}/hr</div>
                        <div className="text-[9px] text-emerald-500">{hrs}h/day</div>
                      </div>
                      <div className="bg-blue-50 rounded-lg p-2.5">
                        <div className="text-[10px] text-blue-600 font-medium">Shop Days</div>
                        <div className="text-sm font-extrabold text-blue-700">{emp.shopDaysUsedYtd}/{emp.allowedShopDays}</div>
                      </div>
                      <div className="bg-gray-100 dark:bg-gray-800 rounded-lg p-2.5">
                        <div className="text-[10px] text-gray-500 dark:text-gray-400 font-medium flex items-center justify-center gap-0.5"><DollarSign className="size-2.5" /> Bill Rate</div>
                        <div className="text-sm font-extrabold">${emp.billableRate}/day</div>
                      </div>
                    </div>
                  )}

                  {/* Utilization bar */}
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-medium text-gray-500 dark:text-gray-400">Utilization</span>
                      <span className={cn("font-bold", utilColor)}>{emp.utilizationPct.toFixed(1)}%</span>
                    </div>
                    <Bar value={emp.utilizationPct} />
                  </div>

                  {/* Day Allocations — collapsible */}
                  <div>
                    <button
                      className="flex items-center gap-1.5 text-xs font-semibold text-red-600 w-full justify-between hover:underline"
                      onClick={() => setExpandedId(isExpanded ? null : emp._id)}
                    >
                      <span className="flex items-center gap-1"><Wrench className="size-3" /> Day Allocations</span>
                      {isExpanded ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
                    </button>
                    {isExpanded && (
                      <div className="mt-2 space-y-2">
                        <div>
                          <div className="flex items-center justify-between text-xs mb-1">
                            <span className="text-gray-500 dark:text-gray-400">Shop Days Used</span>
                            <span className="font-semibold">{emp.shopDaysUsedYtd} / {emp.allowedShopDays} days</span>
                          </div>
                          <Bar value={Math.min(shopPct, 100)} />
                          <p className="text-[10px] text-gray-400 mt-0.5">
                            {emp.allowedShopDays - emp.shopDaysUsedYtd > 0
                              ? `${emp.allowedShopDays - emp.shopDaysUsedYtd} remaining`
                              : "All shop days used this year"}
                          </p>
                        </div>
                        <div>
                          <div className="flex items-center justify-between text-xs mb-1">
                            <span className="text-gray-500 dark:text-gray-400">Training Days</span>
                            <span className="font-semibold">{emp.trainingDaysUsedYtd} / {emp.allowedTrainingDays} used</span>
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-1.5">
                            <div className="bg-purple-500 h-1.5 rounded-full transition-all" style={{ width: `${Math.min(emp.allowedTrainingDays > 0 ? (emp.trainingDaysUsedYtd / emp.allowedTrainingDays) * 100 : 0, 100)}%` }} />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Footer */}
                  {isManager && (
                    <div className="flex items-center justify-between text-xs text-gray-400 pt-1 border-t">
                      <span>Zip: {emp.homeZip}</span>
                      <span className="text-gray-500 dark:text-gray-400 font-medium">≈ {formatCurrency(Math.round(hourly * hrs * 260))}/yr</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add/Edit Modal */}
      {showForm && (
        <EmployeeModal
          editing={editing}
          form={form}
          setForm={setForm}
          saving={saving}
          onSave={handleSave}
          onClose={() => setShowForm(false)}
        />
      )}

      {/* Delete Confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl p-6 max-w-sm w-full shadow-2xl">
            <h2 className="font-bold text-lg mb-2 flex items-center gap-2 text-red-700">
              <Trash2 className="size-5" /> Remove Employee
            </h2>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-5">
              Are you sure you want to permanently remove <strong>{deleteTarget.name}</strong>? This will also remove their associated jobs and records.
            </p>
            <div className="flex gap-2">
              <button onClick={() => setDeleteTarget(null)} className="flex-1 border rounded-lg py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-800 dark:bg-gray-800 transition-colors">Cancel</button>
              <button onClick={handleDelete} disabled={deleting} className="flex-1 bg-red-600 text-white rounded-lg py-2 text-sm font-medium hover:bg-red-700 disabled:opacity-50 transition-colors">
                {deleting ? "Removing…" : "Remove Employee"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
