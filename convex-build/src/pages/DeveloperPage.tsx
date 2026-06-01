import { useState } from "react";
import { useQuery, useMutation, useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  Key, CheckCircle, XCircle, Activity, RefreshCw, Plus, Eye, EyeOff,
  Copy, Trash2, Send, ToggleLeft, ToggleRight, Code2, Webhook as WebhookIcon,
  Shield, Zap, Globe, Lock, AlertTriangle, ChevronDown, ChevronRight, Info,
} from "lucide-react";
import type { Id } from "@/convex/_generated/dataModel";

const WEBHOOK_EVENT_GROUPS = [
  {
    category: "Jobs",
    color: "blue",
    bg: "bg-blue-50 dark:bg-blue-900/20",
    badge: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
    description: "Fired whenever a service job changes state — use to sync your CRM, dispatch boards, or notify field teams.",
    events: ["job.created", "job.updated", "job.completed", "job.assigned", "job.unassigned", "job.cancelled", "job.returned", "job.rescheduled", "job.status_changed"],
  },
  {
    category: "Recurring Jobs",
    color: "indigo",
    bg: "bg-indigo-50 dark:bg-indigo-900/20",
    badge: "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400",
    description: "Recurring schedule lifecycle — trigger compliance reminders or billing cycles in external systems.",
    events: ["recurring.created", "recurring.updated", "recurring.triggered", "recurring.completed"],
  },
  {
    category: "Invoices",
    color: "green",
    bg: "bg-green-50 dark:bg-green-900/20",
    badge: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
    description: "Billing events — connect to QuickBooks, Xero, or Stripe to automate your accounting workflow.",
    events: ["invoice.created", "invoice.updated", "invoice.sent", "invoice.paid", "invoice.overdue", "invoice.voided"],
  },
  {
    category: "Payments",
    color: "emerald",
    bg: "bg-emerald-50 dark:bg-emerald-900/20",
    badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
    description: "Payment transaction events — trigger refund workflows or reconciliation jobs.",
    events: ["payment.received", "payment.failed", "payment.refunded"],
  },
  {
    category: "Customers",
    color: "amber",
    bg: "bg-amber-50 dark:bg-amber-900/20",
    badge: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
    description: "Customer record changes — keep your CRM or customer portal in sync automatically.",
    events: ["customer.created", "customer.updated", "customer.deactivated", "customer.service_requested"],
  },
  {
    category: "Employees",
    color: "orange",
    bg: "bg-orange-50 dark:bg-orange-900/20",
    badge: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
    description: "Workforce changes — sync to HR, payroll, or access-control systems.",
    events: ["employee.created", "employee.updated", "employee.role_changed", "employee.deactivated", "employee.clocked_in", "employee.clocked_out"],
  },
  {
    category: "Service Requests",
    color: "purple",
    bg: "bg-purple-50 dark:bg-purple-900/20",
    badge: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
    description: "Customer-initiated service requests — forward to dispatch or log in your ticketing system.",
    events: ["service_request.created", "service_request.fulfilled", "service_request.cancelled"],
  },
  {
    category: "Estimates",
    color: "cyan",
    bg: "bg-cyan-50 dark:bg-cyan-900/20",
    badge: "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400",
    description: "Quote lifecycle events — trigger sales workflows when estimates are accepted or rejected.",
    events: ["estimate.created", "estimate.sent", "estimate.accepted", "estimate.rejected"],
  },
  {
    category: "Time Off",
    color: "rose",
    bg: "bg-rose-50 dark:bg-rose-900/20",
    badge: "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400",
    description: "Time-off request events — sync with HR software or notify scheduling tools automatically.",
    events: ["time_off.submitted", "time_off.approved", "time_off.denied"],
  },
  {
    category: "Users & Organization",
    color: "slate",
    bg: "bg-gray-50 dark:bg-gray-800/50",
    badge: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
    description: "Account and org management events — send welcome emails, provision access, or track plan changes.",
    events: ["user.signed_up", "user.approved", "user.suspended", "org.member_invited", "org.member_joined", "org.plan_changed"],
  },
];

const ALL_WEBHOOK_EVENTS = WEBHOOK_EVENT_GROUPS.flatMap(g => g.events);

const PERMISSIONS = ["read", "write", "admin"];

function timeAgo(ts: number) {
  const d = Date.now() - ts;
  if (d < 60_000) return "just now";
  if (d < 3_600_000) return `${Math.floor(d / 60_000)}m ago`;
  if (d < 86_400_000) return `${Math.floor(d / 3_600_000)}h ago`;
  return `${Math.floor(d / 86_400_000)}d ago`;
}

function StatCard({ icon: Icon, label, value, color = "red" }: {
  icon: React.ElementType; label: string; value: number | string; color?: string;
}) {
  const colorMap: Record<string, string> = {
    red:    "bg-red-100 text-red-600 dark:bg-red-900/20 dark:text-red-400",
    green:  "bg-green-100 text-green-600 dark:bg-green-900/20 dark:text-green-400",
    blue:   "bg-blue-100 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400",
    purple: "bg-purple-100 text-purple-600 dark:bg-purple-900/20 dark:text-purple-400",
    amber:  "bg-amber-100 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400",
  };
  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-4">
      <div className="flex items-center gap-2 mb-2">
        <div className={`size-7 rounded-lg flex items-center justify-center ${colorMap[color] ?? colorMap.red}`}>
          <Icon className="size-3.5" />
        </div>
        <span className="text-xs text-gray-500 dark:text-gray-400">{label}</span>
      </div>
      <div className="text-xl font-bold text-gray-900 dark:text-white">{value}</div>
    </div>
  );
}

