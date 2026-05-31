import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { Navigate } from "react-router-dom";
import {
  Settings2, Plus, Pencil, Trash2, ToggleLeft, ToggleRight,
  Shield, AlertTriangle, CheckCircle2, Save, X,
} from "lucide-react";

const COLOR_OPTIONS = [
  { label: "Amber",   color: "text-amber-700",  bgColor: "bg-amber-50",   borderColor: "border-amber-200",  preview: "bg-amber-400" },
  { label: "Blue",    color: "text-blue-700",   bgColor: "bg-blue-50",    borderColor: "border-blue-200",   preview: "bg-blue-500" },
  { label: "Green",   color: "text-green-700",  bgColor: "bg-green-50",   borderColor: "border-green-200",  preview: "bg-green-500" },
  { label: "Red",     color: "text-red-700",    bgColor: "bg-red-50",     borderColor: "border-red-200",    preview: "bg-red-500" },
  { label: "Orange",  color: "text-orange-700", bgColor: "bg-orange-50",  borderColor: "border-orange-200", preview: "bg-orange-500" },
  { label: "Purple",  color: "text-purple-700", bgColor: "bg-purple-50",  borderColor: "border-purple-200", preview: "bg-purple-500" },
  { label: "Teal",    color: "text-teal-700",   bgColor: "bg-teal-50",    borderColor: "border-teal-200",   preview: "bg-teal-500" },
  { label: "Indigo",  color: "text-indigo-700", bgColor: "bg-indigo-50",  borderColor: "border-indigo-200", preview: "bg-indigo-500" },
  { label: "Pink",    color: "text-pink-700",   bgColor: "bg-pink-50",    borderColor: "border-pink-200",   preview: "bg-pink-500" },
  { label: "Gray",    color: "text-gray-600",   bgColor: "bg-gray-100",   borderColor: "border-gray-300",   preview: "bg-gray-400" },
];

type StatusDoc = {
  _id: Id<"jobStatuses">;
  key: string; label: string; color: string; bgColor: string;
  borderColor: string; isSystem: boolean; isActive: boolean;
  order: number; description?: string;
};

const blank = () => ({
  key: "", label: "", description: "",
  color: COLOR_OPTIONS[1].color,
  bgColor: COLOR_OPTIONS[1].bgColor,
  borderColor: COLOR_OPTIONS[1].borderColor,
});

