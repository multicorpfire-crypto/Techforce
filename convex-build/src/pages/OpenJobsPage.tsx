import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Building2, Bot, CheckCircle2, ListTodo, MapPin, Plus, User, Zap, X } from "lucide-react";
import { toast } from "sonner";
import { JobSearchBar, applyJobSearch, type JobSearchCriteria } from "@/components/JobSearchBar";
import { AddJobDialog } from "@/components/AddJobDialog";

const CERTS = ["suppression","sprinkler","extinguisher","helper","admin","any"];
const PRIORITIES = ["low","medium","high","urgent"];

export function OpenJobsPage() {
  const { user } = useAuth();
  const orgId = user?.organizationId as any;
  const openJobs   = (useQuery(api.openJobs.list, { organizationId: orgId })    ?? []) as any[];
  const employees  = (useQuery(api.employees.list, { organizationId: orgId })   ?? []) as any[];
  const customers  = (useQuery(api.customers.list, { organizationId: orgId })   ?? []) as any[];
  const rawSvcTypes = (useQuery(api.serviceTypes.listActive) ?? []) as any[];
  const dynamicServiceTypes = rawSvcTypes.map((s: any) => s.label);
  const [showForm, setShowForm] = useState(false);
  const [addJobOpen, setAddJobOpen] = useState(false);
  const [searchCriteria, setSearchCriteria] = useState<JobSearchCriteria>({ c1: { type: "", value: "" }, c2: { type: "", value: "" }, freeText: "" });

  const EMPTY_FORM = { title: "", customerId: "", clientName: "", clientAddress: "", zipCode: "", certRequired: "suppression", priority: "medium", notes: "" };
  const [form, setForm] = useState(EMPTY_FORM);

  const createJob   = useMutation(api.openJobs.create);
  const removeJob   = useMutation(api.openJobs.remove);
  const autoAssign  = useMutation(api.openJobs.autoAssign);
  const fillShopDays = useMutation(api.openJobs.fillShopDays);
  const [assignReport, setAssignReport] = useState<{ assigned: number; assignments: any[] } | null>(null);

  function handleCustomerSelect(custId: string) {
    if (!custId) {
      setForm(f => ({ ...f, customerId: "", clientName: "", clientAddress: "" }));
      return;
    }
    const cust = customers.find((c: any) => c._id === custId);
    setForm(f => ({
      ...f,
      customerId: custId,
      clientName: cust?.name ?? f.clientName,
      clientAddress: cust?.address ?? f.clientAddress,
    }));
  }

  async function handleCreate() {
    if (!form.title || !form.clientName) { toast.error("Title and client required"); return; }
    try {
      await createJob({
        title: form.title,
        clientName: form.clientName,
        clientAddress: form.clientAddress || undefined,
        zipCode: form.zipCode || undefined,
        certRequired: form.certRequired,
        priority: form.priority as any,
        customerId: form.customerId ? form.customerId as Id<"customers"> : undefined,
        notes: form.notes || undefined,
        organizationId: orgId,
      });
      toast.success("Open job added");
      setShowForm(false);
      setForm(EMPTY_FORM);
    } catch (e) { toast.error(String(e)); }
  }

  async function handleAutoAssign() {
    try {
      const r = await autoAssign({});
      const count  = (r as any).assigned as number;
      const assignments = (r as any).assignments as any[] ?? [];
      if (count > 0) {
        setAssignReport({ assigned: count, assignments });
      } else {
        toast.info("No jobs to assign — all open jobs already have technicians.");
      }
    } catch (e) { toast.error(String(e)); }
  }

  async function handleFillShopDays() {
    try {
      const r = await fillShopDays({});
      toast.success(`Filled ${(r as any).assigned} shop day slots`);
    } catch (e) { toast.error(String(e)); }
  }

  const priorityColor: Record<string,string> = {
    urgent: "bg-red-100 text-red-700",
    high: "bg-orange-100 text-orange-700",
    medium: "bg-yellow-100 text-yellow-700",
    low: "bg-gray-100 text-gray-600",
  };

  return (
    <div className="space-y-5">
      {/* AI Assignment Report Modal */}
      {assignReport && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="size-10 rounded-xl bg-blue-600 flex items-center justify-center">
                <Bot className="size-5 text-white" />
              </div>
              <div>
                <h2 className="font-bold text-lg">AI Assignment Complete</h2>
                <p className="text-sm text-gray-500">{assignReport.assigned} job{assignReport.assigned !== 1 ? "s" : ""} auto-scheduled</p>
              </div>
            </div>
            <div className="space-y-3 mb-5 max-h-80 overflow-y-auto pr-1">
              {assignReport.assignments.map((asgn: any, i: number) => (
                <div key={asgn.jobId ?? i} className="rounded-xl border dark:border-gray-700 p-3 space-y-1.5 bg-gray-50 dark:bg-gray-800/60">
                  <div className="flex items-start gap-2">
                    <div className="size-5 rounded-full bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center shrink-0 mt-0.5">
                      <CheckCircle2 className="size-3 text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold truncate leading-tight">{asgn.jobTitle}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1 mt-0.5">
                        <User className="size-3 shrink-0" />{asgn.employeeName}
                        {asgn.certRequired && asgn.certRequired !== "any" && (
                          <span className="ml-1 px-1.5 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-400 text-[9px] font-medium uppercase tracking-wide">{asgn.certRequired}</span>
                        )}
                        {(asgn.priority === "urgent" || asgn.priority === "high") && (
                          <span className="px-1.5 py-0.5 rounded-full bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-400 text-[9px] font-medium uppercase tracking-wide">{asgn.priority}</span>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-1.5 ml-7">
                    <Bot className="size-3 text-blue-500 shrink-0 mt-0.5" />
                    <p className="text-[10px] text-blue-600 dark:text-blue-400 font-medium leading-snug">{asgn.reason}</p>
                  </div>
                </div>
              ))}
            </div>
            <button
              onClick={() => setAssignReport(null)}
              className="w-full bg-gray-900 dark:bg-white text-white dark:text-gray-900 rounded-xl py-2.5 text-sm font-semibold hover:opacity-90 transition-opacity"
            >
              Done
            </button>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><ListTodo className="size-6" /> Open Jobs</h1>
          <p className="text-sm text-gray-500">{openJobs.length} unscheduled</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleFillShopDays} className="flex items-center gap-2 border px-3 py-2 rounded-lg text-sm hover:bg-gray-50"><Zap className="size-4 text-amber-500" /> Fill Shop Days</button>
          <button onClick={handleAutoAssign} className="flex items-center gap-2 border px-3 py-2 rounded-lg text-sm hover:bg-gray-50"><Zap className="size-4 text-blue-500" /> Auto-Assign</button>
          <button onClick={() => setAddJobOpen(true)} className="flex items-center gap-2 bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-red-700"><Plus className="size-4" /> Add Job</button>
        </div>
      </div>

      {/* Search */}
      <JobSearchBar
        customers={customers}
        serviceTypes={dynamicServiceTypes}
        value={searchCriteria}
        onChange={setSearchCriteria}
        placeholder="Search open jobs by client, location, ZIP…"
      />

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {applyJobSearch(openJobs, searchCriteria).map((job: any) => {
          const emp = employees.find((e: any) => e._id === job.assignedEmployeeId);
          return (
            <div key={job._id} className="bg-white dark:bg-gray-900 rounded-xl border dark:border-gray-700 p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-sm truncate">{job.title}</p>
                  <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                    <Building2 className="size-3 shrink-0" />
                    {job.customerName ?? job.clientName}
                  </p>
                  {job.clientAddress && (
                    <p className="text-[11px] text-gray-400 flex items-center gap-1 mt-0.5">
                      <MapPin className="size-3 shrink-0" /> {job.clientAddress}
                    </p>
                  )}
                </div>
                <button onClick={() => removeJob({ id: job._id })} className="text-gray-400 hover:text-red-500 shrink-0"><X className="size-4" /></button>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${priorityColor[job.priority] ?? ""}`}>{job.priority}</span>
                <span className="text-xs bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full">{job.certRequired}</span>
              </div>
              {emp && <p className="text-xs text-gray-600">Assigned: <span className="font-medium">{emp.name}</span></p>}
              {job.notes && <p className="text-xs text-gray-500 italic">{job.notes}</p>}
            </div>
          );
        })}
        {openJobs.length === 0 && <p className="text-gray-400 text-sm col-span-3 text-center py-12">No open jobs</p>}
      </div>

      <AddJobDialog
        mode="open-job"
        open={addJobOpen}
        onClose={() => setAddJobOpen(false)}
        onSaved={() => setAddJobOpen(false)}
      />

      {showForm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">New Open Job</h2>
              <button onClick={() => { setShowForm(false); setForm(EMPTY_FORM); }}><X className="size-5" /></button>
            </div>

            <div>
              <label className="text-xs font-medium text-gray-600">Title *</label>
              <input className="mt-1 w-full border rounded-lg px-3 py-2 text-sm" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="e.g. Annual Extinguisher Inspection" />
            </div>

            <div>
              <label className="text-xs font-medium text-gray-600">Link to Customer (optional)</label>
              <select
                className="mt-1 w-full border rounded-lg px-3 py-2 text-sm"
                value={form.customerId}
                onChange={e => handleCustomerSelect(e.target.value)}
              >
                <option value="">— Select customer or enter manually —</option>
                {customers.map((c: any) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            </div>

            <div>
              <label className="text-xs font-medium text-gray-600">Client Name *</label>
              <input className="mt-1 w-full border rounded-lg px-3 py-2 text-sm" value={form.clientName} onChange={e => setForm(f => ({ ...f, clientName: e.target.value }))} placeholder="Auto-filled from customer or enter manually" />
            </div>

            <div>
              <label className="text-xs font-medium text-gray-600">Client Address</label>
              <input className="mt-1 w-full border rounded-lg px-3 py-2 text-sm" value={form.clientAddress} onChange={e => setForm(f => ({ ...f, clientAddress: e.target.value }))} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-gray-600">ZIP Code</label>
                <input className="mt-1 w-full border rounded-lg px-3 py-2 text-sm" value={form.zipCode} onChange={e => setForm(f => ({ ...f, zipCode: e.target.value }))} />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600">Cert Required</label>
                <select className="mt-1 w-full border rounded-lg px-3 py-2 text-sm" value={form.certRequired} onChange={e => setForm(f => ({ ...f, certRequired: e.target.value }))}>
                  {CERTS.map(c => <option key={c}>{c}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-gray-600">Priority</label>
              <select className="mt-1 w-full border rounded-lg px-3 py-2 text-sm" value={form.priority} onChange={e => setForm(f => ({ ...f, priority: e.target.value }))}>
                {PRIORITIES.map(p => <option key={p}>{p}</option>)}
              </select>
            </div>

            <div>
              <label className="text-xs font-medium text-gray-600">Notes</label>
              <textarea className="mt-1 w-full border rounded-lg px-3 py-2 text-sm" rows={2} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
            </div>

            <div className="flex gap-2 pt-2">
              <button onClick={handleCreate} className="flex-1 bg-red-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-red-700">Create</button>
              <button onClick={() => { setShowForm(false); setForm(EMPTY_FORM); }} className="flex-1 border py-2 rounded-lg text-sm hover:bg-gray-50">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