function ApiKeysTab({ adminName }: { adminName: string }) {
  const keys      = useQuery(api.apiKeys.list, {});
  const stats     = useQuery(api.apiKeys.getStats, {});
  const createKey = useAction(api.apiKeysNode.create);
  const revokeMut = useMutation(api.apiKeys.revoke);
  const deleteMut = useMutation(api.apiKeys.deleteKey);

  const [name, setName]         = useState("");
  const [perms, setPerms]       = useState<string[]>(["read"]);
  const [creating, setCreating] = useState(false);
  const [newKey, setNewKey]     = useState<string | null>(null);
  const [showKey, setShowKey]   = useState(false);

  function togglePerm(p: string) {
    setPerms(prev => prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p]);
  }

  async function handleCreate() {
    if (!name.trim() || perms.length === 0) { toast.error("Name and at least one permission required."); return; }
    setCreating(true);
    try {
      const result = await createKey({ name: name.trim(), permissions: perms, createdBy: adminName });
      setNewKey(result.rawKey);
      setName(""); setPerms(["read"]);
      toast.success("API key generated! Copy it now — it won't be shown again.");
    } catch {
      toast.error("Failed to create API key");
    } finally { setCreating(false); }
  }

  return (
    <div className="space-y-5">

      {/* What are API keys? */}
      <div className="bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-5">
        <div className="flex items-start gap-3">
          <div className="size-8 rounded-lg bg-amber-100 dark:bg-amber-900/40 flex items-center justify-center shrink-0 mt-0.5">
            <Key className="size-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-amber-900 dark:text-amber-300">What are API Keys?</h3>
            <p className="text-xs text-amber-800 dark:text-amber-400 leading-relaxed">
              API keys are secret credentials that let external systems — like your CRM, accounting software, or custom scripts — talk to TechForce Pro on your behalf. Every request to the REST API must include a key in its <code className="bg-amber-100 dark:bg-amber-900/40 px-1 rounded font-mono">Authorization</code> header.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
              {[
                { icon: Shield, label: "read", color: "text-blue-600", desc: "Pull jobs, customers, and invoices into external dashboards or reports." },
                { icon: Zap, label: "write", color: "text-amber-600", desc: "Create or update records from CRMs, scheduling tools, or mobile apps." },
                { icon: Lock, label: "admin", color: "text-purple-600", desc: "Full access including employee data, analytics, and webhook management." },
              ].map(p => (
                <div key={p.label} className="bg-white dark:bg-gray-900/60 rounded-lg p-3 border border-amber-100 dark:border-amber-900/30">
                  <div className={`text-xs font-bold ${p.color} uppercase mb-1`}>{p.label}</div>
                  <div className="text-[11px] text-gray-600 dark:text-gray-400 leading-relaxed">{p.desc}</div>
                </div>
              ))}
            </div>
            <div className="flex items-start gap-2 mt-2 bg-amber-100/60 dark:bg-amber-900/20 rounded-lg p-2.5">
              <AlertTriangle className="size-3.5 text-amber-600 shrink-0 mt-0.5" />
              <p className="text-[11px] text-amber-800 dark:text-amber-400">
                <strong>Keep keys secret.</strong> Never expose them in client-side JavaScript or public repos. If a key is compromised, revoke it immediately — it takes effect instantly.
              </p>
            </div>
          </div>
        </div>
      </div>

      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatCard icon={Key}         label="Total Keys"  value={stats.total}      color="purple" />
          <StatCard icon={CheckCircle} label="Active"      value={stats.active}     color="green"  />
          <StatCard icon={XCircle}     label="Revoked"     value={stats.revoked}    color="red"    />
          <StatCard icon={Activity}    label="Total Calls" value={stats.totalCalls} color="blue"   />
        </div>
      )}

      {newKey && (
        <div className="p-4 rounded-xl bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800">
          <div className="flex items-center gap-2 mb-2">
            <CheckCircle className="size-4 text-green-600" />
            <span className="text-sm font-semibold text-green-800 dark:text-green-400">API Key Generated — copy it now!</span>
          </div>
          <p className="text-xs text-green-700 dark:text-green-500 mb-2">
            This is the only time you'll see the full key. We store only a hashed version — if you lose it, you'll need to generate a new one.
          </p>
          <div className="flex items-center gap-2 bg-white dark:bg-gray-900 rounded-lg p-3 border border-green-200 dark:border-green-800">
            <code className="text-xs font-mono text-green-700 dark:text-green-400 flex-1 break-all">
              {showKey ? newKey : newKey.replace(/./g, "•")}
            </code>
            <button onClick={() => setShowKey(v => !v)} className="text-gray-400 hover:text-gray-600">
              {showKey ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
            <button onClick={() => { navigator.clipboard.writeText(newKey); toast.success("Copied!"); }} className="text-gray-400 hover:text-blue-600">
              <Copy className="size-4" />
            </button>
          </div>
          <button onClick={() => setNewKey(null)} className="text-xs text-green-700 dark:text-green-500 mt-2 hover:underline">
            I've saved my key — dismiss
          </button>
        </div>
      )}

      <div className="bg-gray-50 dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-1">Generate New API Key</h3>
        <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">Give each integration its own key so you can revoke access to one system without breaking others.</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div className="sm:col-span-2">
            <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1.5">Key Name <span className="text-gray-400">(describe what this key is for)</span></label>
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Zapier Integration, Mobile App, QuickBooks Sync"
              className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>
          <button
            onClick={handleCreate}
            disabled={creating || !name.trim() || perms.length === 0}
            className="flex items-center justify-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-semibold hover:bg-red-700 disabled:opacity-50"
          >
            {creating ? <RefreshCw className="size-4 animate-spin" /> : <Plus className="size-4" />}
            Generate Key
          </button>
        </div>
        <div className="mt-4">
          <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-2">Permissions — select only what this integration needs</label>
          <div className="flex gap-3">
            {PERMISSIONS.map(p => (
              <label key={p} className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={perms.includes(p)} onChange={() => togglePerm(p)} className="rounded text-red-600" />
                <span className="text-xs capitalize text-gray-700 dark:text-gray-300">{p}</span>
              </label>
            ))}
          </div>
          <div className="mt-2 space-y-1">
            <p className="text-[11px] text-gray-400"><span className="font-semibold text-blue-600 dark:text-blue-400">read</span> — list and fetch jobs, customers, invoices, open jobs, service requests</p>
            <p className="text-[11px] text-gray-400"><span className="font-semibold text-amber-600 dark:text-amber-400">write</span> — everything in read + create and update records</p>
            <p className="text-[11px] text-gray-400"><span className="font-semibold text-purple-600 dark:text-purple-400">admin</span> — everything in write + employees, analytics, webhook testing, delete operations</p>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-100 dark:border-gray-800">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Your API Keys</h3>
          <p className="text-xs text-gray-500 mt-0.5">Revoke a key the moment it's no longer needed or if you suspect it was exposed.</p>
        </div>
        {!keys?.length ? (
          <div className="py-12 text-center text-xs text-gray-400">No API keys yet. Generate your first key above.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-100 dark:border-gray-800">
                  {["Name", "Key Prefix", "Permissions", "Status", "Calls", "Last Used", ""].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-gray-500 font-semibold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                {keys.map((k: any) => (
                  <tr key={k._id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/30">
                    <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">{k.name}</td>
                    <td className="px-4 py-3 font-mono text-gray-500">{k.keyPrefix}…</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1 flex-wrap">
                        {k.permissions.map((p: any) => (
                          <span key={p} className="px-1.5 py-0.5 bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 rounded text-[10px] font-medium capitalize">{p}</span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {k.isActive
                        ? <span className="text-green-600 dark:text-green-400 font-medium">Active</span>
                        : <span className="text-red-500 font-medium">Revoked</span>}
                    </td>
                    <td className="px-4 py-3 text-gray-500">{k.callCount?.toLocaleString() ?? 0}</td>
                    <td className="px-4 py-3 text-gray-400">{k.lastUsedAt ? timeAgo(k.lastUsedAt) : "Never"}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        {k.isActive && (
                          <button
                            onClick={async () => { await revokeMut({ id: k._id, revokedBy: adminName }); toast.success("Key revoked."); }}
                            className="flex items-center gap-1 px-2 py-1 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/20 rounded text-[10px] font-medium"
                          >
                            <XCircle className="size-3" /> Revoke
                          </button>
                        )}
                        <button
                          onClick={async () => {
                            if (!confirm("Permanently delete this key? This cannot be undone.")) return;
                            await deleteMut({ id: k._id, deletedBy: adminName });
                            toast.success("Key deleted.");
                          }}
                          className="flex items-center gap-1 px-2 py-1 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded text-[10px] font-medium"
                        >
                          <Trash2 className="size-3" /> Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function WebhooksTab({ adminName }: { adminName: string }) {
  const webhooks   = useQuery(api.webhooks.list, {});
  const events     = useQuery(api.webhooks.listEvents, { limit: 50 });
  const createMut  = useMutation(api.webhooks.create);
  const updateMut  = useMutation(api.webhooks.update);
  const removeMut  = useMutation(api.webhooks.remove);
  const testAction = useAction(api.webhooksNode.test);

  const [name,    setName]    = useState("");
  const [url,     setUrl]     = useState("");
  const [secret,  setSecret]  = useState("");
  const [evts,    setEvts]    = useState<string[]>(["job.created"]);
  const [saving,  setSaving]  = useState(false);
  const [testing, setTesting] = useState<string | null>(null);
  const [openGroups, setOpenGroups] = useState<string[]>(["Jobs"]);

  function toggleEvent(e: string) {
    setEvts(prev => prev.includes(e) ? prev.filter(x => x !== e) : [...prev, e]);
  }
  function toggleGroup(category: string) {
    setOpenGroups(prev => prev.includes(category) ? prev.filter(x => x !== category) : [...prev, category]);
  }
  function selectGroup(groupEvents: string[], select: boolean) {
    if (select) setEvts(prev => [...new Set([...prev, ...groupEvents])]);
    else setEvts(prev => prev.filter(e => !groupEvents.includes(e)));
  }

  async function handleCreate() {
    if (!name || !url || !secret || evts.length === 0) { toast.error("All fields required."); return; }
    setSaving(true);
    try {
      await createMut({ name, url, events: evts, secret, createdBy: adminName });
      setName(""); setUrl(""); setSecret(""); setEvts(["job.created"]);
      toast.success("Webhook created!");
    } catch { toast.error("Failed to create webhook"); }
    finally { setSaving(false); }
  }

  async function handleTest(id: string) {
    setTesting(id);
    try {
      const r = await testAction({ id: id as Id<"webhooks"> });
      if (r.success) toast.success(`Test delivered! Status: ${r.status}`);
      else toast.error(`Test failed: ${r.error ?? "Unknown error"}`);
    } catch { toast.error("Test failed"); }
    finally { setTesting(null); }
  }

  return (
    <div className="space-y-5">

      {/* What are Webhooks? */}
      <div className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 border border-blue-200 dark:border-blue-800 rounded-xl p-5">
        <div className="flex items-start gap-3">
          <div className="size-8 rounded-lg bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center shrink-0 mt-0.5">
            <WebhookIcon className="size-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-blue-900 dark:text-blue-300">What are Webhooks?</h3>
            <p className="text-xs text-blue-800 dark:text-blue-400 leading-relaxed">
              Webhooks are <strong>real-time push notifications</strong> — instead of your app repeatedly asking TechForce "did anything change?" (polling), we push a notification to your server the moment an event happens, like a job being completed or an invoice being paid.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-1">
              <div className="bg-white dark:bg-gray-900/60 rounded-lg p-3 border border-blue-100 dark:border-blue-900/30">
                <div className="text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1 flex items-center gap-1.5">
                  <Zap className="size-3 text-blue-500" /> When to use Webhooks
                </div>
                <ul className="text-[11px] text-gray-600 dark:text-gray-400 space-y-1 leading-relaxed">
                  <li>• Sync to QuickBooks when invoices are paid</li>
                  <li>• Notify Slack when a job is completed</li>
                  <li>• Update your CRM when customers change</li>
                  <li>• Trigger billing when recurring jobs fire</li>
                </ul>
              </div>
              <div className="bg-white dark:bg-gray-900/60 rounded-lg p-3 border border-blue-100 dark:border-blue-900/30">
                <div className="text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1 flex items-center gap-1.5">
                  <Globe className="size-3 text-amber-500" /> When to use the REST API
                </div>
                <ul className="text-[11px] text-gray-600 dark:text-gray-400 space-y-1 leading-relaxed">
                  <li>• Import bulk data on demand</li>
                  <li>• Build a custom reporting dashboard</li>
                  <li>• Create jobs from a customer intake form</li>
                  <li>• Pull analytics into a BI tool</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-gray-50 dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-1">Add Webhook Endpoint</h3>
        <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">Register a URL on your server. TechForce will POST a signed JSON payload to it whenever the selected events fire.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1.5">Name</label>
            <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Slack Notifications, QuickBooks Sync"
              className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-red-500" />
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1.5">Endpoint URL</label>
            <input value={url} onChange={e => setUrl(e.target.value)} placeholder="https://your-server.com/webhooks/techforce"
              className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-red-500" />
          </div>
        </div>

        {/* Signing Secret — with explanation */}
        <div className="mb-4">
          <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1.5">
            Signing Secret
            <span className="ml-1 text-gray-400 font-normal">— proves the request came from TechForce, not a third party</span>
          </label>
          <input value={secret} onChange={e => setSecret(e.target.value)} placeholder="Pick any random string, e.g. wh_live_abc123xyz"
            className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-red-500" />
          <p className="text-[11px] text-gray-400 mt-1.5 leading-relaxed">
            We sign every delivery with HMAC-SHA256 using this secret and include the result in the <code className="bg-gray-100 dark:bg-gray-800 px-1 rounded">X-TechForce-Signature</code> header. Your server should verify this before processing the payload — see the API Reference tab for verification code.
          </p>
        </div>

        {/* Grouped event picker */}
        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-medium text-gray-600 dark:text-gray-400">Events to Subscribe</label>
            <div className="flex gap-2">
              <button onClick={() => setEvts(ALL_WEBHOOK_EVENTS)} className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline">Select All</button>
              <span className="text-gray-300 dark:text-gray-600">·</span>
              <button onClick={() => setEvts([])} className="text-[11px] text-gray-500 hover:underline">Clear</button>
            </div>
          </div>
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {WEBHOOK_EVENT_GROUPS.map(group => {
              const isOpen = openGroups.includes(group.category);
              const selectedCount = evts.filter(e => group.events.includes(e)).length;
              const allSelected = selectedCount === group.events.length;
              return (
                <div key={group.category} className={`rounded-lg border ${isOpen ? "border-gray-200 dark:border-gray-700" : "border-gray-100 dark:border-gray-800"}`}>
                  <div
                    className="flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/50 rounded-lg"
                    onClick={() => toggleGroup(group.category)}
                  >
                    {isOpen ? <ChevronDown className="size-3 text-gray-400 shrink-0" /> : <ChevronRight className="size-3 text-gray-400 shrink-0" />}
                    <span className="text-xs font-semibold text-gray-700 dark:text-gray-300 flex-1">{group.category}</span>
                    {selectedCount > 0 && (
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${group.badge}`}>
                        {selectedCount}/{group.events.length}
                      </span>
                    )}
                    <button
                      onClick={e => { e.stopPropagation(); selectGroup(group.events, !allSelected); }}
                      className="text-[10px] text-blue-600 dark:text-blue-400 hover:underline shrink-0"
                    >
                      {allSelected ? "Deselect" : "Select all"}
                    </button>
                  </div>
                  {isOpen && (
                    <div className={`px-3 pb-3 ${group.bg} rounded-b-lg`}>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400 mb-2">{group.description}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {group.events.map(e => (
                          <button key={e} type="button" onClick={() => toggleEvent(e)}
                            className={`px-2 py-1 rounded text-[11px] font-mono font-medium border transition-all ${
                              evts.includes(e)
                                ? "bg-red-600 text-white border-red-600"
                                : "bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-gray-300"
                            }`}
                          >{e}</button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <p className="text-[11px] text-gray-400 mt-2">
            {evts.length === 0 ? "Select at least one event." : `${evts.length} event${evts.length !== 1 ? "s" : ""} selected.`}
          </p>
        </div>

        <button onClick={handleCreate} disabled={saving}
          className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-semibold hover:bg-red-700 disabled:opacity-50"
        >
          {saving ? <RefreshCw className="size-4 animate-spin" /> : <Plus className="size-4" />}
          Add Webhook
        </button>
      </div>

      {!!webhooks?.length && (
        <div className="space-y-3">
          {webhooks.map((h: any) => (
            <div key={h._id} className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-semibold text-sm text-gray-900 dark:text-white">{h.name}</span>
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${h.isActive ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" : "bg-gray-100 dark:bg-gray-800 text-gray-500"}`}>
                      {h.isActive ? "Active" : "Disabled"}
                    </span>
                  </div>
                  <code className="text-xs text-gray-500 break-all">{h.url}</code>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {h.events.map((e: any) => (
                      <span key={e} className="px-1.5 py-0.5 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 rounded text-[10px] font-mono">{e}</span>
                    ))}
                  </div>
                  <div className="flex gap-4 mt-2 text-[10px] text-gray-400">
                    <span>✓ {h.successCount} delivered</span>
                    <span>✗ {h.failureCount} failed</span>
                    {h.lastTriggeredAt && <span>Last: {timeAgo(h.lastTriggeredAt)}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button onClick={() => handleTest(h._id)} disabled={testing === h._id}
                    className="flex items-center gap-1 px-2.5 py-1.5 text-xs bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/30 disabled:opacity-50"
                    title="Send a test payload to verify your server receives and processes it correctly"
                  >
                    {testing === h._id ? <RefreshCw className="size-3 animate-spin" /> : <Send className="size-3" />}
                    Test
                  </button>
                  <button
                    onClick={async () => { await updateMut({ id: h._id, isActive: !h.isActive }); toast.success(h.isActive ? "Disabled." : "Enabled."); }}
                    className="p-1.5 text-gray-400 hover:text-gray-600"
                    title={h.isActive ? "Disable this webhook" : "Enable this webhook"}
                  >
                    {h.isActive ? <ToggleRight className="size-5 text-green-500" /> : <ToggleLeft className="size-5" />}
                  </button>
                  <button onClick={async () => { await removeMut({ id: h._id }); toast.success("Webhook removed."); }}
                    className="p-1.5 text-gray-400 hover:text-red-600"
                    title="Remove this webhook endpoint"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {!!events?.length && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
          <div className="px-5 py-3 border-b border-gray-100 dark:border-gray-800">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Recent Delivery Log</h3>
            <p className="text-xs text-gray-500 mt-0.5">Check here if events aren't reaching your server — failures show the HTTP response code or error.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-100 dark:border-gray-800">
                  {["Event", "Status", "Response", "Time"].map(h => (
                    <th key={h} className="text-left px-4 py-2 text-gray-500 font-semibold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                {events.slice(0, 20).map((e: any) => (
                  <tr key={e._id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/30">
                    <td className="px-4 py-2 font-mono text-gray-600 dark:text-gray-300">{e.event}</td>
                    <td className="px-4 py-2">
                      {e.status === "success"
                        ? <span className="text-green-600 dark:text-green-400">✓ Success</span>
                        : <span className="text-red-500">✗ Failed</span>}
                    </td>
                    <td className="px-4 py-2 text-gray-400">{e.responseCode ?? e.errorMessage ?? "—"}</td>
                    <td className="px-4 py-2 text-gray-400">{timeAgo(e.attemptedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

const ENDPOINT_GROUPS = [
  {
    category: "System",
    icon: "🔧",
    color: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
    description: "Health and discovery — no API key required. Use the health endpoint in uptime monitors.",
    endpoints: [
      { method: "GET",  path: "/api/v1/healthz", auth: "None", description: "Ping to check uptime. Returns 200 OK when the API is healthy.", note: "Safe to call from monitoring tools like UptimeRobot without an API key." },
      { method: "GET",  path: "/api/v1",          auth: "None", description: "Returns the full endpoint reference as JSON — useful for generating client SDKs.", note: null },
      { method: "GET",  path: "/api/v1/me",        auth: "Any",  description: "Returns the name, permissions, call count, and status of the authenticated key.", note: "Use this to verify a key works before starting an integration." },
    ],
  },
  {
    category: "Jobs",
    icon: "🔧",
    color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
    description: "Service jobs are the core of TechForce — from scheduling to completion. Every job has a customer, a service type, and an assigned technician.",
    endpoints: [
      { method: "GET",    path: "/api/v1/jobs",      auth: "read",  description: "List all jobs for your organization. Filter with ?status=scheduled|in_progress|completed|cancelled or ?date=YYYY-MM-DD.", note: null },
      { method: "POST",   path: "/api/v1/jobs",       auth: "write", description: "Schedule a new job. Provide customerId, serviceType, and scheduledDate. Optionally include assignedEmployeeId, priority, and revenue.", note: "If revenue is omitted, it is auto-populated from your customer pricing table." },
      { method: "GET",    path: "/api/v1/jobs/:id",   auth: "read",  description: "Fetch full details for a single job including status, assigned tech, notes, revenue, and timestamps.", note: null },
      { method: "PUT",    path: "/api/v1/jobs/:id",   auth: "write", description: "Update any job field: status, assignedEmployeeId, notes, revenue, scheduledDate, or priority.", note: "⚡ Setting status='completed' automatically creates a draft invoice for the job." },
      { method: "DELETE", path: "/api/v1/jobs/:id",   auth: "admin", description: "Permanently remove a job record. Prefer setting status='cancelled' to retain the audit trail.", note: null },
    ],
  },
  {
    category: "Open Jobs",
    icon: "📋",
    color: "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400",
    description: "Unscheduled work waiting to be assigned — the priority queue. Push work here from external systems and it appears in the AI scheduling queue.",
    endpoints: [
      { method: "GET",  path: "/api/v1/open-jobs",  auth: "read",  description: "List the unscheduled job queue with urgency level, compliance status, and days overdue.", note: null },
      { method: "POST", path: "/api/v1/open-jobs",  auth: "write", description: "Add work to the open queue. Use this from a CRM or customer intake form to push service requests into TechForce without manually scheduling.", note: null },
    ],
  },
  {
    category: "Customers",
    icon: "🏢",
    color: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
    description: "The businesses your team services. Customers have contacts, facilities, pricing tiers, and compliance schedules.",
    endpoints: [
      { method: "GET",  path: "/api/v1/customers",     auth: "read",  description: "List all customers with contact info, facility type, and compliance status.", note: null },
      { method: "POST", path: "/api/v1/customers",      auth: "write", description: "Create a new customer. Required: name, facilityType, address. Optional: contactName, contactPhone, inspectionFrequency.", note: null },
      { method: "GET",  path: "/api/v1/customers/:id",  auth: "read",  description: "Full customer details including service history summary and next service due date.", note: null },
      { method: "PUT",  path: "/api/v1/customers/:id",  auth: "write", description: "Update customer details — address, contact info, pricing tier, or compliance settings.", note: null },
    ],
  },
  {
    category: "Invoices",
    icon: "🧾",
    color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
    description: "Billing records auto-generated when jobs are completed. Connect to your accounting software via webhooks for hands-free reconciliation.",
    endpoints: [
      { method: "GET",  path: "/api/v1/invoices",     auth: "read",  description: "List invoices. Filter by ?status=draft|sent|paid|overdue|void.", note: null },
      { method: "POST", path: "/api/v1/invoices",      auth: "write", description: "Manually create an invoice. Most invoices are auto-created on job completion — use this for adjustments or standalone billing.", note: null },
      { method: "GET",  path: "/api/v1/invoices/:id",  auth: "read",  description: "Fetch a single invoice with line items, amount due, and payment status.", note: null },
      { method: "PUT",  path: "/api/v1/invoices/:id",  auth: "write", description: "Update an invoice — change status, amount, or notes.", note: "⚡ Setting status='paid' fires an invoice.paid webhook to all subscribed endpoints." },
    ],
  },
  {
    category: "Employees",
    icon: "👷",
    color: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
    description: "Your workforce — technicians, supervisors, and admins. Employee data is sensitive; admin permission required.",
    endpoints: [
      { method: "GET",  path: "/api/v1/employees",     auth: "admin", description: "List all active employees with role, certifications, salary, billing rate, and YTD utilization.", note: "Treat this data as sensitive — never expose it to client-facing apps." },
      { method: "POST", path: "/api/v1/employees",      auth: "admin", description: "Create a new employee record. Required: name, role, certifications. Salary and billing rate feed profit calculations.", note: null },
      { method: "GET",  path: "/api/v1/employees/:id",  auth: "admin", description: "Full employee profile including shop days used, utilization YTD, and assignment history.", note: null },
    ],
  },
  {
    category: "Service Requests",
    icon: "📝",
    color: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
    description: "Customer-initiated requests for service. Use this to receive requests from your website or customer portal and route them into TechForce.",
    endpoints: [
      { method: "GET",  path: "/api/v1/service-requests",  auth: "read",  description: "List all service requests with requester info, service type, preferred dates, and fulfillment status.", note: null },
      { method: "POST", path: "/api/v1/service-requests",  auth: "write", description: "Submit a service request from an external form or customer portal.", note: null },
    ],
  },
  {
    category: "Time Off",
    icon: "🏖️",
    color: "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400",
    description: "Employee time-off requests and manager approvals. Sync with your HR system to prevent scheduling conflicts.",
    endpoints: [
      { method: "GET",  path: "/api/v1/time-off",   auth: "admin", description: "List all time-off requests with status, dates, type, and approval info.", note: null },
      { method: "POST", path: "/api/v1/time-off",    auth: "write", description: "Submit a time-off request. Required: employeeId, startDate, endDate, type (vacation/sick/personal).", note: null },
    ],
  },
  {
    category: "Analytics",
    icon: "📊",
    color: "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400",
    description: "High-level business metrics — the same data powering the Manager dashboard. Ideal for external BI tools and executive reports.",
    endpoints: [
      { method: "GET", path: "/api/v1/analytics", auth: "admin", description: "Full snapshot: revenue, job counts, employee utilization, invoice aging, and profit metrics.", note: "Pull this into Tableau, Power BI, or any BI tool for custom reporting." },
    ],
  },
  {
    category: "Developer Tools",
    icon: "🛠️",
    color: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
    description: "Utilities for testing and validating your integration.",
    endpoints: [
      { method: "POST", path: "/api/v1/webhooks/test", auth: "admin", description: "Manually fire a test webhook payload to a registered endpoint. Use webhookId from your Webhooks tab.", note: "Validate your server's signature verification without waiting for a real event to occur." },
    ],
  },
];

function ApiReferenceTab() {
  const BASE = "https://quixotic-partridge-824.convex.site";

  const methodColor = (m: string) =>
    m === "GET"    ? "text-blue-600 bg-blue-50 dark:bg-blue-900/20 dark:text-blue-400"
    : m === "POST"   ? "text-green-600 bg-green-50 dark:bg-green-900/20 dark:text-green-400"
    : m === "PUT"    ? "text-amber-600 bg-amber-50 dark:bg-amber-900/20 dark:text-amber-400"
    : "text-red-600 bg-red-50 dark:bg-red-900/20 dark:text-red-400";

  const authColor = (a: string) =>
    a === "None"   ? "text-gray-400 dark:text-gray-500"
    : a === "admin"  ? "text-purple-600 dark:text-purple-400 font-semibold"
    : a === "write"  ? "text-amber-600 dark:text-amber-400 font-semibold"
    : "text-blue-600 dark:text-blue-400 font-semibold";

  function copyCode(code: string) { navigator.clipboard.writeText(code); toast.success("Copied!"); }

  return (
    <div className="space-y-6">

      {/* Intro */}
      <div className="bg-gradient-to-br from-gray-900 to-gray-800 rounded-xl p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div className="size-8 rounded-lg bg-red-600 flex items-center justify-center shrink-0">
            <Code2 className="size-4 text-white" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">TechForce REST API</h3>
            <p className="text-xs text-gray-300 mt-1 leading-relaxed">
              A full REST API lets external software — accounting tools, CRMs, mobile apps, automation platforms — read and write TechForce data securely. Every response is scoped to your organization; no other org's data is ever accessible.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <div className="text-[10px] text-gray-500 mb-1.5 font-medium uppercase tracking-wide">Base URL</div>
            <div className="flex items-center justify-between gap-2 bg-black/30 rounded-lg px-3 py-2">
              <code className="text-green-400 font-mono text-xs">{BASE}/api/v1</code>
              <button onClick={() => copyCode(`${BASE}/api/v1`)} className="text-gray-500 hover:text-white shrink-0">
                <Copy className="size-3.5" />
              </button>
            </div>
          </div>
          <div>
            <div className="text-[10px] text-gray-500 mb-1.5 font-medium uppercase tracking-wide">Authentication Header</div>
            <div className="flex items-center justify-between gap-2 bg-black/30 rounded-lg px-3 py-2">
              <code className="text-green-400 font-mono text-xs">Authorization: Bearer YOUR_KEY</code>
              <button onClick={() => copyCode("Authorization: Bearer YOUR_KEY")} className="text-gray-500 hover:text-white shrink-0">
                <Copy className="size-3.5" />
              </button>
            </div>
          </div>
        </div>
        <div className="flex items-start gap-2 bg-blue-900/30 border border-blue-800/50 rounded-lg p-3">
          <Info className="size-3.5 text-blue-400 mt-0.5 shrink-0" />
          <p className="text-[11px] text-blue-300 leading-relaxed">
            All responses are JSON. Successful requests return <code className="bg-blue-900/40 px-1 rounded">2xx</code>. Errors return a JSON object with an <code className="bg-blue-900/40 px-1 rounded">error</code> field explaining what went wrong.
          </p>
        </div>
      </div>

      {/* Endpoint groups */}
      <div className="space-y-5">
        {ENDPOINT_GROUPS.map(group => (
          <div key={group.category} className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
            <div className="px-5 py-3 border-b border-gray-100 dark:border-gray-800 flex items-center gap-2">
              <span className="text-base">{group.icon}</span>
              <div className="flex-1">
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">{group.category}</h3>
                <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">{group.description}</p>
              </div>
            </div>
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-100 dark:border-gray-800">
                  {["Method", "Endpoint", "Permission", "What it does"].map(h => (
                    <th key={h} className="text-left px-4 py-2.5 text-gray-500 font-semibold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                {group.endpoints.map(ep => (
                  <tr key={ep.path + ep.method} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/30">
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono ${methodColor(ep.method)}`}>{ep.method}</span>
                    </td>
                    <td className="px-4 py-3 font-mono text-gray-600 dark:text-gray-300 text-[11px]">{ep.path}</td>
                    <td className={`px-4 py-3 capitalize text-[11px] ${authColor(ep.auth)}`}>{ep.auth}</td>
                    <td className="px-4 py-3 text-gray-500 dark:text-gray-400">
                      <div>{ep.description}</div>
                      {ep.note && (
                        <div className="mt-1 text-[10px] text-amber-600 dark:text-amber-400 flex items-start gap-1">
                          <span className="shrink-0">↳</span>{ep.note}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>

      {/* Webhook signature verification */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-1">Webhook Signature Verification</h3>
        <p className="text-xs text-gray-500 dark:text-gray-400 mb-3 leading-relaxed">
          Every webhook delivery includes an <code className="bg-gray-100 dark:bg-gray-800 px-1 rounded font-mono">X-TechForce-Signature</code> header containing an HMAC-SHA256 hash of the raw request body, signed with your webhook's secret. <strong>Always verify this before processing the payload</strong> — it proves the request came from TechForce, not an attacker spoofing your endpoint.
        </p>
        <div className="bg-gray-900 rounded-lg p-4">
          <pre className="text-xs text-green-400 font-mono whitespace-pre overflow-x-auto">{`// Node.js / Express
const crypto = require('crypto');

function verifyWebhook(rawBody, signatureHeader, secret) {
  // Re-compute the expected signature using your secret
  const expected = 'sha256=' + crypto
    .createHmac('sha256', secret)
    .update(rawBody)            // rawBody must be the raw Buffer, not parsed JSON
    .digest('hex');

  // Use timingSafeEqual to prevent timing attacks
  return crypto.timingSafeEqual(
    Buffer.from(signatureHeader),
    Buffer.from(expected)
  );
}

// In your Express webhook handler:
app.post('/webhooks/techforce', express.raw({ type: 'application/json' }), (req, res) => {
  const sig = req.headers['x-techforce-signature'];
  if (!verifyWebhook(req.body, sig, process.env.WEBHOOK_SECRET)) {
    return res.status(401).send('Invalid signature');
  }

  const event = JSON.parse(req.body);
  console.log('Event received:', event.event, event.data);
  res.sendStatus(200); // Always respond quickly — process async if needed
});`}
          </pre>
        </div>
        <div className="mt-3 flex items-start gap-2 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-3">
          <AlertTriangle className="size-3.5 text-amber-600 shrink-0 mt-0.5" />
          <p className="text-[11px] text-amber-700 dark:text-amber-400 leading-relaxed">
            Your handler must respond with a <code className="bg-amber-100 dark:bg-amber-900/30 px-1 rounded">2xx</code> status within 10 seconds. If it times out or returns an error, TechForce will retry with exponential backoff. Offload heavy processing to a background queue so you can return 200 immediately.
          </p>
        </div>
      </div>

      {/* Webhook events grouped */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-1">Webhook Events Reference</h3>
        <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">Every event follows the same payload shape: <code className="bg-gray-100 dark:bg-gray-800 px-1 rounded font-mono">{"{ event, timestamp, data }"}</code></p>
        <div className="space-y-4">
          {WEBHOOK_EVENT_GROUPS.map(group => (
            <div key={group.category}>
              <div className="flex items-center gap-2 mb-2">
                <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${group.badge}`}>{group.category}</span>
                <span className="text-[11px] text-gray-400 dark:text-gray-500">{group.description}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {group.events.map(e => (
                  <code key={e} className="text-[11px] bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 px-2 py-1 rounded font-mono">{e}</code>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Curl examples */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Quick-Start Examples</h3>
        <div className="space-y-4">
          {[
            {
              label: "1. Verify your key works",
              note: "Always start here — confirms the key is active and shows its permissions.",
              code: `curl -H "Authorization: Bearer YOUR_KEY" \\\n  ${BASE}/api/v1/me`,
            },
            {
              label: "2. List today's jobs",
              note: "Filter by date to pull the day's schedule into an external dashboard.",
              code: `curl -H "Authorization: Bearer YOUR_KEY" \\\n  "${BASE}/api/v1/jobs?date=$(date +%Y-%m-%d)"`,
            },
            {
              label: "3. Create a customer",
              note: "Add a new facility — it will be immediately available for job scheduling.",
              code: `curl -X POST \\\n  -H "Authorization: Bearer YOUR_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"name":"Acme Corp","facilityType":"Office","address":"123 Main St","contactName":"Jane Doe","contactPhone":"555-1234"}' \\\n  ${BASE}/api/v1/customers`,
            },
            {
              label: "4. Mark an invoice as paid",
              note: "Triggers the invoice.paid webhook — use this from your payment processor's callback.",
              code: `curl -X PUT \\\n  -H "Authorization: Bearer YOUR_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"status":"paid"}' \\\n  ${BASE}/api/v1/invoices/INVOICE_ID`,
            },
            {
              label: "5. Pull analytics into a BI tool",
              note: "Full snapshot of revenue, utilization, and profit metrics — requires admin key.",
              code: `curl -H "Authorization: Bearer ADMIN_KEY" \\\n  ${BASE}/api/v1/analytics`,
            },
          ].map(({ label, note, code }) => (
            <div key={label}>
              <div className="flex items-center justify-between mb-1">
                <div>
                  <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">{label}</span>
                  <p className="text-[11px] text-gray-400 mt-0.5">{note}</p>
                </div>
                <button onClick={() => copyCode(code.replace(/\\n/g, "\n"))} className="text-gray-400 hover:text-gray-600 flex items-center gap-1 text-[10px] shrink-0 ml-4">
                  <Copy className="size-3" /> Copy
                </button>
              </div>
              <div className="bg-gray-900 rounded-lg p-3">
                <pre className="text-xs text-green-400 font-mono whitespace-pre-wrap">{code}</pre>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function DeveloperPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<"keys" | "webhooks" | "reference">("keys");
  const userName = user?.name ?? "Manager";

  const TABS = [
    { id: "keys"      as const, label: "API Keys",      icon: Key,         desc: "Manage credentials for external integrations" },
    { id: "webhooks"  as const, label: "Webhooks",      icon: WebhookIcon, desc: "Push real-time events to your servers"          },
    { id: "reference" as const, label: "API Reference", icon: Code2,       desc: "Browse all endpoints with examples"             },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-gray-900 to-red-950 px-6 py-6 rounded-xl">
        <div className="flex items-center gap-3">
          <div className="size-8 bg-red-600 rounded-lg flex items-center justify-center">
            <Code2 className="size-4 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white">Developer Hub</h1>
            <p className="text-xs text-white/50">Connect TechForce Pro to any external system via REST API or real-time Webhooks</p>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
        <div className="border-b border-gray-200 dark:border-gray-800 px-4">
          <div className="flex gap-0 overflow-x-auto">
            {TABS.map(t => (
              <button key={t.id} onClick={() => setTab(t.id)}
                className={`flex items-center gap-2 px-4 py-4 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                  tab === t.id
                    ? "border-red-600 text-red-600"
                    : "border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                }`}
              >
                <t.icon className="size-3.5" />
                {t.label}
              </button>
            ))}
          </div>
        </div>
        <div className="p-6">
          {tab === "keys"      && <ApiKeysTab adminName={userName} />}
          {tab === "webhooks"  && <WebhooksTab adminName={userName} />}
          {tab === "reference" && <ApiReferenceTab />}
        </div>
      </div>
    </div>
  );
}