export function JobStatusConfigPage() {
  const { user } = useAuth();
  if (user?.role !== "manager") return <Navigate to="/dashboard" replace />;

  const statuses = (useQuery(api.jobStatuses.listAll) ?? []) as StatusDoc[];
  const seed   = useMutation(api.jobStatuses.seed);
  const create = useMutation(api.jobStatuses.create);
  const update = useMutation(api.jobStatuses.update);
  const remove = useMutation(api.jobStatuses.remove);

  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<StatusDoc | null>(null);
  const [form, setForm]       = useState(blank());
  const [saving, setSaving]   = useState(false);

  // Auto-seed defaults on first load
  useEffect(() => {
    if (statuses.length === 0) {
      seed({}).catch(() => {});
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statuses.length === 0]);

  function openAdd() { setForm(blank()); setShowAdd(true); setEditing(null); }
  function openEdit(s: StatusDoc) { setEditing(s); setForm({ key: s.key, label: s.label, description: s.description ?? "", color: s.color, bgColor: s.bgColor, borderColor: s.borderColor }); setShowAdd(true); }
  function pickColor(opt: typeof COLOR_OPTIONS[0]) { setForm(f => ({ ...f, color: opt.color, bgColor: opt.bgColor, borderColor: opt.borderColor })); }

  async function handleSave() {
    if (!form.label.trim()) { toast.error("Label is required"); return; }
    setSaving(true);
    try {
      if (editing) {
        await update({ id: editing._id, label: form.label, color: form.color, bgColor: form.bgColor, borderColor: form.borderColor, description: form.description || undefined });
        toast.success("Status updated");
      } else {
        if (!form.key.trim()) { toast.error("Key is required"); setSaving(false); return; }
        const key = form.key.trim().toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, "");
        await create({ key, label: form.label, color: form.color, bgColor: form.bgColor, borderColor: form.borderColor, description: form.description || undefined });
        toast.success("Status added");
      }
      setShowAdd(false); setEditing(null);
    } catch (e) { toast.error(String(e)); } finally { setSaving(false); }
  }

  async function handleDelete(s: StatusDoc) {
    if (s.isSystem) { toast.error("System statuses cannot be deleted"); return; }
    if (!confirm(`Delete status "${s.label}"? Jobs using this status will keep their current value.`)) return;
    try { await remove({ id: s._id }); toast.success("Status deleted"); }
    catch (e) { toast.error(String(e)); }
  }

  async function toggleActive(s: StatusDoc) {
    try {
      await update({ id: s._id, isActive: !s.isActive });
      toast.success(s.isActive ? "Status disabled" : "Status enabled");
    } catch (e) { toast.error(String(e)); }
  }

  return (
    <div className="space-y-5 max-w-4xl">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Settings2 className="size-6 text-red-600" /> Job Status Configuration
          </h1>
          <p className="text-sm text-gray-500">Manage status options available when updating job status</p>
        </div>
        <button onClick={openAdd} className="flex items-center gap-2 bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-red-700">
          <Plus className="size-4" /> Add Status
        </button>
      </div>

      {/* Info banner */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-sm text-blue-800 flex items-start gap-2">
        <Shield className="size-4 shrink-0 mt-0.5 text-blue-600" />
        <span><strong>System statuses</strong> (marked with a shield) cannot be deleted but can be disabled. Custom statuses can be fully edited or removed.</span>
      </div>

      {/* Status list */}
      <div className="bg-white dark:bg-gray-900 border dark:border-gray-700 rounded-xl overflow-hidden">
        <div className="bg-gray-50 dark:bg-gray-800 px-4 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide border-b dark:border-gray-700 grid grid-cols-12 gap-3">
          <span className="col-span-5">Status</span>
          <span className="col-span-3">Key</span>
          <span className="col-span-2 text-center">Active</span>
          <span className="col-span-2 text-right">Actions</span>
        </div>
        {statuses.length === 0 && (
          <div className="text-center py-12 text-gray-400 text-sm">Loading statuses…</div>
        )}
        {statuses.map((s) => (
          <div key={s._id} className={`grid grid-cols-12 gap-3 px-4 py-3 items-center border-b last:border-0 ${!s.isActive ? "opacity-50" : ""}`}>
            <div className="col-span-5 flex items-center gap-2">
              <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${s.bgColor} ${s.color} ${s.borderColor}`}>
                {s.label}
              </span>
              {s.isSystem && <Shield className="size-3.5 text-blue-500 shrink-0" aria-label="System status" />}
              {s.description && <span className="text-xs text-gray-400 truncate hidden sm:inline">{s.description}</span>}
            </div>
            <div className="col-span-3">
              <span className="font-mono text-xs text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded">{s.key}</span>
            </div>
            <div className="col-span-2 flex justify-center">
              <button onClick={() => toggleActive(s)} className={`transition-colors ${s.isActive ? "text-green-500 hover:text-green-700" : "text-gray-300 hover:text-gray-500"}`}>
                {s.isActive ? <ToggleRight className="size-6" /> : <ToggleLeft className="size-6" />}
              </button>
            </div>
            <div className="col-span-2 flex justify-end items-center gap-1.5">
              <button onClick={() => openEdit(s)} className="p-1.5 hover:bg-gray-100 rounded-lg text-gray-500 hover:text-gray-700">
                <Pencil className="size-3.5" />
              </button>
              {!s.isSystem && (
                <button onClick={() => handleDelete(s)} className="p-1.5 hover:bg-red-50 rounded-lg text-red-400 hover:text-red-600">
                  <Trash2 className="size-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Add/Edit Modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-md shadow-2xl border dark:border-gray-700">
            <div className="flex items-center justify-between p-5 border-b">
              <h2 className="font-semibold text-lg">{editing ? "Edit Status" : "Add Status"}</h2>
              <button onClick={() => setShowAdd(false)}><X className="size-5 text-gray-400" /></button>
            </div>
            <div className="p-5 space-y-4">
              {!editing && (
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Status Key <span className="text-gray-400">(lowercase, no spaces)</span></label>
                  <input
                    value={form.key}
                    onChange={e => setForm(f => ({ ...f, key: e.target.value.toLowerCase().replace(/\s+/g, "_") }))}
                    placeholder="e.g. on_hold"
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 font-mono"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Display Label *</label>
                <input
                  value={form.label}
                  onChange={e => setForm(f => ({ ...f, label: e.target.value }))}
                  placeholder="e.g. On Hold"
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Description <span className="text-gray-400">(optional)</span></label>
                <input
                  value={form.description}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                  placeholder="Brief description of when to use this status"
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-2">Color</label>
                <div className="flex flex-wrap gap-2">
                  {COLOR_OPTIONS.map(opt => (
                    <button
                      key={opt.label}
                      onClick={() => pickColor(opt)}
                      title={opt.label}
                      className={`w-7 h-7 rounded-full ${opt.preview} transition-all ${form.bgColor === opt.bgColor ? "ring-2 ring-offset-2 ring-gray-400 scale-110" : "hover:scale-110"}`}
                    />
                  ))}
                </div>
                {/* Preview */}
                <div className="mt-3">
                  <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${form.bgColor} ${form.color} ${form.borderColor}`}>
                    {form.label || "Preview"}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex gap-2 p-5 border-t">
              <button onClick={() => setShowAdd(false)} className="flex-1 border rounded-lg py-2 text-sm hover:bg-gray-50">Cancel</button>
              <button onClick={handleSave} disabled={saving} className="flex-1 bg-red-600 text-white rounded-lg py-2 text-sm font-semibold hover:bg-red-700 disabled:opacity-50 flex items-center justify-center gap-2">
                <Save className="size-4" /> {saving ? "Saving…" : editing ? "Save Changes" : "Add Status"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
