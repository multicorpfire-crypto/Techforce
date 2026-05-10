import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { Building2, Plus, Pencil, Trash2, X, MapPin, ChevronDown, ChevronUp } from "lucide-react";
import { toast } from "sonner";

type Customer = { _id: Id<"customers">; name: string; facilityType: string; address: string; contactName: string; contactPhone: string; contactEmail?: string; inspectionFrequency: string; isActive: boolean };

const FACILITY_TYPES = ["condo","school","restaurant","office","hospital","warehouse","retail","church","other"];
const BLANK = { name: "", facilityType: "office", address: "", contactName: "", contactPhone: "", contactEmail: "", inspectionFrequency: "annual", isActive: true };

export function CustomersPage() {
  const customers = (useQuery(api.customers.list) ?? []) as Customer[];
  const createCustomer = useMutation(api.customers.create);
  const updateCustomer = useMutation(api.customers.update);
  const deleteCustomer = useMutation(api.customers.remove);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [form, setForm] = useState({ ...BLANK });
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function openAdd() { setForm({ ...BLANK }); setEditing(null); setShowForm(true); }
  function openEdit(c: Customer) { setForm({ name: c.name, facilityType: c.facilityType, address: c.address, contactName: c.contactName, contactPhone: c.contactPhone, contactEmail: c.contactEmail ?? "", inspectionFrequency: c.inspectionFrequency, isActive: c.isActive }); setEditing(c); setShowForm(true); }

  async function handleSave() {
    setSaving(true);
    try {
      const payload = { ...form, contactEmail: form.contactEmail || undefined };
      if (editing) { await updateCustomer({ id: editing._id, ...payload }); toast.success("Customer updated"); }
      else { await createCustomer(payload); toast.success("Customer added"); }
      setShowForm(false);
    } catch (e) { toast.error(String(e)); } finally { setSaving(false); }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try { await deleteCustomer({ id: deleteTarget._id }); toast.success(`${deleteTarget.name} removed`); setDeleteTarget(null); }
    catch (e) { toast.error(String(e)); }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold flex items-center gap-2"><Building2 className="size-6" /> Customers</h1><p className="text-sm text-gray-500">{customers.filter(c => c.isActive).length} active accounts</p></div>
        <button onClick={openAdd} className="flex items-center gap-2 bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-red-700"><Plus className="size-4" /> Add Customer</button>
      </div>

      <div className="space-y-3">
        {customers.length === 0 && <div className="bg-white rounded-xl border p-12 text-center text-gray-400">No customers — load demo data from Data Management</div>}
        {customers.map(cust => (
          <div key={cust._id} className="bg-white rounded-xl border overflow-hidden">
            <div className="px-5 py-4 flex items-center gap-4">
              <div className="size-10 rounded-lg bg-blue-100 flex items-center justify-center text-blue-700 font-bold text-sm">{cust.name.slice(0, 2).toUpperCase()}</div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold">{cust.name}</p>
                <p className="text-xs text-gray-500 flex items-center gap-1"><MapPin className="size-3" />{cust.address}</p>
              </div>
              <div className="text-right text-sm hidden md:block">
                <p className="text-gray-600">{cust.contactName}</p>
                <p className="text-gray-400 text-xs">{cust.contactPhone}</p>
              </div>
              <span className={`px-2 py-0.5 rounded-full text-xs ${cust.isActive ? "bg-emerald-100 text-emerald-700" : "bg-gray-100 text-gray-500"}`}>{cust.inspectionFrequency}</span>
              <div className="flex items-center gap-1">
                <button onClick={() => openEdit(cust)} className="p-1.5 rounded hover:bg-gray-100"><Pencil className="size-3.5 text-gray-500" /></button>
                <button onClick={() => setDeleteTarget(cust)} className="p-1.5 rounded hover:bg-red-50"><Trash2 className="size-3.5 text-red-500" /></button>
                <button onClick={() => setExpanded(expanded === cust._id ? null : cust._id)} className="p-1.5 rounded hover:bg-gray-100">
                  {expanded === cust._id ? <ChevronUp className="size-4 text-gray-400" /> : <ChevronDown className="size-4 text-gray-400" />}
                </button>
              </div>
            </div>
            {expanded === cust._id && <CustomerLocations customerId={cust._id} />}
          </div>
        ))}
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4"><h2 className="font-semibold text-lg">{editing ? "Edit Customer" : "Add Customer"}</h2><button onClick={() => setShowForm(false)}><X className="size-5" /></button></div>
            <div className="space-y-3">
              {[["Name","name"],["Address","address"],["Contact Name","contactName"],["Contact Phone","contactPhone"],["Contact Email","contactEmail"]].map(([label,key]) => (
                <div key={key}><label className="text-xs font-medium text-gray-600 block mb-1">{label}</label><input value={(form as any)[key]} onChange={e => setForm(f => ({...f, [key]: e.target.value}))} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500" /></div>
              ))}
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-xs font-medium text-gray-600 block mb-1">Facility Type</label>
                <select value={form.facilityType} onChange={e => setForm(f => ({...f, facilityType: e.target.value}))} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500">
                  {FACILITY_TYPES.map(t => <option key={t} value={t}>{t}</option>)}</select></div>
                <div><label className="text-xs font-medium text-gray-600 block mb-1">Inspection Frequency</label>
                <select value={form.inspectionFrequency} onChange={e => setForm(f => ({...f, inspectionFrequency: e.target.value}))} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500">
                  {["annual","semi-annual","quarterly","monthly"].map(f => <option key={f} value={f}>{f}</option>)}</select></div>
              </div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isActive} onChange={e => setForm(f => ({...f, isActive: e.target.checked}))} className="rounded" /> Active</label>
            </div>
            <div className="flex gap-2 mt-5">
              <button onClick={() => setShowForm(false)} className="flex-1 border rounded-lg py-2 text-sm hover:bg-gray-50">Cancel</button>
              <button onClick={handleSave} disabled={saving || !form.name} className="flex-1 bg-red-600 text-white rounded-lg py-2 text-sm font-medium hover:bg-red-700 disabled:opacity-50">{saving ? "Saving…" : "Save"}</button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full">
            <h2 className="font-semibold text-lg mb-2 flex items-center gap-2 text-red-700"><Trash2 className="size-5" /> Remove Customer</h2>
            <p className="text-sm text-gray-600 mb-5">Permanently remove <strong>{deleteTarget.name}</strong> and all their locations?</p>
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

function CustomerLocations({ customerId }: { customerId: Id<"customers"> }) {
  const locations = useQuery(api.customers.listLocations, { customerId }) ?? [];
  return (
    <div className="border-t bg-gray-50 px-5 py-3">
      <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Service Locations ({(locations as any[]).length})</p>
      <div className="space-y-1">
        {(locations as any[]).map((loc: any) => (
          <div key={loc._id} className="flex items-center gap-2 text-sm">
            <MapPin className="size-3 text-gray-400 shrink-0" />
            <span className="font-medium">{loc.name}</span>
            <span className="text-gray-400">—</span>
            <span className="text-gray-500 text-xs">{loc.address}</span>
            {loc.isPrimary && <span className="text-xs bg-blue-100 text-blue-700 px-1.5 rounded">Primary</span>}
          </div>
        ))}
        {(locations as any[]).length === 0 && <p className="text-xs text-gray-400">No locations on file</p>}
      </div>
    </div>
  );
}
