import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { Users, Plus, Pencil, Trash2, X, Check } from "lucide-react";
import { toast } from "sonner";
import { roleLabel, formatCurrency, initials } from "../lib/utils";

const ROLES = ["suppression_lead","sprinkler_tech","extinguisher_tech","helper","admin"];
const CERTS = ["suppression","sprinkler","extinguisher","standpipe","exit_lights","alarm"];

type Emp = { _id: Id<"employees">; name: string; role: string; salary: number; billableRate: number; homeZip: string; certifications: string[]; allowedShopDays: number; shopDaysUsedYtd: number; allowedTrainingDays: number; trainingDaysUsedYtd: number; utilizationPct: number; isActive: boolean };

const BLANK = { name: "", role: "extinguisher_tech", salary: 55000, billableRate: 900, homeZip: "21046", certifications: [] as string[], allowedShopDays: 5, shopDaysUsedYtd: 0, allowedTrainingDays: 3, trainingDaysUsedYtd: 0, utilizationPct: 85, isActive: true };

export function EmployeesPage() {
  const employees = (useQuery(api.employees.list) ?? []) as Emp[];
  const createEmployee = useMutation(api.employees.create);
  const updateEmployee = useMutation(api.employees.update);
  const deleteEmployee = useMutation(api.employees.remove);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Emp | null>(null);
  const [form, setForm] = useState({ ...BLANK });
  const [deleteTarget, setDeleteTarget] = useState<Emp | null>(null);
  const [saving, setSaving] = useState(false);

  function openAdd() { setForm({ ...BLANK }); setEditing(null); setShowForm(true); }
  function openEdit(e: Emp) { setForm({ name: e.name, role: e.role, salary: e.salary, billableRate: e.billableRate, homeZip: e.homeZip, certifications: e.certifications, allowedShopDays: e.allowedShopDays, shopDaysUsedYtd: e.shopDaysUsedYtd, allowedTrainingDays: e.allowedTrainingDays, trainingDaysUsedYtd: e.trainingDaysUsedYtd, utilizationPct: e.utilizationPct, isActive: e.isActive }); setEditing(e); setShowForm(true); }

  async function handleSave() {
    setSaving(true);
    try {
      if (editing) {
        await updateEmployee({ id: editing._id, ...form });
        toast.success("Employee updated");
      } else {
        await createEmployee(form);
        toast.success("Employee added");
      }
      setShowForm(false);
    } catch (e) { toast.error(String(e)); } finally { setSaving(false); }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await deleteEmployee({ id: deleteTarget._id });
      toast.success(`${deleteTarget.name} removed`);
      setDeleteTarget(null);
    } catch (e) { toast.error(String(e)); }
  }

  const toggleCert = (c: string) => setForm(f => ({ ...f, certifications: f.certifications.includes(c) ? f.certifications.filter(x => x !== c) : [...f.certifications, c] }));

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold flex items-center gap-2"><Users className="size-6" /> Employees</h1><p className="text-sm text-gray-500">{employees.filter(e => e.isActive).length} active</p></div>
        <button onClick={openAdd} className="flex items-center gap-2 bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-red-700"><Plus className="size-4" /> Add Employee</button>
      </div>

      <div className="bg-white rounded-xl border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-xs text-gray-500 uppercase"><tr>
            <th className="px-4 py-3 text-left">Name</th>
            <th className="px-4 py-3 text-left">Role</th>
            <th className="px-4 py-3 text-right">Salary</th>
            <th className="px-4 py-3 text-right">Utilization</th>
            <th className="px-4 py-3 text-center">Shop Days</th>
            <th className="px-4 py-3 text-right">Status</th>
            <th className="px-4 py-3" />
          </tr></thead>
          <tbody className="divide-y">
            {employees.length === 0 && <tr><td colSpan={7} className="text-center py-12 text-gray-400">No employees — load demo data from Data Management</td></tr>}
            {employees.map(emp => (
              <tr key={emp._id} className="hover:bg-gray-50">
                <td className="px-4 py-3"><div className="flex items-center gap-2"><div className="size-8 rounded-full bg-red-100 flex items-center justify-center text-xs font-bold text-red-700">{initials(emp.name)}</div><span className="font-medium">{emp.name}</span></div></td>
                <td className="px-4 py-3 text-gray-600">{roleLabel(emp.role)}</td>
                <td className="px-4 py-3 text-right">{formatCurrency(emp.salary)}</td>
                <td className="px-4 py-3 text-right"><span className={`font-medium ${emp.utilizationPct >= 85 ? "text-emerald-600" : "text-red-600"}`}>{emp.utilizationPct}%</span></td>
                <td className="px-4 py-3 text-center">{emp.shopDaysUsedYtd}/{emp.allowedShopDays}</td>
                <td className="px-4 py-3 text-right"><span className={`px-2 py-0.5 rounded-full text-xs ${emp.isActive ? "bg-emerald-100 text-emerald-700" : "bg-gray-100 text-gray-500"}`}>{emp.isActive ? "Active" : "Inactive"}</span></td>
                <td className="px-4 py-3 text-right"><div className="flex justify-end gap-1">
                  <button onClick={() => openEdit(emp)} className="p-1.5 rounded hover:bg-gray-100"><Pencil className="size-3.5 text-gray-500" /></button>
                  <button onClick={() => setDeleteTarget(emp)} className="p-1.5 rounded hover:bg-red-50"><Trash2 className="size-3.5 text-red-500" /></button>
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-lg">{editing ? "Edit Employee" : "Add Employee"}</h2>
              <button onClick={() => setShowForm(false)}><X className="size-5" /></button>
            </div>
            <div className="space-y-3">
              {[["Name","name","text"],["Home Zip","homeZip","text"]].map(([label,key,type]) => (
                <div key={key}><label className="text-xs font-medium text-gray-600 block mb-1">{label}</label>
                <input type={type} value={(form as any)[key]} onChange={e => setForm(f => ({...f, [key]: e.target.value}))} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500" /></div>
              ))}
              <div><label className="text-xs font-medium text-gray-600 block mb-1">Role</label>
              <select value={form.role} onChange={e => setForm(f => ({...f, role: e.target.value}))} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500">
                {ROLES.map(r => <option key={r} value={r}>{roleLabel(r)}</option>)}</select></div>
              <div className="grid grid-cols-2 gap-3">
                {[["Salary ($)","salary"],["Bill Rate ($/day)","billableRate"],["Shop Days Allowed","allowedShopDays"],["Shop Days Used YTD","shopDaysUsedYtd"],["Training Days","allowedTrainingDays"],["Training Used","trainingDaysUsedYtd"],["Utilization %","utilizationPct"]].map(([label,key]) => (
                  <div key={key}><label className="text-xs font-medium text-gray-600 block mb-1">{label}</label>
                  <input type="number" value={(form as any)[key]} onChange={e => setForm(f => ({...f, [key]: Number(e.target.value)}))} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500" /></div>
                ))}
              </div>
              <div><label className="text-xs font-medium text-gray-600 block mb-1">Certifications</label>
              <div className="flex flex-wrap gap-2">{CERTS.map(c => <button key={c} type="button" onClick={() => toggleCert(c)} className={`px-2 py-1 rounded text-xs border transition-colors ${form.certifications.includes(c) ? "bg-red-600 text-white border-red-600" : "border-gray-300 text-gray-600 hover:border-gray-400"}`}>{c}</button>)}</div></div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isActive} onChange={e => setForm(f => ({...f, isActive: e.target.checked}))} className="rounded" /> Active</label>
            </div>
            <div className="flex gap-2 mt-5">
              <button onClick={() => setShowForm(false)} className="flex-1 border rounded-lg py-2 text-sm hover:bg-gray-50">Cancel</button>
              <button onClick={handleSave} disabled={saving || !form.name} className="flex-1 bg-red-600 text-white rounded-lg py-2 text-sm font-medium hover:bg-red-700 disabled:opacity-50">{saving ? "Saving…" : "Save"}</button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full">
            <h2 className="font-semibold text-lg mb-2 flex items-center gap-2 text-red-700"><Trash2 className="size-5" /> Remove Employee</h2>
            <p className="text-sm text-gray-600 mb-5">Are you sure you want to permanently remove <strong>{deleteTarget.name}</strong>?</p>
            <div className="flex gap-2">
              <button onClick={() => setDeleteTarget(null)} className="flex-1 border rounded-lg py-2 text-sm hover:bg-gray-50">Cancel</button>
              <button onClick={handleDelete} className="flex-1 bg-red-600 text-white rounded-lg py-2 text-sm font-medium hover:bg-red-700">Remove</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
