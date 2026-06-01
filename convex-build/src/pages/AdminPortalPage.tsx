import { useState } from "react";
import { useQuery, useMutation, useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useAuth } from "@/contexts/AuthContext";
import { Navigate } from "react-router-dom";
import { toast } from "sonner";
import {
  Shield, Users, Key, Webhook, ClipboardList, Code2,
  Crown, CheckCircle, XCircle, Clock, Trash2, RefreshCw,
  Plus, Copy, Eye, EyeOff, ToggleLeft, ToggleRight,
  Send, Activity, TrendingUp, AlertTriangle, Info,
  UserCheck, UserX, Settings, ExternalLink, ChevronDown,
  Building2, BarChart3, Globe, Lock, Unlock, Edit2,
  Check, X, Link2,
} from "lucide-react";
import type { Id } from "@/convex/_generated/dataModel";

type Tab = "overview" | "users" | "orgs" | "audit" | "developer" | "siteanalytics";

const ALL_WEBHOOK_EVENTS = [
  // Jobs & Scheduling
  "job.created", "job.updated", "job.completed", "job.assigned",
  "job.unassigned", "job.cancelled", "job.returned", "job.rescheduled", "job.status_changed",
  // Recurring Jobs
  "recurring.created", "recurring.updated", "recurring.triggered", "recurring.completed",
  // Invoices & Payments
  "invoice.created", "invoice.updated", "invoice.sent", "invoice.paid",
  "invoice.overdue", "invoice.voided",
  "payment.received", "payment.failed", "payment.refunded",
  // Customers
  "customer.created", "customer.updated", "customer.deactivated", "customer.service_requested",
  // Employees
  "employee.created", "employee.updated", "employee.role_changed",
  "employee.deactivated", "employee.clocked_in", "employee.clocked_out",
  // Service Requests
  "service_request.created", "service_request.fulfilled", "service_request.cancelled",
  // Estimates
  "estimate.created", "estimate.sent", "estimate.accepted", "estimate.rejected",
  // Time Off
  "time_off.submitted", "time_off.approved", "time_off.denied",
  // Users & Orgs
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

function SeverityBadge({ s }: { s: string }) {
  const cls = s === "critical" ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
    : s === "warning" ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
    : "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400";
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${cls}`}>{s}</span>;
}

function StatusBadge({ s }: { s: string }) {
  const cls = s === "active"    ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
    : s === "pending"   ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
    : s === "suspended" ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
    : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400";
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize ${cls}`}>{s}</span>;
}

function StatCard({ icon: Icon, label, value, sub, color = "red" }: {
  icon: React.ElementType; label: string; value: number | string; sub?: string; color?: string;
}) {
  const colors: Record<string, string> = {
    red:    "bg-red-50 text-red-600 dark:bg-red-900/20",
    blue:   "bg-blue-50 text-blue-600 dark:bg-blue-900/20",
    green:  "bg-green-50 text-green-600 dark:bg-green-900/20",
    amber:  "bg-amber-50 text-amber-600 dark:bg-amber-900/20",
    purple: "bg-purple-50 text-purple-600 dark:bg-purple-900/20",
  };
  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-4">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">{label}</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">{value}</p>
          {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
        </div>
        <div className={`size-9 rounded-lg flex items-center justify-center ${colors[color] ?? colors.red}`}>
          <Icon className="size-4" />
        </div>
      </div>
    </div>
  );
}

