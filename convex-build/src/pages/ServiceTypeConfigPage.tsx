import { useState, useEffect } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  Plus, Trash2, ToggleRight, ToggleLeft, GripVertical, Wrench, Check, X,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";

export function ServiceTypeConfigPage() {
  const { user } = useAuth();
  const isManager = user?.role === "manager";

  const rawServiceTypes = useQuery(api.serviceTypes.list);
  const serviceTypes    = (rawServiceTypes ?? []) as any[];
  const seedFn          = useMutation(api.serviceTypes.seed);
  const createFn        = useMutation(api.serviceTypes.create);
  const updateFn        = useMutation(api.serviceTypes.update);
  const removeFn        = useMutation(api.serviceTypes.remove);

  const [newLabel,   setNewLabel]   = useState("");
  const [newDesc,    setNewDesc]    = useState("");
  const [adding,     setAdding]     = useState(false);
  const [editId,     setEditId]     = useState<string | null>(null);
  const [editLabel,  setEditLabel]  = useState("");

  // Seed on first load if Convex returns an empty array (not still loading)
  useEffect(() => {
    if (rawServiceTypes !== undefined && rawServiceTypes.length === 0) {
      seedFn({}).catch(() => {});
    }
  }, [rawServiceTypes?.length]);

  async function handleAdd() {
    if (!newLabel.trim()) return;
    try {
      await createFn({ label: newLabel.trim(), description: newDesc.trim() || undefined });
      toast.success("Service type added");
      setNewLabel("");
      setNewDesc("");
      setAdding(false);
    } catch (e) {
      toast.error(String(e));
    }
  }

  async function handleToggle(st: any) {
    try {
      await updateFn({ id: st._id as Id<"serviceTypes">, isActive: !st.isActive });
    } catch (e) {
      toast.error(String(e));
    }
  }

  async function handleRemove(st: any) {
    if (!window.confirm(`Delete "${st.label}"? This cannot be undone.`)) return;
    try {
      await removeFn({ id: st._id as Id<"serviceTypes"> });
      toast.success("Deleted");
    } catch (e) {
      toast.error(String(e));
    }
  }

  async function handleSaveEdit(st: any) {
    if (!editLabel.trim()) return;
    try {
      await updateFn({ id: st._id as Id<"serviceTypes">, label: editLabel.trim() });
      toast.success("Updated");
      setEditId(null);
    } catch (e) {
      toast.error(String(e));
    }
  }

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Wrench className="size-6 text-red-600" /> Service Type Config
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Manage the service types available when creating jobs, estimates, and recurring schedules.
        </p>
      </div>

      {/* Add new */}
      {isManager && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border dark:border-gray-700 p-4">
          {!adding ? (
            <button
              onClick={() => setAdding(true)}
              className="flex items-center gap-2 text-sm font-medium text-red-600 hover:text-red-700"
            >
              <Plus className="size-4" /> Add Service Type
            </button>
          ) : (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold">New Service Type</h3>
              <div>
                <label className="text-xs font-medium text-gray-600">Label *</label>
                <input
                  autoFocus
                  className="mt-1 w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                  value={newLabel}
                  onChange={e => setNewLabel(e.target.value)}
                  placeholder="e.g. Hydrant Flow Test"
                  onKeyDown={e => e.key === "Enter" && handleAdd()}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600">Description (optional)</label>
                <input
                  className="mt-1 w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                  value={newDesc}
                  onChange={e => setNewDesc(e.target.value)}
                  placeholder="Short description…"
                />
              </div>
              <div className="flex gap-2">
                <button
                  onClick={handleAdd}
                  disabled={!newLabel.trim()}
                  className="flex items-center gap-1.5 bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-red-700 disabled:opacity-40"
                >
                  <Check className="size-4" /> Add
                </button>
                <button
                  onClick={() => { setAdding(false); setNewLabel(""); setNewDesc(""); }}
                  className="flex items-center gap-1.5 border px-4 py-2 rounded-lg text-sm hover:bg-gray-50"
                >
                  <X className="size-4" /> Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* List */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border dark:border-gray-700 overflow-hidden">
        <div className="px-4 py-3 border-b dark:border-gray-700 bg-gray-50 dark:bg-gray-800 flex items-center justify-between">
          <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
            {serviceTypes.length} service type{serviceTypes.length !== 1 ? "s" : ""}
          </span>
          <span className="text-[10px] text-gray-400">Toggle to enable/disable without deleting</span>
        </div>

        {serviceTypes.length === 0 && (
          <div className="py-12 text-center text-gray-400 text-sm">
            <Wrench className="size-8 mx-auto mb-2 opacity-30" />
            Loading service types…
          </div>
        )}

        {serviceTypes.map((st: any) => (
          <div
            key={st._id}
            className={`flex items-center gap-3 px-4 py-3 border-b last:border-0 ${!st.isActive ? "opacity-50" : ""}`}
          >
            <GripVertical className="size-4 text-gray-300 shrink-0 cursor-grab" />

            <div className="flex-1 min-w-0">
              {editId === st._id ? (
                <div className="flex items-center gap-2">
                  <input
                    autoFocus
                    className="border rounded-lg px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 flex-1"
                    value={editLabel}
                    onChange={e => setEditLabel(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === "Enter") handleSaveEdit(st);
                      if (e.key === "Escape") setEditId(null);
                    }}
                  />
                  <button onClick={() => handleSaveEdit(st)} className="text-green-600 hover:text-green-700">
                    <Check className="size-4" />
                  </button>
                  <button onClick={() => setEditId(null)} className="text-gray-400 hover:text-gray-600">
                    <X className="size-4" />
                  </button>
                </div>
              ) : (
                <div>
                  <button
                    onClick={() => { if (isManager) { setEditId(st._id); setEditLabel(st.label); } }}
                    className={`text-sm font-medium text-left ${isManager ? "hover:text-red-600 cursor-text" : "cursor-default"}`}
                  >
                    {st.label}
                  </button>
                  {st.description && (
                    <p className="text-xs text-gray-400 truncate">{st.description}</p>
                  )}
                  <p className="text-[10px] text-gray-300 font-mono">{st.key}</p>
                </div>
              )}
            </div>

            {isManager && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => handleToggle(st)}
                  className={`transition-colors ${st.isActive ? "text-green-500 hover:text-green-700" : "text-gray-300 hover:text-gray-500"}`}
                  title={st.isActive ? "Disable" : "Enable"}
                >
                  {st.isActive ? <ToggleRight className="size-6" /> : <ToggleLeft className="size-6" />}
                </button>
                <button
                  onClick={() => handleRemove(st)}
                  className="text-gray-300 hover:text-red-500 transition-colors"
                  title="Delete"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
