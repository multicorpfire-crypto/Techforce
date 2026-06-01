import { useState } from "react";
import { useQuery, useMutation, useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  Key, CheckCircle, XCircle, Activity, RefreshCw, Plus, Eye, EyeOff,
  Copy, Trash2, Send, ToggleLeft, ToggleRight, Code2, Webhook as WebhookIcon,
} from "lucide-react";
import type { Id } from "@/convex/_generated/dataModel";

const ALL_WEBHOOK_EVENTS = [
  "job.created", "job.updated", "job.completed", "job.assigned",
  "job.unassigned", "job.cancelled", "job.returned", "job.rescheduled", "job.status_changed",
  "recurring.created", "recurring.updated", "recurring.triggered", "recurring.completed",
  "invoice.created", "invoice.updated", "invoice.sent", "invoice.paid",
  "invoice.overdue", "invoice.voided",
  "payment.received", "payment.failed", "payment.refunded",
  "customer.created", "customer.updated", "customer.deactivated", "customer.service_requested",
  "employee.created", "employee.updated", "employee.role_changed",
  "employee.deactivated", "employee.clocked_in", "employee.clocked_out",
  "service_request.created", "service_request.fulfilled", "service_request.cancelled",
  "estimate.created", "estimate.sent", "estimate.accepted", "estimate.rejected",
  "time_off.submitted", "time_off.approved", "time_off.denied",
  "user.signed_up", "user.approved", "user.suspended",
  "org.member_invited", "org.member_joined", "org.plan_changed",
];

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
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Generate New API Key</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div className="sm:col-span-2">
            <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1.5">Key Name</label>
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Zapier Integration, Mobile App, CRM Sync"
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
          <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-2">Permissions</label>
          <div className="flex gap-3">
            {PERMISSIONS.map(p => (
              <label key={p} className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={perms.includes(p)} onChange={() => togglePerm(p)} className="rounded text-red-600" />
                <span className="text-xs capitalize text-gray-700 dark:text-gray-300">{p}</span>
              </label>
            ))}
          </div>
          <p className="text-[10px] text-gray-400 mt-2">
            <strong>read</strong> — list jobs/customers/invoices · <strong>write</strong> — create/update records · <strong>admin</strong> — full access + analytics
          </p>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-100 dark:border-gray-800">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Your API Keys</h3>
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

  function toggleEvent(e: string) {
    setEvts(prev => prev.includes(e) ? prev.filter(x => x !== e) : [...prev, e]);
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
      <div className="bg-gray-50 dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Add Webhook Endpoint</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1.5">Name</label>
            <input value={name} onChange={e => setName(e.target.value)} placeholder="Slack Notifications"
              className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-red-500" />
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1.5">Endpoint URL</label>
            <input value={url} onChange={e => setUrl(e.target.value)} placeholder="https://your-app.com/webhooks/techforce"
              className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-red-500" />
          </div>
        </div>
        <div className="mb-4">
          <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1.5">Signing Secret</label>
          <input value={secret} onChange={e => setSecret(e.target.value)} placeholder="Shared secret for HMAC-SHA256 signature"
            className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-red-500" />
        </div>
        <div className="mb-4">
          <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-2">Events to Subscribe</label>
          <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto pr-1">
            {ALL_WEBHOOK_EVENTS.map(e => (
              <button key={e} type="button" onClick={() => toggleEvent(e)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-all ${
                  evts.includes(e)
                    ? "bg-red-600 text-white border-red-600"
                    : "bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-gray-300"
                }`}
              >{e}</button>
            ))}
          </div>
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
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${h.isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
                      {h.isActive ? "Active" : "Disabled"}
                    </span>
                  </div>
                  <code className="text-xs text-gray-500 break-all">{h.url}</code>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {h.events.map((e: any) => (
                      <span key={e} className="px-1.5 py-0.5 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 rounded text-[10px]">{e}</span>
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
                    className="flex items-center gap-1 px-2.5 py-1.5 text-xs bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 rounded-lg hover:bg-blue-100 disabled:opacity-50"
                  >
                    {testing === h._id ? <RefreshCw className="size-3 animate-spin" /> : <Send className="size-3" />}
                    Test
                  </button>
                  <button
                    onClick={async () => { await updateMut({ id: h._id, isActive: !h.isActive }); toast.success(h.isActive ? "Disabled." : "Enabled."); }}
                    className="p-1.5 text-gray-400 hover:text-gray-600"
                  >
                    {h.isActive ? <ToggleRight className="size-5 text-green-500" /> : <ToggleLeft className="size-5" />}
                  </button>
                  <button onClick={async () => { await removeMut({ id: h._id }); toast.success("Webhook removed."); }}
                    className="p-1.5 text-gray-400 hover:text-red-600"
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
                  <tr key={e._id} className="hover:bg-gray-50/50">
                    <td className="px-4 py-2 font-mono text-gray-600 dark:text-gray-300">{e.event}</td>
                    <td className="px-4 py-2">
                      {e.status === "success"
                        ? <span className="text-green-600">✓ Success</span>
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

function ApiReferenceTab() {
  const BASE = "https://quixotic-partridge-824.convex.site";
  const ENDPOINTS = [
    { method: "GET",  path: "/api/v1/healthz",          auth: "None",  description: "Health check — no auth required" },
    { method: "GET",  path: "/api/v1",                  auth: "None",  description: "Full API reference as JSON" },
    { method: "GET",  path: "/api/v1/me",               auth: "Any",   description: "Returns info about your API key" },
    { method: "GET",  path: "/api/v1/jobs",             auth: "read",  description: "List all jobs. ?status= to filter" },
    { method: "POST", path: "/api/v1/jobs",             auth: "write", description: "Create a new job" },
    { method: "GET",  path: "/api/v1/customers",        auth: "read",  description: "List all customers" },
    { method: "POST", path: "/api/v1/customers",        auth: "write", description: "Create a new customer" },
    { method: "GET",  path: "/api/v1/employees",        auth: "admin", description: "List all employees" },
    { method: "GET",  path: "/api/v1/invoices",         auth: "read",  description: "List invoices. ?status= to filter" },
    { method: "GET",  path: "/api/v1/service-requests", auth: "read",  description: "List service requests" },
    { method: "GET",  path: "/api/v1/analytics",        auth: "admin", description: "Full analytics snapshot" },
    { method: "POST", path: "/api/v1/webhooks/test",    auth: "admin", description: "Test fire a webhook by webhookId" },
  ];

  const methodColor = (m: string) =>
    m === "GET"  ? "text-blue-600 bg-blue-50 dark:bg-blue-900/20 dark:text-blue-400"
    : m === "POST" ? "text-green-600 bg-green-50 dark:bg-green-900/20 dark:text-green-400"
    : "text-amber-600 bg-amber-50 dark:bg-amber-900/20 dark:text-amber-400";

  const authColor = (a: string) =>
    a === "None"  ? "text-gray-400"
    : a === "admin" ? "text-purple-600 dark:text-purple-400"
    : a === "write" ? "text-amber-600 dark:text-amber-400"
    : "text-blue-600 dark:text-blue-400";

  function copyCode(code: string) { navigator.clipboard.writeText(code); toast.success("Copied!"); }

  return (
    <div className="space-y-6">
      <div className="bg-gray-900 rounded-xl p-5">
        <div className="text-xs text-gray-400 mb-2">Base URL</div>
        <div className="flex items-center justify-between gap-3">
          <code className="text-green-400 font-mono text-sm">{BASE}/api/v1</code>
          <button onClick={() => copyCode(`${BASE}/api/v1`)} className="text-gray-500 hover:text-white">
            <Copy className="size-4" />
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Authentication</h3>
        <p className="text-xs text-gray-500 mb-3">Include your API key in the Authorization header of every request:</p>
        <div className="bg-gray-900 rounded-lg p-3 flex items-center justify-between">
          <code className="text-xs font-mono text-green-400">Authorization: Bearer tfp_live_your_api_key_here</code>
          <button onClick={() => copyCode("Authorization: Bearer tfp_live_your_api_key_here")} className="text-gray-500 hover:text-white ml-2">
            <Copy className="size-3.5" />
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-100 dark:border-gray-800">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">API Endpoints</h3>
        </div>
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-100 dark:border-gray-800">
              {["Method", "Endpoint", "Permission", "Description"].map(h => (
                <th key={h} className="text-left px-4 py-3 text-gray-500 font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
            {ENDPOINTS.map(ep => (
              <tr key={ep.path + ep.method} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/30">
                <td className="px-4 py-2.5">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono ${methodColor(ep.method)}`}>{ep.method}</span>
                </td>
                <td className="px-4 py-2.5 font-mono text-gray-600 dark:text-gray-300">{ep.path}</td>
                <td className={`px-4 py-2.5 capitalize font-medium ${authColor(ep.auth)}`}>{ep.auth}</td>
                <td className="px-4 py-2.5 text-gray-500">{ep.description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Curl Examples</h3>
        <div className="space-y-4">
          {[
            { label: "List Jobs",       code: `curl -H "Authorization: Bearer YOUR_KEY" \\\n  ${BASE}/api/v1/jobs` },
            { label: "Create Customer", code: `curl -X POST \\\n  -H "Authorization: Bearer YOUR_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"name":"Acme Corp","facilityType":"Office","address":"123 Main St"}' \\\n  ${BASE}/api/v1/customers` },
            { label: "Get Analytics",   code: `curl -H "Authorization: Bearer YOUR_KEY" \\\n  ${BASE}/api/v1/analytics` },
          ].map(({ label, code }) => (
            <div key={label}>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-medium text-gray-600 dark:text-gray-400">{label}</span>
                <button onClick={() => copyCode(code)} className="text-gray-400 hover:text-gray-600 flex items-center gap-1 text-[10px]">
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

      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Webhook Signature Verification</h3>
        <p className="text-xs text-gray-500 mb-3">Every webhook delivery includes a signature header. Verify it to ensure the request is from TechForce Pro:</p>
        <div className="bg-gray-900 rounded-lg p-4">
          <pre className="text-xs text-green-400 font-mono whitespace-pre">{`// Node.js example
const crypto = require('crypto');

function verifyWebhook(payload, signature, secret) {
  const expected = 'sha256=' + crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex');
  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expected)
  );
}

// In your webhook handler:
const sig = req.headers['x-techforce-signature'];
const isValid = verifyWebhook(req.rawBody, sig, YOUR_WEBHOOK_SECRET);`}
          </pre>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Webhook Events Reference</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {ALL_WEBHOOK_EVENTS.map(e => (
            <code key={e} className="text-xs bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 px-2.5 py-1.5 rounded-lg font-mono">{e}</code>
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
    { id: "keys"      as const, label: "API Keys",      icon: Key          },
    { id: "webhooks"  as const, label: "Webhooks",      icon: WebhookIcon  },
    { id: "reference" as const, label: "API Reference", icon: Code2        },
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
            <p className="text-xs text-white/50">API Keys · Webhooks · Integration Reference</p>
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