// ── Overview Tab ──────────────────────────────────────────────────────────────
function OverviewTab() {
  const userStats     = useQuery(api.users.getStats, {});
  const orgStats      = useQuery(api.organizations.getStats, {});
  const auditStats    = useQuery(api.auditLog.getStats, {});
  const recentLog     = useQuery(api.auditLog.list, { limit: 8 });
  const siteSettings  = useQuery(api.siteSettings.get, {});
  const setDemoMode   = useMutation(api.siteSettings.setDemoMode);
  const generateToken = useMutation(api.siteSettings.generateDemoToken);
  const revokeToken   = useMutation(api.siteSettings.revokeDemoToken);
  const [demoLink, setDemoLink] = useState<string | null>(null);
  const [copied,   setCopied]   = useState(false);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <StatCard icon={Users}      label="Total Users"      value={userStats?.total ?? "—"}      color="blue"   />
        <StatCard icon={UserCheck}  label="Active Users"     value={userStats?.active ?? "—"}     color="green"  />
        <StatCard icon={Clock}      label="Pending Approval" value={userStats?.pending ?? "—"}    color="amber"  />
        <StatCard icon={Building2}  label="Organizations"    value={orgStats?.total ?? "—"}       color="purple" sub={`${orgStats?.active ?? 0} active`} />
        <StatCard icon={Activity}   label="Audit Events"     value={auditStats?.today ?? "—"}     color="red"    sub="today" />
      </div>

      {/* Role breakdown */}
      {userStats && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Users by Role</h3>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {Object.entries(userStats.byRole).map(([role, count]) => (
              <div key={role} className="text-center">
                <div className="text-xl font-bold text-gray-900 dark:text-white">{count as number}</div>
                <div className="text-xs text-gray-400 capitalize">{role}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent audit log */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Recent Activity</h3>
        {!recentLog?.length ? (
          <p className="text-xs text-gray-400">No audit events yet.</p>
        ) : (
          <div className="space-y-2">
            {recentLog.map((e: any) => (
              <div key={e._id} className="flex items-start gap-3 py-2 border-b border-gray-50 dark:border-gray-800 last:border-0">
                <SeverityBadge s={e.severity} />
                <div className="flex-1 min-w-0">
                  <span className="text-xs font-medium text-gray-800 dark:text-gray-200">{e.action}</span>
                  {e.details && <span className="text-xs text-gray-400 ml-2">{e.details}</span>}
                </div>
                <span className="text-[10px] text-gray-400 shrink-0">{timeAgo(e.timestamp)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pending approvals quick-view */}
      {(userStats?.pending ?? 0) > 0 && (
        <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-4 flex items-center gap-3">
          <Clock className="size-5 text-amber-600 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-amber-900 dark:text-amber-300">
              {userStats!.pending} company registration{userStats!.pending !== 1 ? "s" : ""} pending approval
            </p>
            <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">Switch to the <strong>Approvals</strong> tab to review and activate new companies.</p>
          </div>
        </div>
      )}

      {/* Demo Mode */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2.5">
            <div className="size-7 rounded-lg bg-purple-100 dark:bg-purple-900/40 flex items-center justify-center">
              <Eye className="size-3.5 text-purple-600" />
            </div>
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Demo Mode</h3>
          </div>
          <button
            onClick={() => setDemoMode({ enabled: !(siteSettings?.demoMode) })}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${siteSettings?.demoMode ? "bg-purple-600" : "bg-gray-200 dark:bg-gray-700"}`}
            title={siteSettings?.demoMode ? "Disable demo mode" : "Enable demo mode"}
          >
            <span className={`inline-block size-4 rounded-full bg-white shadow-sm transition-transform ${siteSettings?.demoMode ? "translate-x-6" : "translate-x-1"}`} />
          </button>
        </div>
        <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
          When <strong>Demo Mode</strong> is on, a "Quick Demo" tab appears on the login page for everyone.
          Use <strong>Generate Demo Link</strong> to create a private URL that bypasses this global toggle.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={async () => {
              const token = await generateToken({});
              const link = `${window.location.origin}/login?demo=${token}`;
              setDemoLink(link);
              try { await navigator.clipboard.writeText(link); } catch {}
              setCopied(true);
              setTimeout(() => setCopied(false), 2500);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
          >
            <Link2 className="size-3.5" /> Generate Demo Link
          </button>
          {(siteSettings?.demoToken || demoLink) && (
            <button
              onClick={() => {
                const link = demoLink || `${window.location.origin}/login?demo=${siteSettings?.demoToken}`;
                navigator.clipboard.writeText(link).catch(() => {});
                setCopied(true);
                setTimeout(() => setCopied(false), 2500);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
            >
              {copied ? <><Check className="size-3.5 text-emerald-500" /> Copied!</> : <><Copy className="size-3.5" /> Copy Link</>}
            </button>
          )}
          {siteSettings?.demoToken && (
            <button
              onClick={() => { revokeToken({}); setDemoLink(null); }}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-red-500 hover:text-red-700 border border-red-200 dark:border-red-800 rounded-lg hover:bg-red-50 dark:hover:bg-red-950 transition-colors"
            >
              <X className="size-3.5" /> Revoke Link
            </button>
          )}
        </div>
        {(siteSettings?.demoToken || demoLink) && (
          <div className="mt-3 p-2.5 bg-gray-50 dark:bg-gray-800 rounded-lg border border-gray-100 dark:border-gray-700">
            <p className="text-[10px] font-mono text-gray-500 dark:text-gray-400 break-all">
              {demoLink || `${window.location.origin}/login?demo=${siteSettings?.demoToken}`}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Users Tab ─────────────────────────────────────────────────────────────────
function UsersTab({ adminName }: { adminName: string }) {
  const users          = useQuery(api.users.list, {});
  const hasSuperAdmin  = useQuery(api.users.hasSuperAdmin, {});
  const seedAdmin      = useAction(api.usersNode.seedSuperAdmin);
  const approveMut     = useMutation(api.users.approve);
  const suspendMut     = useMutation(api.users.suspend);
  const reactivateMut  = useMutation(api.users.reactivate);
  const deleteMut      = useMutation(api.users.deleteUser);
  const updateRole     = useMutation(api.users.updateRole);

  const [filter, setFilter]         = useState<string>("all");
  const [search, setSearch]         = useState("");
  const [deleteId, setDeleteId]     = useState<string | null>(null);
  const [changingRole, setChangingRole] = useState<string | null>(null);
  const [newRole, setNewRole]       = useState("");
  const [seeding, setSeeding]       = useState(false);

  const filtered = (users ?? []).filter((u: any) => {
    const matchStatus = filter === "all" || u.status === filter;
    const matchSearch = !search || u.name.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase());
    return matchStatus && matchSearch;
  });

  async function handleSeedAdmin() {
    setSeeding(true);
    try {
      const r = await seedAdmin({});
      toast.success(r.message);
    } catch (e) {
      toast.error("Failed to seed admin");
    } finally { setSeeding(false); }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <div className="flex gap-2 flex-wrap">
          {["all", "active", "pending", "suspended"].map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                filter === f ? "bg-red-600 text-white" : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700"
              }`}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            placeholder="Search users…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="px-3 py-1.5 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 dark:text-white w-48"
          />
          {!hasSuperAdmin && (
            <button
              onClick={handleSeedAdmin}
              disabled={seeding}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-amber-600 text-white rounded-lg hover:bg-amber-700 disabled:opacity-50"
            >
              <Crown className="size-3" /> Seed Superadmin
            </button>
          )}
        </div>
      </div>

      {!filtered.length ? (
        <div className="text-center py-12 text-gray-400 text-sm">No users found.</div>
      ) : (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-100 dark:border-gray-800">
                  {["Name / Email", "Role", "Status", "Created", "Last Login", "Actions"].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-gray-500 dark:text-gray-400 font-semibold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                {filtered.map((u: any) => (
                  <tr key={u._id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/30">
                    <td className="px-4 py-3">
                      <div className="font-medium text-gray-900 dark:text-white">{u.name}</div>
                      <div className="text-gray-400">{u.email}</div>
                    </td>
                    <td className="px-4 py-3">
                      {changingRole === u._id ? (
                        <div className="flex gap-1 items-center">
                          <select
                            value={newRole}
                            onChange={e => setNewRole(e.target.value)}
                            className="text-xs border border-gray-200 dark:border-gray-700 rounded px-1 py-0.5 bg-white dark:bg-gray-900"
                          >
                            {["manager", "supervisor", "technician", "customer"].map(r => (
                              <option key={r} value={r}>{r}</option>
                            ))}
                          </select>
                          <button
                            onClick={async () => {
                              await updateRole({ id: u._id, role: newRole, updatedBy: adminName });
                              setChangingRole(null);
                              toast.success("Role updated");
                            }}
                            className="text-green-600 hover:text-green-700"
                          ><CheckCircle className="size-3.5" /></button>
                          <button onClick={() => setChangingRole(null)} className="text-gray-400"><XCircle className="size-3.5" /></button>
                        </div>
                      ) : (
                        <button
                          onClick={() => { setChangingRole(u._id); setNewRole(u.role); }}
                          disabled={u.role === "superadmin"}
                          className="flex items-center gap-1 capitalize text-gray-600 dark:text-gray-300 hover:text-blue-600 disabled:opacity-50 disabled:cursor-default"
                        >
                          {u.role === "superadmin" && <Crown className="size-3 text-amber-500" />}
                          {u.role}
                          {u.role !== "superadmin" && <ChevronDown className="size-2.5" />}
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-3"><StatusBadge s={u.status} /></td>
                    <td className="px-4 py-3 text-gray-400">{new Date(u.createdAt).toLocaleDateString()}</td>
                    <td className="px-4 py-3 text-gray-400">{u.lastLoginAt ? timeAgo(u.lastLoginAt) : "Never"}</td>
                    <td className="px-4 py-3">
                      {deleteId === u._id ? (
                        <div className="flex items-center gap-2">
                          <span className="text-red-600 text-[10px] font-medium">Delete & wipe data?</span>
                          <button
                            onClick={async () => {
                              await deleteMut({ id: u._id, deletedBy: adminName });
                              setDeleteId(null);
                              toast.success("User deleted and data wiped.");
                            }}
                            className="text-red-600 hover:text-red-700 font-semibold text-[10px]"
                          >Confirm</button>
                          <button onClick={() => setDeleteId(null)} className="text-gray-400 text-[10px]">Cancel</button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          {u.status === "pending" && (
                            <button
                              onClick={async () => { await approveMut({ id: u._id, approvedBy: adminName }); toast.success("Account approved!"); }}
                              className="flex items-center gap-1 px-2 py-1 bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 rounded text-[10px] font-medium hover:bg-green-200"
                            ><UserCheck className="size-3" /> Approve</button>
                          )}
                          {u.status === "active" && u.role !== "superadmin" && (
                            <button
                              onClick={async () => { await suspendMut({ id: u._id }); toast.success("User suspended."); }}
                              className="flex items-center gap-1 px-2 py-1 bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 rounded text-[10px] font-medium hover:bg-amber-200"
                            ><UserX className="size-3" /> Suspend</button>
                          )}
                          {u.status === "suspended" && (
                            <button
                              onClick={async () => { await reactivateMut({ id: u._id }); toast.success("User reactivated."); }}
                              className="flex items-center gap-1 px-2 py-1 bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 rounded text-[10px] font-medium hover:bg-blue-200"
                            ><UserCheck className="size-3" /> Activate</button>
                          )}
                          {u.role !== "superadmin" && (
                            <button
                              onClick={() => setDeleteId(u._id)}
                              className="p-1 text-gray-400 hover:text-red-600 transition-colors"
                            ><Trash2 className="size-3.5" /></button>
                          )}
                        </div>
                      )}
                    </td>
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

// ── API Keys Tab ──────────────────────────────────────────────────────────────
function ApiKeysTab({ adminName }: { adminName: string }) {
  const keys       = useQuery(api.apiKeys.list, {});
  const stats      = useQuery(api.apiKeys.getStats, {});
  const createKey  = useAction(api.apiKeysNode.create);
  const revokeMut  = useMutation(api.apiKeys.revoke);
  const deleteMut  = useMutation(api.apiKeys.deleteKey);

  const [name, setName]           = useState("");
  const [perms, setPerms]         = useState<string[]>(["read"]);
  const [creating, setCreating]   = useState(false);
  const [newKey, setNewKey]       = useState<string | null>(null);
  const [showKey, setShowKey]     = useState(false);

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
      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-4 gap-3">
          <StatCard icon={Key}      label="Total Keys"   value={stats.total}      color="purple" />
          <StatCard icon={CheckCircle} label="Active"    value={stats.active}     color="green"  />
          <StatCard icon={XCircle}  label="Revoked"      value={stats.revoked}    color="red"    />
          <StatCard icon={Activity} label="Total Calls"  value={stats.totalCalls} color="blue"   />
        </div>
      )}

      {/* New key shown once */}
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
            <button
              onClick={() => { navigator.clipboard.writeText(newKey); toast.success("Copied!"); }}
              className="text-gray-400 hover:text-blue-600"
            >
              <Copy className="size-4" />
            </button>
          </div>
          <button onClick={() => setNewKey(null)} className="text-xs text-green-700 dark:text-green-500 mt-2 hover:underline">
            I've saved my key — dismiss
          </button>
        </div>
      )}

      {/* Create form */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Generate New API Key</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div className="sm:col-span-2">
            <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1.5">Key Name</label>
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Zapier Integration, Mobile App, CRM Sync"
              className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-gray-800 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-red-500"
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
                <input
                  type="checkbox"
                  checked={perms.includes(p)}
                  onChange={() => togglePerm(p)}
                  className="rounded text-red-600"
                />
                <span className="text-xs capitalize text-gray-700 dark:text-gray-300">{p}</span>
              </label>
            ))}
          </div>
          <p className="text-[10px] text-gray-400 mt-2">
            <strong>read</strong> — list jobs/customers/invoices · <strong>write</strong> — create/update records · <strong>admin</strong> — full access + analytics
          </p>
        </div>
      </div>

      {/* Keys list */}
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
                            onClick={async () => {
                              await revokeMut({ id: k._id, revokedBy: adminName });
                              toast.success("Key revoked.");
                            }}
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

// ── Webhooks Tab ──────────────────────────────────────────────────────────────
function WebhooksTab({ adminName }: { adminName: string }) {
  const webhooks    = useQuery(api.webhooks.list, {});
  const events      = useQuery(api.webhooks.listEvents, { limit: 50 });
  const createMut   = useMutation(api.webhooks.create);
  const updateMut   = useMutation(api.webhooks.update);
  const removeMut   = useMutation(api.webhooks.remove);
  const testAction  = useAction(api.webhooksNode.test);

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
      {/* Add webhook */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Add Webhook Endpoint</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1.5">Name</label>
            <input value={name} onChange={e => setName(e.target.value)} placeholder="Slack Notifications" className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-gray-800 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-red-500" />
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1.5">Endpoint URL</label>
            <input value={url} onChange={e => setUrl(e.target.value)} placeholder="https://your-app.com/webhooks/techforce" className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-gray-800 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-red-500" />
          </div>
        </div>
        <div className="mb-4">
          <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1.5">Signing Secret</label>
          <input value={secret} onChange={e => setSecret(e.target.value)} placeholder="Shared secret for HMAC-SHA256 signature" className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-gray-800 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-red-500" />
        </div>
        <div className="mb-4">
          <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-2">Events to Subscribe</label>
          <div className="flex flex-wrap gap-2">
            {ALL_WEBHOOK_EVENTS.map(e => (
              <button
                key={e}
                type="button"
                onClick={() => toggleEvent(e)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-all ${
                  evts.includes(e)
                    ? "bg-red-600 text-white border-red-600"
                    : "bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-gray-300"
                }`}
              >
                {e}
              </button>
            ))}
          </div>
        </div>
        <button
          onClick={handleCreate}
          disabled={saving}
          className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-semibold hover:bg-red-700 disabled:opacity-50"
        >
          {saving ? <RefreshCw className="size-4 animate-spin" /> : <Plus className="size-4" />}
          Add Webhook
        </button>
      </div>

      {/* Webhooks list */}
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
                  <button
                    onClick={() => handleTest(h._id)}
                    disabled={testing === h._id}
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
                  <button
                    onClick={async () => { await removeMut({ id: h._id }); toast.success("Webhook removed."); }}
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

      {/* Event log */}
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

// ── Audit Log Tab ─────────────────────────────────────────────────────────────
function AuditLogTab() {
  const log = useQuery(api.auditLog.list, { limit: 200 });
  const [severity, setSeverity] = useState("");

  const filtered = (log ?? []).filter((e: any) => !severity || e.severity === severity);

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {["", "info", "warning", "critical"].map(s => (
          <button
            key={s}
            onClick={() => setSeverity(s)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              severity === s ? "bg-red-600 text-white" : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200"
            }`}
          >
            {s || "All"}
          </button>
        ))}
      </div>
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
        {!filtered.length ? (
          <div className="py-12 text-center text-xs text-gray-400">No audit events yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-100 dark:border-gray-800">
                  {["Time", "User", "Action", "Target", "Details", "Severity"].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-gray-500 font-semibold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                {filtered.map((e: any) => (
                  <tr key={e._id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/30">
                    <td className="px-4 py-3 text-gray-400 whitespace-nowrap">{new Date(e.timestamp).toLocaleString()}</td>
                    <td className="px-4 py-3 font-medium text-gray-700 dark:text-gray-300">{e.userName}</td>
                    <td className="px-4 py-3 font-mono text-gray-600 dark:text-gray-300">{e.action}</td>
                    <td className="px-4 py-3 text-gray-400">{e.targetType ?? "—"}</td>
                    <td className="px-4 py-3 text-gray-400 max-w-xs truncate">{e.details ?? "—"}</td>
                    <td className="px-4 py-3"><SeverityBadge s={e.severity} /></td>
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

// ── Developer Tab ─────────────────────────────────────────────────────────────
function DeveloperTab() {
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

  const methodColor = (m: string) => m === "GET" ? "text-blue-600 bg-blue-50 dark:bg-blue-900/20 dark:text-blue-400"
    : m === "POST" ? "text-green-600 bg-green-50 dark:bg-green-900/20 dark:text-green-400"
    : "text-amber-600 bg-amber-50 dark:bg-amber-900/20 dark:text-amber-400";

  const authColor = (a: string) => a === "None" ? "text-gray-400" : a === "admin" ? "text-purple-600 dark:text-purple-400" : a === "write" ? "text-amber-600 dark:text-amber-400" : "text-blue-600 dark:text-blue-400";

  function copyCode(code: string) { navigator.clipboard.writeText(code); toast.success("Copied!"); }

  return (
    <div className="space-y-6">
      {/* Base URL */}
      <div className="bg-gray-900 rounded-xl p-5">
        <div className="text-xs text-gray-400 mb-2">Base URL</div>
        <div className="flex items-center justify-between gap-3">
          <code className="text-green-400 font-mono text-sm">{BASE}/api/v1</code>
          <button onClick={() => copyCode(`${BASE}/api/v1`)} className="text-gray-500 hover:text-white"><Copy className="size-4" /></button>
        </div>
      </div>

      {/* Auth */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Authentication</h3>
        <p className="text-xs text-gray-500 mb-3">Include your API key in the Authorization header of every request:</p>
        <div className="bg-gray-900 rounded-lg p-3 flex items-center justify-between">
          <code className="text-xs font-mono text-green-400">Authorization: Bearer tfp_live_your_api_key_here</code>
          <button onClick={() => copyCode("Authorization: Bearer tfp_live_your_api_key_here")} className="text-gray-500 hover:text-white ml-2"><Copy className="size-3.5" /></button>
        </div>
      </div>

      {/* Endpoints */}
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

      {/* Curl examples */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Curl Examples</h3>
        <div className="space-y-4">
          {[
            {
              label: "List Jobs",
              code: `curl -H "Authorization: Bearer YOUR_KEY" \\\n  ${BASE}/api/v1/jobs`,
            },
            {
              label: "Create Customer",
              code: `curl -X POST \\\n  -H "Authorization: Bearer YOUR_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"name":"Acme Corp","facilityType":"Office","address":"123 Main St","contactName":"Jane Doe","contactPhone":"555-1234","inspectionFrequency":"Annual"}' \\\n  ${BASE}/api/v1/customers`,
            },
            {
              label: "Get Analytics",
              code: `curl -H "Authorization: Bearer YOUR_KEY" \\\n  ${BASE}/api/v1/analytics`,
            },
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

      {/* Webhook signature verification */}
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

      {/* Events reference */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Webhook Events</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {ALL_WEBHOOK_EVENTS.map(e => (
            <code key={e} className="text-xs bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 px-2.5 py-1.5 rounded-lg font-mono">{e}</code>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Organizations Tab ─────────────────────────────────────────────────────────
function OrganizationsTab() {
  const orgs      = (useQuery(api.organizations.list, {}) ?? []) as any[];
  const createOrg = useMutation(api.organizations.create);
  const updateOrg = useMutation(api.organizations.update);
  const deleteOrg = useMutation(api.organizations.remove);

  const [creating, setCreating] = useState(false);
  const [name,     setName]     = useState("");
  const [plan,     setPlan]     = useState("starter");
  const [saving,   setSaving]   = useState(false);

  const PLANS = ["starter", "professional", "enterprise"];
  const planColor = (p: string) =>
    p === "enterprise" ? "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400"
    : p === "professional" ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
    : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400";

  const totals = {
    total: orgs.length,
    active: orgs.filter(o => o.status === "active").length,
    suspended: orgs.filter(o => o.status === "suspended").length,
    mrr: orgs.filter(o => o.status === "active").reduce((sum, o) =>
      sum + (o.plan === "enterprise" ? 299 : o.plan === "professional" ? 99 : 29), 0),
  };

  async function handleCreate() {
    if (!name.trim()) return;
    setSaving(true);
    try {
      await createOrg({ name: name.trim(), plan });
      setName(""); setCreating(false);
      toast.success("Organization created!");
    } catch (e) { toast.error(String(e)); }
    finally { setSaving(false); }
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-4 gap-3">
        <StatCard icon={Building2}    label="Total Orgs"  value={totals.total}     color="blue"   />
        <StatCard icon={CheckCircle}  label="Active"       value={totals.active}    color="green"  />
        <StatCard icon={XCircle}      label="Suspended"    value={totals.suspended} color="red"    />
        <StatCard icon={TrendingUp}   label="Est. MRR"     value={`$${totals.mrr.toLocaleString()}`} color="purple" />
      </div>

      <div className="flex justify-between items-center">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white">All Organizations</h3>
        <button onClick={() => setCreating(v => !v)}
          className="flex items-center gap-2 px-3 py-1.5 bg-red-600 text-white rounded-lg text-xs font-semibold hover:bg-red-700">
          <Plus className="size-3.5" /> New Organization
        </button>
      </div>

      {creating && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border p-5 space-y-4">
          <h4 className="text-sm font-semibold text-gray-900 dark:text-white">Create Organization</h4>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1.5">Organization Name</label>
              <input value={name} onChange={e => setName(e.target.value)} placeholder="Acme Fire Protection"
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-red-500" />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1.5">Plan</label>
              <select value={plan} onChange={e => setPlan(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-red-500">
                {PLANS.map(p => <option key={p} value={p} className="capitalize">{p.charAt(0).toUpperCase() + p.slice(1)}</option>)}
              </select>
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setCreating(false)} className="flex-1 border py-2 rounded-lg text-sm hover:bg-gray-50 dark:hover:bg-gray-800">Cancel</button>
            <button onClick={handleCreate} disabled={saving || !name.trim()}
              className="flex-1 bg-red-600 text-white py-2 rounded-lg text-sm font-semibold hover:bg-red-700 disabled:opacity-50">
              {saving ? "Creating…" : "Create"}
            </button>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
        {!orgs.length ? (
          <div className="py-12 text-center text-xs text-gray-400">No organizations yet. Create one above.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-100 dark:border-gray-800">
                  {["Name", "Plan", "Status", "Members", "Est. MRR", "Created", ""].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-gray-500 font-semibold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                {orgs.map(org => (
                  <tr key={org._id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/30">
                    <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">{org.name}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold capitalize ${planColor(org.plan)}`}>{org.plan}</span>
                    </td>
                    <td className="px-4 py-3">
                      {org.status === "active"
                        ? <span className="text-green-600 font-medium">Active</span>
                        : <span className="text-red-500 font-medium capitalize">{org.status}</span>}
                    </td>
                    <td className="px-4 py-3 text-gray-500">{(org.memberCount ?? 0)}</td>
                    <td className="px-4 py-3 text-gray-500 font-mono">
                      ${org.plan === "enterprise" ? "299" : org.plan === "professional" ? "99" : "29"}
                    </td>
                    <td className="px-4 py-3 text-gray-400">{new Date(org.createdAt).toLocaleDateString()}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <select defaultValue={org.plan}
                          onChange={async e => { await updateOrg({ id: org._id, plan: e.target.value }); toast.success("Plan updated"); }}
                          className="text-[10px] border border-gray-200 dark:border-gray-700 rounded px-1 py-0.5 bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300">
                          {PLANS.map(p => <option key={p} value={p} className="capitalize">{p}</option>)}
                        </select>
                        <button
                          onClick={async () => {
                            const newStatus = org.status === "active" ? "suspended" : "active";
                            await updateOrg({ id: org._id, status: newStatus });
                            toast.success(newStatus === "suspended" ? "Org suspended" : "Org reactivated");
                          }}
                          className={`p-1 rounded ${org.status === "active" ? "text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-900/20" : "text-green-500 hover:bg-green-50 dark:hover:bg-green-900/20"}`}
                          title={org.status === "active" ? "Suspend" : "Activate"}
                        >
                          {org.status === "active" ? <Lock className="size-3.5" /> : <Unlock className="size-3.5" />}
                        </button>
                        <button
                          onClick={async () => {
                            if (!confirm(`Delete "${org.name}"? This cannot be undone.`)) return;
                            await deleteOrg({ id: org._id, deletedBy: "Super Admin" });
                            toast.success("Organization deleted.");
                          }}
                          className="p-1 text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded"
                        >
                          <Trash2 className="size-3.5" />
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

// ── Site Analytics Tab ────────────────────────────────────────────────────────
function SiteAnalyticsTab() {
  const users    = (useQuery(api.users.list, {}) ?? []) as any[];
  const orgs     = (useQuery(api.organizations.list, {}) ?? []) as any[];

  const roleBreakdown = ["manager", "admin", "supervisor", "technician", "customer", "superadmin"].map(r => ({
    role: r,
    count: users.filter(u => u.role === r).length,
  })).filter(r => r.count > 0);

  const statusBreakdown = ["active", "pending", "suspended"].map(s => ({
    status: s,
    count: users.filter(u => u.status === s).length,
  })).filter(s => s.count > 0);

  const planBreakdown = ["starter", "professional", "enterprise"].map(p => ({
    plan: p,
    count: orgs.filter(o => o.plan === p).length,
    mrr: orgs.filter(o => o.plan === p && o.status === "active").length *
      (p === "enterprise" ? 299 : p === "professional" ? 99 : 29),
  }));

  const totalMrr = planBreakdown.reduce((s, p) => s + p.mrr, 0);
  const recentUsers = [...users].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)).slice(0, 10);

  const roleColor = (r: string) =>
    r === "superadmin" ? "text-red-600" : r === "manager" || r === "admin" ? "text-purple-600"
    : r === "supervisor" ? "text-blue-600" : r === "technician" ? "text-green-600" : "text-gray-500";

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard icon={Users}     label="Total Users"  value={users.length}     color="blue"   />
        <StatCard icon={UserCheck} label="Active Users" value={users.filter(u => u.status === "active").length} color="green" />
        <StatCard icon={Building2} label="Orgs"         value={orgs.length}      color="purple" />
        <StatCard icon={TrendingUp} label="Est. MRR"    value={`$${totalMrr.toLocaleString()}`} color="red" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Users by Role */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-4">
          <h3 className="text-xs font-semibold text-gray-700 dark:text-white mb-3">Users by Role</h3>
          <div className="space-y-2">
            {roleBreakdown.map(r => (
              <div key={r.role} className="flex items-center gap-2">
                <span className={`text-xs font-medium capitalize w-24 ${roleColor(r.role)}`}>{r.role}</span>
                <div className="flex-1 bg-gray-100 dark:bg-gray-800 rounded-full h-2">
                  <div className="h-2 rounded-full bg-red-600" style={{ width: `${users.length ? (r.count / users.length) * 100 : 0}%` }} />
                </div>
                <span className="text-xs text-gray-500 w-6 text-right">{r.count}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Users by Status */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-4">
          <h3 className="text-xs font-semibold text-gray-700 dark:text-white mb-3">Users by Status</h3>
          <div className="space-y-3">
            {statusBreakdown.map(s => (
              <div key={s.status} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className={`size-2 rounded-full ${s.status === "active" ? "bg-green-500" : s.status === "pending" ? "bg-amber-500" : "bg-red-500"}`} />
                  <span className="text-xs capitalize text-gray-600 dark:text-gray-300">{s.status}</span>
                </div>
                <span className="text-xs font-semibold text-gray-800 dark:text-white">{s.count}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Orgs by Plan */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-4">
          <h3 className="text-xs font-semibold text-gray-700 dark:text-white mb-3">Orgs by Plan</h3>
          <div className="space-y-3">
            {planBreakdown.map(p => (
              <div key={p.plan} className="flex items-center justify-between">
                <span className="text-xs capitalize text-gray-600 dark:text-gray-300">{p.plan}</span>
                <div className="text-right">
                  <div className="text-xs font-semibold text-gray-800 dark:text-white">{p.count} org{p.count !== 1 ? "s" : ""}</div>
                  <div className="text-[10px] text-gray-400">${p.mrr}/mo</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent signups */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-100 dark:border-gray-800">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Recent Signups</h3>
        </div>
        {!recentUsers.length ? (
          <div className="py-8 text-center text-xs text-gray-400">No users yet.</div>
        ) : (
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-100 dark:border-gray-800">
                {["Name", "Email", "Role", "Status", "Joined"].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-gray-500 font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
              {recentUsers.map(u => (
                <tr key={u._id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/30">
                  <td className="px-4 py-2.5 font-medium text-gray-900 dark:text-white">{u.name}</td>
                  <td className="px-4 py-2.5 text-gray-500">{u.email}</td>
                  <td className={`px-4 py-2.5 font-medium capitalize ${roleColor(u.role)}`}>{u.role}</td>
                  <td className="px-4 py-2.5">
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium capitalize ${
                      u.status === "active" ? "bg-green-100 text-green-700" : u.status === "pending" ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700"
                    }`}>{u.status}</span>
                  </td>
                  <td className="px-4 py-2.5 text-gray-400">{u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ── Main Admin Portal ─────────────────────────────────────────────────────────
export function AdminPortalPage() {
  const { user, isSuperAdmin } = useAuth();
  const [tab, setTab] = useState<Tab>("overview");

  if (!isSuperAdmin) return <Navigate to="/dashboard" replace />;

  const adminName = user?.name ?? "Admin";

  const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
    { id: "overview",      label: "Overview",      icon: TrendingUp    },
    { id: "users",         label: "Approvals",     icon: UserCheck     },
    { id: "orgs",          label: "Organizations", icon: Building2     },
    { id: "siteanalytics", label: "Analytics",     icon: BarChart3     },
    { id: "audit",         label: "Audit Log",     icon: ClipboardList },
    { id: "developer",     label: "Developer",     icon: Code2         },
  ];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
      {/* Header */}
      <div className="bg-gradient-to-r from-gray-900 to-red-950 px-6 py-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center gap-3 mb-1">
            <div className="size-8 bg-red-600 rounded-lg flex items-center justify-center">
              <Crown className="size-4 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">Super Admin Portal</h1>
              <p className="text-xs text-white/50">TechForce Pro · System Administrator · {adminName}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex gap-0 overflow-x-auto">
            {TABS.map(t => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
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
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-6 py-6">
        {tab === "overview"      && <OverviewTab />}
        {tab === "users"         && <UsersTab adminName={adminName} />}
        {tab === "orgs"          && <OrganizationsTab />}
        {tab === "siteanalytics" && <SiteAnalyticsTab />}
        {tab === "audit"         && <AuditLogTab />}
        {tab === "developer"     && <DeveloperTab />}
      </div>
    </div>
  );
}
