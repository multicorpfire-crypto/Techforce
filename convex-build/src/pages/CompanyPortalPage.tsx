import { useState } from "react";
import { useQuery, useMutation, useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useAuth } from "@/contexts/AuthContext";
import { Navigate } from "react-router-dom";
import { toast } from "sonner";
import type { Id } from "@/convex/_generated/dataModel";
import {
  Building2, Users, Key, Webhook, Settings, Plus, Mail,
  Copy, XCircle, CheckCircle, Clock, Trash2, RefreshCw,
  Eye, EyeOff, UserPlus, Send, ToggleLeft, ToggleRight,
  Crown, Shield, Upload, Activity, BookOpen, Filter,
  Download, Code2, ExternalLink, Globe, AlertTriangle, Info,
} from "lucide-react";

type Tab = "team" | "invitations" | "imports" | "apikeys" | "webhooks" | "audit" | "docs" | "settings";

const PERMISSIONS = ["read", "write", "admin"];

function timeAgo(ts: number) {
  const d = Date.now() - ts;
  if (d < 60_000) return "just now";
  if (d < 3600_000) return `${Math.floor(d / 60_000)}m ago`;
  if (d < 86_400_000) return `${Math.floor(d / 3600_000)}h ago`;
  return `${Math.floor(d / 86_400_000)}d ago`;
}

export function CompanyPortalPage() {
  const { user, isManager } = useAuth();
  const [tab, setTab] = useState<Tab>("team");

  if (!isManager) return <Navigate to="/dashboard" replace />;

  const orgId = user?.organizationId as Id<"organizations"> | undefined;

  const org = useQuery(
    api.organizations.get,
    orgId ? { id: orgId } : "skip",
  );

  const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
    { id: "team",        label: "Team",        icon: Users    },
    { id: "invitations", label: "Invitations", icon: Mail     },
    { id: "imports",     label: "Data Import", icon: Upload   },
    { id: "apikeys",     label: "API Keys",    icon: Key      },
    { id: "webhooks",    label: "Webhooks",    icon: Webhook  },
    { id: "audit",       label: "Audit Log",   icon: Activity },
    { id: "docs",        label: "API Docs",    icon: BookOpen },
    { id: "settings",    label: "Settings",    icon: Settings },
  ];

  if (!orgId) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl border p-10 max-w-md w-full text-center space-y-4">
          <Building2 className="size-12 text-gray-300 mx-auto" />
          <h1 className="text-xl font-bold text-gray-900">No Organization</h1>
          <p className="text-sm text-gray-500">
            Your account is not linked to an organization. Contact a Super Admin to set one up.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-gray-900 to-red-950 px-6 py-6">
        <div className="max-w-5xl mx-auto flex items-center gap-3">
          <div className="size-9 bg-red-600 rounded-xl flex items-center justify-center">
            <Building2 className="size-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white">{org?.name ?? "Company Portal"}</h1>
            <p className="text-xs text-white/50 capitalize">
              {org?.plan ?? "—"} plan · Org Admin · {user?.name}
            </p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6">
          <div className="flex gap-0 overflow-x-auto">
            {TABS.map(t => (
              <button key={t.id} onClick={() => setTab(t.id)}
                className={`flex items-center gap-2 px-4 py-4 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                  tab === t.id
                    ? "border-red-600 text-red-600"
                    : "border-transparent text-gray-500 hover:text-gray-700"
                }`}>
                <t.icon className="size-3.5" /> {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-6 py-6">
        {tab === "team"        && <TeamTab orgId={orgId} user={user} />}
        {tab === "invitations" && <InvitationsTab orgId={orgId} orgName={org?.name ?? ""} user={user} />}
        {tab === "imports"     && <ImportsTab />}
        {tab === "apikeys"     && <OrgApiKeysTab orgId={orgId} userName={user?.name ?? ""} />}
        {tab === "webhooks"    && <OrgWebhooksTab orgId={orgId} userName={user?.name ?? ""} />}
        {tab === "audit"       && <AuditLogTab orgId={orgId} />}
        {tab === "docs"        && <DocumentationTab />}
        {tab === "settings"    && <OrgSettingsTab org={org} orgId={orgId} />}
      </div>
    </div>
  );
}

// ── Team Tab ──────────────────────────────────────────────────────────────────
function TeamTab({ orgId, user }: { orgId: Id<"organizations">; user: any }) {
  const members = useQuery(api.organizations.getMembers, { organizationId: orgId }) ?? [];

  const roleColor = (r: string) =>
    r === "manager" || r === "admin" ? "bg-purple-100 text-purple-700"
    : r === "supervisor" ? "bg-blue-100 text-blue-700"
    : r === "technician" ? "bg-green-100 text-green-700"
    : "bg-gray-100 text-gray-600";

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-gray-900">{members.length} Team Member{members.length !== 1 ? "s" : ""}</h2>
          <p className="text-xs text-gray-500 mt-0.5">Active members in your organization</p>
        </div>
      </div>

      <div className="bg-white rounded-xl border overflow-hidden">
        {!members.length ? (
          <div className="py-12 text-center text-sm text-gray-400">No members yet. Invite someone from the Invitations tab.</div>
        ) : (
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-gray-50 border-b">
                {["Name", "Email", "Role", "Status", "Last Login"].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-gray-500 font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {members.map((m: any) => (
                <tr key={m._id} className="hover:bg-gray-50/50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="size-7 rounded-full bg-red-100 flex items-center justify-center text-red-700 font-semibold text-[11px] shrink-0">
                        {m.name.charAt(0).toUpperCase()}
                      </div>
                      <span className="font-medium text-gray-900">{m.name}</span>
                      {m.isOrgOwner && <Crown className="size-3 text-amber-500" aria-label="Org Owner" />}
                      {m._id === user?.id && <span className="text-[10px] text-gray-400">(you)</span>}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-500">{m.email}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold capitalize ${roleColor(m.role)}`}>{m.role}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium capitalize ${
                      m.status === "active" ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"
                    }`}>{m.status}</span>
                  </td>
                  <td className="px-4 py-3 text-gray-400">{m.lastLoginAt ? timeAgo(m.lastLoginAt) : "Never"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ── Invitations Tab ───────────────────────────────────────────────────────────
function InvitationsTab({ orgId, orgName, user }: { orgId: Id<"organizations">; orgName: string; user: any }) {
  const invites       = useQuery(api.organizations.listInvitations, { organizationId: orgId }) ?? [];
  const createInvite  = useAction(api.organizationsNode.createInvitation);
  const cancelInvite  = useMutation(api.organizations.cancelInvitation);

  const [email,   setEmail]   = useState("");
  const [role,    setRole]    = useState("technician");
  const [saving,  setSaving]  = useState(false);
  const [lastUrl, setLastUrl] = useState<string | null>(null);

  const pending  = invites.filter((i: any) => i.status === "pending");
  const accepted = invites.filter((i: any) => i.status === "accepted");
  const expired  = invites.filter((i: any) => i.status !== "pending" && i.status !== "accepted");

  async function handleInvite() {
    if (!email.trim() || !email.includes("@")) { toast.error("Enter a valid email address."); return; }
    setSaving(true);
    try {
      const result = await createInvite({
        organizationId: orgId,
        orgName,
        email: email.trim().toLowerCase(),
        role,
        invitedBy:     user?.id ?? "",
        invitedByName: user?.name ?? "Manager",
      });
      setEmail("");
      setLastUrl(result.inviteUrl);
      toast.success("Invitation created!");
    } catch (e) { toast.error(String(e)); }
    finally { setSaving(false); }
  }

  return (
    <div className="space-y-5">
      {/* Send invite */}
      <div className="bg-white rounded-xl border p-5 space-y-4">
        <h3 className="text-sm font-semibold text-gray-900">Invite Team Member</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="text-xs font-medium text-gray-600 block mb-1.5">Email Address</label>
            <input value={email} onChange={e => setEmail(e.target.value)} placeholder="jane@company.com"
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-gray-50 focus:outline-none focus:ring-2 focus:ring-red-500" />
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1.5">Role</label>
            <select value={role} onChange={e => setRole(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-gray-50 focus:outline-none focus:ring-2 focus:ring-red-500">
              {["technician", "supervisor", "manager"].map(r => (
                <option key={r} value={r} className="capitalize">{r.charAt(0).toUpperCase() + r.slice(1)}</option>
              ))}
            </select>
          </div>
        </div>
        <button onClick={handleInvite} disabled={saving || !email.trim()}
          className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-semibold hover:bg-red-700 disabled:opacity-50">
          {saving ? <RefreshCw className="size-4 animate-spin" /> : <UserPlus className="size-4" />}
          Send Invitation
        </button>

        {lastUrl && (
          <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
            <p className="text-xs font-semibold text-green-800 mb-1.5">Invitation link (share with invitee):</p>
            <div className="flex items-center gap-2 bg-white rounded border border-green-200 px-3 py-2">
              <code className="text-xs text-green-700 flex-1 break-all">{lastUrl}</code>
              <button onClick={() => { navigator.clipboard.writeText(lastUrl); toast.success("Copied!"); }}
                className="text-gray-400 hover:text-gray-600 shrink-0">
                <Copy className="size-4" />
              </button>
            </div>
            <button onClick={() => setLastUrl(null)} className="text-[10px] text-green-700 mt-1.5 hover:underline">Dismiss</button>
          </div>
        )}
      </div>

      {/* Pending invites */}
      {pending.length > 0 && (
        <div className="bg-white rounded-xl border overflow-hidden">
          <div className="px-5 py-3 border-b flex items-center gap-2">
            <Clock className="size-3.5 text-amber-500" />
            <h3 className="text-sm font-semibold text-gray-900">Pending ({pending.length})</h3>
          </div>
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-gray-50 border-b">
                {["Email", "Role", "Invited By", "Expires", ""].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-gray-500 font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {pending.map((inv: any) => (
                <tr key={inv._id} className="hover:bg-gray-50/50">
                  <td className="px-4 py-3 font-medium text-gray-900">{inv.email}</td>
                  <td className="px-4 py-3 capitalize text-gray-600">{inv.role}</td>
                  <td className="px-4 py-3 text-gray-500">{inv.invitedByName}</td>
                  <td className="px-4 py-3 text-gray-400">{new Date(inv.expiresAt).toLocaleDateString()}</td>
                  <td className="px-4 py-3">
                    <button onClick={async () => { await cancelInvite({ id: inv._id }); toast.success("Invitation cancelled."); }}
                      className="flex items-center gap-1 text-red-600 hover:bg-red-50 px-2 py-1 rounded text-[10px] font-medium">
                      <XCircle className="size-3" /> Cancel
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Accepted invites */}
      {accepted.length > 0 && (
        <div className="bg-white rounded-xl border overflow-hidden">
          <div className="px-5 py-3 border-b flex items-center gap-2">
            <CheckCircle className="size-3.5 text-green-500" />
            <h3 className="text-sm font-semibold text-gray-900">Accepted ({accepted.length})</h3>
          </div>
          <table className="w-full text-xs">
            <thead><tr className="bg-gray-50 border-b">{["Email", "Role", "Accepted"].map(h => <th key={h} className="text-left px-4 py-3 text-gray-500 font-semibold">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-gray-50">
              {accepted.map((inv: any) => (
                <tr key={inv._id} className="hover:bg-gray-50/50">
                  <td className="px-4 py-3 font-medium text-gray-900">{inv.email}</td>
                  <td className="px-4 py-3 capitalize text-gray-600">{inv.role}</td>
                  <td className="px-4 py-3 text-gray-400">{inv.acceptedAt ? timeAgo(inv.acceptedAt) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!pending.length && !accepted.length && (
        <div className="bg-white rounded-xl border py-12 text-center text-sm text-gray-400">
          No invitations yet. Send your first one above.
        </div>
      )}
    </div>
  );
}

// ── Org API Keys Tab ──────────────────────────────────────────────────────────
function OrgApiKeysTab({ orgId, userName }: { orgId: Id<"organizations">; userName: string }) {
  const keys       = useQuery(api.apiKeys.list, { organizationId: orgId }) ?? [];
  const createKey  = useAction(api.apiKeysNode.createForOrg);
  const revokeMut  = useMutation(api.apiKeys.revoke);
  const deleteMut  = useMutation(api.apiKeys.deleteKey);

  const [name,     setName]     = useState("");
  const [perms,    setPerms]    = useState<string[]>(["read"]);
  const [creating, setCreating] = useState(false);
  const [newKey,   setNewKey]   = useState<string | null>(null);
  const [showKey,  setShowKey]  = useState(false);

  function togglePerm(p: string) {
    setPerms(prev => prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p]);
  }

  async function handleCreate() {
    if (!name.trim() || perms.length === 0) { toast.error("Name and at least one permission required."); return; }
    setCreating(true);
    try {
      const result = await createKey({ name: name.trim(), permissions: perms, createdBy: userName, organizationId: orgId });
      setNewKey(result.rawKey);
      setName(""); setPerms(["read"]);
      toast.success("API key generated!");
    } catch (e) { toast.error(String(e)); }
    finally { setCreating(false); }
  }

  return (
    <div className="space-y-5">
      {newKey && (
        <div className="p-4 rounded-xl bg-green-50 border border-green-200">
          <div className="flex items-center gap-2 mb-2">
            <CheckCircle className="size-4 text-green-600" />
            <span className="text-sm font-semibold text-green-800">API Key Generated — copy it now!</span>
          </div>
          <div className="flex items-center gap-2 bg-white rounded-lg p-3 border border-green-200">
            <code className="text-xs font-mono text-green-700 flex-1 break-all">
              {showKey ? newKey : newKey.replace(/./g, "•")}
            </code>
            <button onClick={() => setShowKey(v => !v)} className="text-gray-400 hover:text-gray-600">
              {showKey ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
            <button onClick={() => { navigator.clipboard.writeText(newKey); toast.success("Copied!"); }} className="text-gray-400 hover:text-blue-600">
              <Copy className="size-4" />
            </button>
          </div>
          <button onClick={() => setNewKey(null)} className="text-xs text-green-700 mt-2 hover:underline">I've saved it — dismiss</button>
        </div>
      )}

      <div className="bg-white rounded-xl border p-5 space-y-4">
        <h3 className="text-sm font-semibold text-gray-900">Generate API Key</h3>
        <div className="grid grid-cols-3 gap-4 items-end">
          <div className="col-span-2">
            <label className="text-xs font-medium text-gray-600 block mb-1.5">Key Name</label>
            <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Zapier, Mobile App"
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-gray-50 focus:outline-none focus:ring-2 focus:ring-red-500" />
          </div>
          <button onClick={handleCreate} disabled={creating || !name.trim() || perms.length === 0}
            className="flex items-center justify-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-semibold hover:bg-red-700 disabled:opacity-50">
            {creating ? <RefreshCw className="size-4 animate-spin" /> : <Plus className="size-4" />}
            Generate
          </button>
        </div>
        <div>
          <label className="text-xs font-medium text-gray-600 block mb-2">Permissions</label>
          <div className="flex gap-3">
            {PERMISSIONS.map(p => (
              <label key={p} className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={perms.includes(p)} onChange={() => togglePerm(p)} className="rounded text-red-600" />
                <span className="text-xs capitalize text-gray-700">{p}</span>
              </label>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border overflow-hidden">
        <div className="px-5 py-3 border-b"><h3 className="text-sm font-semibold text-gray-900">API Keys ({keys.length})</h3></div>
        {!keys.length ? (
          <div className="py-10 text-center text-xs text-gray-400">No keys yet.</div>
        ) : (
          <table className="w-full text-xs">
            <thead><tr className="bg-gray-50 border-b">{["Name", "Prefix", "Permissions", "Status", "Calls", ""].map(h => <th key={h} className="text-left px-4 py-3 text-gray-500 font-semibold">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-gray-50">
              {keys.map((k: any) => (
                <tr key={k._id} className="hover:bg-gray-50/50">
                  <td className="px-4 py-3 font-medium text-gray-900">{k.name}</td>
                  <td className="px-4 py-3 font-mono text-gray-500">{k.keyPrefix}…</td>
                  <td className="px-4 py-3"><div className="flex gap-1">{k.permissions.map((p: string) => <span key={p} className="px-1.5 py-0.5 bg-blue-100 text-blue-700 rounded text-[10px] font-medium capitalize">{p}</span>)}</div></td>
                  <td className="px-4 py-3">{k.isActive ? <span className="text-green-600 font-medium">Active</span> : <span className="text-red-500 font-medium">Revoked</span>}</td>
                  <td className="px-4 py-3 text-gray-500">{k.callCount ?? 0}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      {k.isActive && (
                        <button onClick={async () => { await revokeMut({ id: k._id, revokedBy: userName }); toast.success("Revoked."); }}
                          className="text-[10px] text-amber-600 hover:bg-amber-50 px-2 py-1 rounded font-medium">Revoke</button>
                      )}
                      <button onClick={async () => { if (!confirm("Delete this key?")) return; await deleteMut({ id: k._id, deletedBy: userName }); toast.success("Deleted."); }}
                        className="text-[10px] text-red-600 hover:bg-red-50 px-2 py-1 rounded font-medium">Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ── Org Webhooks Tab ──────────────────────────────────────────────────────────
function OrgWebhooksTab({ orgId, userName }: { orgId: Id<"organizations">; userName: string }) {
  const webhooks   = useQuery(api.webhooks.list, { organizationId: orgId }) ?? [];
  const createMut  = useMutation(api.webhooks.create);
  const updateMut  = useMutation(api.webhooks.update);
  const removeMut  = useMutation(api.webhooks.remove);
  const testAction = useAction(api.webhooksNode.test);

  const [name,   setName]   = useState("");
  const [url,    setUrl]    = useState("");
  const [secret, setSecret] = useState("");
  const [evts,   setEvts]   = useState<string[]>(["job.created"]);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState<string | null>(null);

  const COMMON_EVENTS = [
    "job.created", "job.completed", "job.status_changed",
    "invoice.created", "invoice.paid",
    "customer.created", "time_off.submitted",
  ];

  function toggleEvent(e: string) {
    setEvts(prev => prev.includes(e) ? prev.filter(x => x !== e) : [...prev, e]);
  }

  async function handleCreate() {
    if (!name || !url || !secret || evts.length === 0) { toast.error("All fields required."); return; }
    setSaving(true);
    try {
      await createMut({ name, url, events: evts, secret, createdBy: userName, organizationId: orgId });
      setName(""); setUrl(""); setSecret(""); setEvts(["job.created"]);
      toast.success("Webhook created!");
    } catch (e) { toast.error(String(e)); }
    finally { setSaving(false); }
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border p-5 space-y-4">
        <h3 className="text-sm font-semibold text-gray-900">Add Webhook Endpoint</h3>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1.5">Name</label>
            <input value={name} onChange={e => setName(e.target.value)} placeholder="Slack Notifications"
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-gray-50 focus:outline-none focus:ring-2 focus:ring-red-500" />
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1.5">Endpoint URL</label>
            <input value={url} onChange={e => setUrl(e.target.value)} placeholder="https://your-app.com/webhooks"
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-gray-50 focus:outline-none focus:ring-2 focus:ring-red-500" />
          </div>
        </div>
        <div>
          <label className="text-xs font-medium text-gray-600 block mb-1.5">Signing Secret</label>
          <input value={secret} onChange={e => setSecret(e.target.value)} placeholder="HMAC-SHA256 signing secret"
            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-gray-50 focus:outline-none focus:ring-2 focus:ring-red-500" />
        </div>
        <div>
          <label className="text-xs font-medium text-gray-600 block mb-2">Events</label>
          <div className="flex flex-wrap gap-2">
            {COMMON_EVENTS.map(e => (
              <button key={e} type="button" onClick={() => toggleEvent(e)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-all ${
                  evts.includes(e) ? "bg-red-600 text-white border-red-600" : "bg-gray-50 text-gray-600 border-gray-200 hover:border-gray-300"
                }`}>{e}</button>
            ))}
          </div>
        </div>
        <button onClick={handleCreate} disabled={saving}
          className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-semibold hover:bg-red-700 disabled:opacity-50">
          {saving ? <RefreshCw className="size-4 animate-spin" /> : <Plus className="size-4" />} Add Webhook
        </button>
      </div>

      {webhooks.length > 0 && (
        <div className="space-y-3">
          {webhooks.map((h: any) => (
            <div key={h._id} className="bg-white rounded-xl border p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-semibold text-sm text-gray-900">{h.name}</span>
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${h.isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
                      {h.isActive ? "Active" : "Disabled"}
                    </span>
                  </div>
                  <code className="text-xs text-gray-500 break-all">{h.url}</code>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {h.events.map((e: string) => <span key={e} className="px-1.5 py-0.5 bg-blue-50 text-blue-700 rounded text-[10px]">{e}</span>)}
                  </div>
                  <div className="flex gap-4 mt-2 text-[10px] text-gray-400">
                    <span>✓ {h.successCount} delivered</span>
                    <span>✗ {h.failureCount} failed</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button onClick={async () => { setTesting(h._id); try { const r = await testAction({ id: h._id }); r.success ? toast.success(`Test OK: ${r.status}`) : toast.error(`Failed: ${r.error}`); } catch { toast.error("Test failed"); } finally { setTesting(null); } }}
                    disabled={testing === h._id}
                    className="flex items-center gap-1 px-2.5 py-1.5 text-xs bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 disabled:opacity-50">
                    {testing === h._id ? <RefreshCw className="size-3 animate-spin" /> : <Send className="size-3" />} Test
                  </button>
                  <button onClick={async () => { await updateMut({ id: h._id, isActive: !h.isActive }); toast.success(h.isActive ? "Disabled." : "Enabled."); }}
                    className="p-1.5 text-gray-400 hover:text-gray-600">
                    {h.isActive ? <ToggleRight className="size-5 text-green-500" /> : <ToggleLeft className="size-5" />}
                  </button>
                  <button onClick={async () => { await removeMut({ id: h._id }); toast.success("Removed."); }} className="p-1.5 text-gray-400 hover:text-red-600">
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {!webhooks.length && (
        <div className="bg-white rounded-xl border py-12 text-center text-sm text-gray-400">No webhooks yet. Add one above.</div>
      )}
    </div>
  );
}

// ── Imports Tab ───────────────────────────────────────────────────────────────
function ImportsTab() {
  const importMut = useMutation(api.admin.importAll);
  const [section, setSection] = useState<"jobs" | "customers" | "employees" | "invoices">("jobs");
  const [jsonInput, setJsonInput] = useState("");
  const [loading,   setLoading]   = useState(false);
  const [result,    setResult]    = useState<{ success: boolean; msg: string } | null>(null);

  const examples: Record<string, string> = {
    employees: JSON.stringify([{ name: "Jane Smith", role: "technician", email: "jane@company.com", salary: 65000, certifications: ["sprinkler"] }], null, 2),
    customers: JSON.stringify([{ name: "Acme Corp", address: "123 Main St", city: "Columbia", state: "MD", phone: "410-555-0100" }], null, 2),
    jobs:      JSON.stringify([{ customerName: "Acme Corp", serviceType: "sprinkler_inspection", status: "completed", revenue: 450, scheduledDate: "2025-03-15" }], null, 2),
    invoices:  JSON.stringify([{ customerName: "Acme Corp", amount: 450, status: "paid", dueDate: "2025-04-01" }], null, 2),
  };

  async function handleImport() {
    if (!jsonInput.trim()) { toast.error("Paste JSON data first."); return; }
    setLoading(true);
    setResult(null);
    try {
      const rows = JSON.parse(jsonInput);
      const arr = Array.isArray(rows) ? rows : [rows];
      const res = await importMut({ data: { [section]: arr } });
      const count: number = (res as any)[section] ?? arr.length;
      setResult({ success: true, msg: `Imported ${count} ${section} successfully.` });
      toast.success(`Imported ${count} ${section}!`);
      setJsonInput("");
    } catch (e: any) {
      const msg = e?.message ?? "Import failed.";
      setResult({ success: false, msg });
      toast.error("Import failed — check your JSON.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-sm font-semibold text-gray-900">Data Import</h2>
        <p className="text-xs text-gray-500 mt-0.5">
          Import your existing data as a JSON array. Jobs can reference customers by name and will be linked automatically.
        </p>
      </div>

      {/* Section selector */}
      <div className="flex gap-2 flex-wrap">
        {(["jobs", "customers", "employees", "invoices"] as const).map(s => (
          <button key={s} onClick={() => { setSection(s); setJsonInput(""); setResult(null); }}
            className={`px-3 py-1.5 text-xs rounded-lg font-semibold capitalize transition-colors ${
              section === s ? "bg-red-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}>
            {s}
          </button>
        ))}
      </div>

      {/* JSON paste area */}
      <div className="bg-white rounded-xl border overflow-hidden">
        <div className="px-5 py-3 border-b flex items-center justify-between">
          <h3 className="text-xs font-semibold text-gray-700 capitalize">Paste {section} JSON</h3>
          <button onClick={() => setJsonInput(examples[section])}
            className="text-[10px] text-red-600 hover:underline font-medium">
            Load example
          </button>
        </div>
        <div className="p-4 space-y-3">
          <textarea
            value={jsonInput}
            onChange={e => setJsonInput(e.target.value)}
            rows={12}
            placeholder={`Paste a JSON array of ${section}...\n\nExample:\n${examples[section]}`}
            className="w-full text-xs font-mono border border-gray-200 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-red-500 bg-gray-50 resize-y placeholder:text-gray-400"
          />

          {result && (
            <div className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
              result.success
                ? "bg-green-50 text-green-700 border border-green-200"
                : "bg-red-50 text-red-700 border border-red-200"
            }`}>
              {result.success
                ? <CheckCircle className="size-3.5 shrink-0" />
                : <XCircle className="size-3.5 shrink-0" />}
              {result.msg}
            </div>
          )}

          <button
            onClick={handleImport}
            disabled={loading || !jsonInput.trim()}
            className="w-full bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white rounded-xl py-2.5 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            {loading
              ? <><div className="size-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Importing…</>
              : <><Upload className="size-3.5" /> Import {section.charAt(0).toUpperCase() + section.slice(1)}</>
            }
          </button>
        </div>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-xs text-blue-800 leading-relaxed">
        <strong className="block mb-1">Tips for a smooth import:</strong>
        <ul className="space-y-1 list-disc list-inside">
          <li>Paste a JSON array (not a single object).</li>
          <li>Jobs referencing customers by <code className="bg-blue-100 px-1 rounded">customerName</code> will auto-link.</li>
          <li>Dates should be in <code className="bg-blue-100 px-1 rounded">YYYY-MM-DD</code> format.</li>
          <li>Leave <code className="bg-blue-100 px-1 rounded">_id</code> out — the system assigns IDs automatically.</li>
        </ul>
      </div>
    </div>
  );
}

// ── Audit Log Tab ─────────────────────────────────────────────────────────────
function AuditLogTab({ orgId }: { orgId: Id<"organizations"> }) {
  const [severity, setSeverity] = useState<string>("");
  const [search,   setSearch]   = useState<string>("");

  const logs  = useQuery(api.auditLog.list,     { organizationId: orgId, limit: 200, severity: severity || undefined }) ?? [];
  const stats = useQuery(api.auditLog.getStats,  { organizationId: orgId });

  const filtered = search
    ? logs.filter((l: any) =>
        l.action.toLowerCase().includes(search.toLowerCase()) ||
        l.userName.toLowerCase().includes(search.toLowerCase()) ||
        (l.targetType ?? "").toLowerCase().includes(search.toLowerCase())
      )
    : logs;

  function exportCsv() {
    const header = "Time,User,Action,Target Type,Target ID,Severity,Details";
    const rows = filtered.map((l: any) =>
      [
        new Date(l.timestamp).toISOString(),
        l.userName,
        l.action,
        l.targetType ?? "",
        l.targetId   ?? "",
        l.severity,
        (l.details ?? "").replace(/,/g, ";"),
      ].join(",")
    );
    const csv  = [header, ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href     = url;
    a.download = `audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const sevColor = (s: string) =>
    s === "critical" ? "bg-red-100 text-red-700"
    : s === "warning"  ? "bg-amber-100 text-amber-700"
    : s === "info"     ? "bg-blue-100 text-blue-700"
    : "bg-gray-100 text-gray-600";

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-gray-900">Audit Log</h2>
          <p className="text-xs text-gray-500 mt-0.5">All actions performed within your organization</p>
        </div>
        <button onClick={exportCsv}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 font-medium">
          <Download className="size-3.5" /> Export CSV
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Total Events",  value: stats?.total    ?? "—", icon: Activity,      color: "text-blue-600",   bg: "bg-blue-50"  },
          { label: "Today",         value: stats?.today    ?? "—", icon: Clock,         color: "text-green-600",  bg: "bg-green-50" },
          { label: "Critical",      value: stats?.critical ?? "—", icon: AlertTriangle, color: "text-red-600",    bg: "bg-red-50"   },
          { label: "Warnings",      value: stats?.warning  ?? "—", icon: Info,          color: "text-amber-600",  bg: "bg-amber-50" },
        ].map(s => (
          <div key={s.label} className={`${s.bg} rounded-xl p-3 flex items-center gap-3`}>
            <s.icon className={`size-4 ${s.color} shrink-0`} />
            <div>
              <div className={`text-lg font-bold ${s.color}`}>{s.value}</div>
              <div className="text-[10px] text-gray-500">{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Filter className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-gray-400" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search action, user, target…"
            className="w-full pl-8 pr-3 py-2 text-xs border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-red-500" />
        </div>
        <select value={severity} onChange={e => setSeverity(e.target.value)}
          className="px-3 py-2 text-xs border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-red-500">
          <option value="">All severities</option>
          <option value="critical">Critical</option>
          <option value="warning">Warning</option>
          <option value="info">Info</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border overflow-hidden">
        {!filtered.length ? (
          <div className="py-12 text-center text-sm text-gray-400">
            {logs.length === 0 ? "No audit events yet for your organization." : "No events match your filters."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-gray-50 border-b">
                  {["Time", "User", "Action", "Target", "Severity"].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-gray-500 font-semibold whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.slice(0, 100).map((l: any) => (
                  <tr key={l._id} className="hover:bg-gray-50/50">
                    <td className="px-4 py-2.5 text-gray-400 whitespace-nowrap">
                      {new Date(l.timestamp).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-gray-700 whitespace-nowrap">{l.userName}</td>
                    <td className="px-4 py-2.5">
                      <code className="text-[10px] bg-gray-100 px-1.5 py-0.5 rounded">{l.action}</code>
                    </td>
                    <td className="px-4 py-2.5 text-gray-500">
                      {l.targetType ? <span>{l.targetType}{l.targetId ? <span className="text-gray-300 ml-1">#{l.targetId.slice(-6)}</span> : null}</span> : "—"}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold capitalize ${sevColor(l.severity)}`}>
                        {l.severity}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filtered.length > 100 && (
              <div className="px-4 py-3 bg-gray-50 border-t text-xs text-gray-400 text-center">
                Showing 100 of {filtered.length} events. Export CSV for full history.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Documentation Tab ─────────────────────────────────────────────────────────
const API_BASE = "https://quixotic-partridge-824.convex.site";

const DOC_ENDPOINT_GROUPS = [
  {
    category: "System",
    description: "Health and discovery — no API key required.",
    endpoints: [
      { method: "GET",    path: "/api/v1/healthz",    auth: "none",  desc: "Ping to confirm the API is up. Returns 200 OK. Use in uptime monitors — no key needed.", note: null },
      { method: "GET",    path: "/api/v1/me",         auth: "any",   desc: "Returns the name, permissions, and call count of the authenticated key. Use this first to verify a key works.", note: null },
    ],
  },
  {
    category: "Jobs",
    description: "Service jobs from scheduling to completion. Completing a job auto-creates a draft invoice.",
    endpoints: [
      { method: "GET",    path: "/api/v1/jobs",       auth: "read",  desc: "List jobs. Filter with ?status=scheduled|in_progress|completed|cancelled or ?date=YYYY-MM-DD.", note: null },
      { method: "POST",   path: "/api/v1/jobs",       auth: "write", desc: "Create a scheduled job. Required: customerId, serviceType, scheduledDate.", note: "Revenue auto-fills from your customer pricing table if omitted." },
      { method: "GET",    path: "/api/v1/jobs/:id",   auth: "read",  desc: "Full job details: status, assigned tech, notes, revenue, and timestamps.", note: null },
      { method: "PUT",    path: "/api/v1/jobs/:id",   auth: "write", desc: "Update any field — status, assignedEmployeeId, notes, revenue, scheduledDate.", note: "⚡ status='completed' automatically creates a draft invoice." },
      { method: "DELETE", path: "/api/v1/jobs/:id",   auth: "admin", desc: "Permanently delete a job. Prefer status='cancelled' to keep the audit trail.", note: null },
    ],
  },
  {
    category: "Open Jobs",
    description: "Unscheduled work in the priority queue waiting to be assigned by a manager.",
    endpoints: [
      { method: "GET",    path: "/api/v1/open-jobs",  auth: "read",  desc: "List the unscheduled queue with urgency, compliance status, and days overdue.", note: null },
      { method: "POST",   path: "/api/v1/open-jobs",  auth: "write", desc: "Push work into the queue from a CRM or customer intake form — it appears in the AI scheduling view.", note: null },
    ],
  },
  {
    category: "Customers",
    description: "The facilities your team services — contacts, compliance schedules, and pricing.",
    endpoints: [
      { method: "GET",    path: "/api/v1/customers",     auth: "read",  desc: "List all customers with contact info, facility type, and compliance status.", note: null },
      { method: "POST",   path: "/api/v1/customers",      auth: "write", desc: "Create a customer. Required: name, facilityType, address. Optional: contactName, contactPhone.", note: null },
      { method: "GET",    path: "/api/v1/customers/:id",  auth: "read",  desc: "Full customer details plus service history summary and next service due date.", note: null },
      { method: "PUT",    path: "/api/v1/customers/:id",  auth: "write", desc: "Update address, contact info, pricing tier, or compliance settings.", note: null },
    ],
  },
  {
    category: "Invoices",
    description: "Billing records — auto-generated on job completion, or create manually for adjustments.",
    endpoints: [
      { method: "GET",    path: "/api/v1/invoices",     auth: "read",  desc: "List invoices. Filter by ?status=draft|sent|paid|overdue|void.", note: null },
      { method: "POST",   path: "/api/v1/invoices",      auth: "write", desc: "Manually create an invoice — for adjustments or standalone billing outside a job.", note: null },
      { method: "GET",    path: "/api/v1/invoices/:id",  auth: "read",  desc: "Single invoice with line items, amount due, and payment status.", note: null },
      { method: "PUT",    path: "/api/v1/invoices/:id",  auth: "write", desc: "Update an invoice — change status, amount, or notes.", note: "⚡ status='paid' fires an invoice.paid webhook to all subscribed endpoints." },
    ],
  },
  {
    category: "Employees",
    description: "Your workforce — requires admin permission. Treat this data as sensitive.",
    endpoints: [
      { method: "GET",    path: "/api/v1/employees",     auth: "admin", desc: "List all employees: role, certifications, salary, billing rate, utilization YTD.", note: "Never expose to client-facing apps." },
      { method: "POST",   path: "/api/v1/employees",      auth: "admin", desc: "Create an employee record. Salary and billing rate feed the profit engine.", note: null },
      { method: "GET",    path: "/api/v1/employees/:id",  auth: "admin", desc: "Full profile: shop days used, utilization YTD, and assignment history.", note: null },
    ],
  },
  {
    category: "Service Requests, Time Off & Analytics",
    description: "Supporting resources for workforce operations and reporting.",
    endpoints: [
      { method: "GET",    path: "/api/v1/service-requests", auth: "read",  desc: "List customer-initiated service requests with status and preferred dates.", note: null },
      { method: "POST",   path: "/api/v1/service-requests", auth: "write", desc: "Submit a request from an external form or customer portal.", note: null },
      { method: "GET",    path: "/api/v1/time-off",         auth: "admin", desc: "List time-off requests with approval status.", note: null },
      { method: "POST",   path: "/api/v1/time-off",         auth: "write", desc: "Submit a time-off request. Required: employeeId, startDate, endDate, type.", note: null },
      { method: "GET",    path: "/api/v1/analytics",        auth: "admin", desc: "Full snapshot: revenue, job counts, utilization, invoice aging, profit metrics.", note: "Same data as the Manager dashboard — ideal for external BI tools." },
      { method: "POST",   path: "/api/v1/webhooks/test",    auth: "admin", desc: "Manually fire a test payload to a registered webhook endpoint.", note: "Use this to validate your server's signature verification code." },
    ],
  },
];

const DOC_WEBHOOK_GROUPS = [
  { label: "Jobs",             color: "bg-blue-50 text-blue-700 border-blue-100",    desc: "Job state changes", events: ["job.created","job.updated","job.completed","job.assigned","job.cancelled"] },
  { label: "Invoices",         color: "bg-green-50 text-green-700 border-green-100", desc: "Billing events — connect to QuickBooks or Stripe", events: ["invoice.created","invoice.paid","invoice.voided"] },
  { label: "Customers",        color: "bg-amber-50 text-amber-700 border-amber-100", desc: "Customer record changes — sync to your CRM", events: ["customer.created","customer.updated"] },
  { label: "Employees",        color: "bg-orange-50 text-orange-700 border-orange-100", desc: "Workforce events — sync to HR/payroll", events: ["employee.created","employee.updated"] },
  { label: "Time Off",         color: "bg-rose-50 text-rose-700 border-rose-100",    desc: "Request lifecycle", events: ["time_off.submitted","time_off.approved","time_off.denied"] },
  { label: "Service Requests", color: "bg-purple-50 text-purple-700 border-purple-100", desc: "Customer-initiated requests", events: ["service_request.created","service_request.resolved"] },
  { label: "Open Jobs",        color: "bg-indigo-50 text-indigo-700 border-indigo-100", desc: "Queue management", events: ["open_job.created","open_job.assigned"] },
  { label: "API Keys",         color: "bg-gray-50 text-gray-700 border-gray-100",    desc: "Access control audit trail", events: ["api_key.created","api_key.revoked"] },
];

function DocumentationTab() {
  const [section, setSection] = useState<"overview"|"endpoints"|"webhooks"|"examples">("overview");
  const [copied,  setCopied]  = useState<string | null>(null);

  function copy(text: string, key: string) {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(key);
      setTimeout(() => setCopied(null), 1500);
    });
  }

  const methodColor = (m: string) =>
    m === "GET"    ? "bg-blue-100 text-blue-700"
    : m === "POST"   ? "bg-green-100 text-green-700"
    : m === "PUT"    ? "bg-amber-100 text-amber-700"
    : m === "DELETE" ? "bg-red-100 text-red-700"
    : "bg-gray-100 text-gray-600";

  const authBadge = (a: string) =>
    a === "admin" ? "bg-purple-100 text-purple-700 font-semibold"
    : a === "write" ? "bg-amber-100 text-amber-700 font-semibold"
    : a === "read"  ? "bg-blue-100 text-blue-700 font-semibold"
    : "bg-gray-100 text-gray-500";

  const SECTIONS = [
    { id: "overview",   label: "Overview"   },
    { id: "endpoints",  label: "Endpoints"  },
    { id: "webhooks",   label: "Webhooks"   },
    { id: "examples",   label: "Examples"   },
  ] as const;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-gray-900">API & Webhook Documentation</h2>
          <p className="text-xs text-gray-500 mt-0.5">Connect TechForce Pro to your external systems via REST API or real-time Webhooks</p>
        </div>
        <a href={`${API_BASE}/api/v1`} target="_blank" rel="noreferrer"
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 font-medium">
          <Globe className="size-3.5" /> Live Reference <ExternalLink className="size-3" />
        </a>
      </div>

      {/* Sub-nav */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-fit">
        {SECTIONS.map(s => (
          <button key={s.id} onClick={() => setSection(s.id)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              section === s.id ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700"
            }`}>
            {s.label}
          </button>
        ))}
      </div>

      {/* ── OVERVIEW ── */}
      {section === "overview" && (
        <div className="space-y-4">

          {/* What is this? */}
          <div className="bg-gradient-to-br from-gray-900 to-gray-800 rounded-xl p-5 text-white">
            <h3 className="text-sm font-bold mb-2">Two Ways to Integrate</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-white/10 rounded-lg p-3">
                <div className="text-xs font-semibold text-white mb-1 flex items-center gap-1.5">
                  <Key className="size-3.5 text-amber-400" /> REST API — Pull on demand
                </div>
                <p className="text-[11px] text-gray-300 leading-relaxed">Your system asks TechForce for data whenever it needs it — import jobs, create customers, fetch invoices, pull analytics. Requires an API key in every request header.</p>
              </div>
              <div className="bg-white/10 rounded-lg p-3">
                <div className="text-xs font-semibold text-white mb-1 flex items-center gap-1.5">
                  <Webhook className="size-3.5 text-blue-400" /> Webhooks — Push in real time
                </div>
                <p className="text-[11px] text-gray-300 leading-relaxed">TechForce notifies your server the instant something happens — job completed, invoice paid, employee clocked in. No polling needed; events arrive within seconds.</p>
              </div>
            </div>
          </div>

          {/* Quick start */}
          <div className="bg-white rounded-xl border p-4 space-y-3">
            <h3 className="text-xs font-semibold text-gray-700 flex items-center gap-2">
              <Activity className="size-3.5 text-green-500" /> Quick Start — 3 steps
            </h3>
            <div className="space-y-3">
              {[
                { step: "1", title: "Generate an API key", desc: "Go to the API Keys tab → Generate New Key. Choose the minimum permissions your integration needs (read for dashboards, write for creating records, admin for full access)." },
                { step: "2", title: "Make your first request", desc: "Call /api/v1/me with your key to confirm it works. The response shows your key name, permissions, and call count." },
                { step: "3", title: "Register a webhook (optional)", desc: "Go to the Webhooks tab → Add Webhook Endpoint. Enter your server URL, a signing secret, and pick the events you care about. Click Test to verify delivery." },
              ].map(s => (
                <div key={s.step} className="flex items-start gap-3">
                  <div className="size-5 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">{s.step}</div>
                  <div>
                    <div className="text-xs font-semibold text-gray-800">{s.title}</div>
                    <div className="text-[11px] text-gray-500 leading-relaxed mt-0.5">{s.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Base URL + Auth */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white rounded-xl border p-4 space-y-2">
              <h3 className="text-xs font-semibold text-gray-700 flex items-center gap-2">
                <Globe className="size-3.5 text-blue-500" /> Base URL
              </h3>
              <div className="flex items-center gap-2 bg-gray-50 border rounded-lg px-3 py-2">
                <code className="text-xs text-gray-700 flex-1 break-all">{API_BASE}/api/v1</code>
                <button onClick={() => copy(`${API_BASE}/api/v1`, "base")} className="text-gray-400 hover:text-gray-700 shrink-0">
                  {copied === "base" ? <CheckCircle className="size-3.5 text-green-500" /> : <Copy className="size-3.5" />}
                </button>
              </div>
            </div>
            <div className="bg-white rounded-xl border p-4 space-y-2">
              <h3 className="text-xs font-semibold text-gray-700 flex items-center gap-2">
                <Key className="size-3.5 text-amber-500" /> Authentication Header
              </h3>
              <div className="flex items-center gap-2 bg-gray-900 rounded-lg px-3 py-2">
                <code className="text-xs text-green-400 flex-1">Authorization: Bearer YOUR_KEY</code>
                <button onClick={() => copy("Authorization: Bearer YOUR_KEY", "auth")} className="text-gray-500 hover:text-gray-300 shrink-0">
                  {copied === "auth" ? <CheckCircle className="size-3.5 text-green-500" /> : <Copy className="size-3.5" />}
                </button>
              </div>
            </div>
          </div>

          {/* Permission levels */}
          <div className="bg-white rounded-xl border p-4 space-y-3">
            <h3 className="text-xs font-semibold text-gray-700 flex items-center gap-2">
              <Shield className="size-3.5 text-purple-500" /> Permission Levels — Principle of Least Privilege
            </h3>
            <p className="text-[11px] text-gray-500">Give each API key only the permissions it actually needs. If a key is exposed, a narrow scope limits the damage.</p>
            <div className="space-y-2.5">
              {[
                { level: "read",  color: "bg-blue-100 text-blue-700",   desc: "List and fetch jobs, customers, invoices, open jobs, service requests. Use for dashboards, reporting, and read-only integrations." },
                { level: "write", color: "bg-amber-100 text-amber-700", desc: "Everything in read + create and update records. Use for CRMs, scheduling tools, and customer intake forms." },
                { level: "admin", color: "bg-purple-100 text-purple-700", desc: "Everything in write + employee data, analytics, webhook testing, and delete operations. Use sparingly — treat like a root password." },
              ].map(p => (
                <div key={p.level} className="flex items-start gap-2">
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold mt-0.5 shrink-0 ${p.color}`}>{p.level}</span>
                  <span className="text-[11px] text-gray-500 leading-relaxed">{p.desc}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Data isolation */}
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
            <div className="flex items-start gap-2">
              <Shield className="size-4 text-blue-600 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-blue-800">Full Data Isolation</p>
                <p className="text-xs text-blue-700 mt-0.5 leading-relaxed">
                  All API responses are scoped to your organization. Your API keys can never read or write data belonging to another organization — this is enforced at the database level, not just in application logic.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── ENDPOINTS ── */}
      {section === "endpoints" && (
        <div className="space-y-4">
          {DOC_ENDPOINT_GROUPS.map(group => (
            <div key={group.category} className="bg-white rounded-xl border overflow-hidden">
              <div className="px-4 py-3 border-b bg-gray-50">
                <div className="text-xs font-bold text-gray-800">{group.category}</div>
                <div className="text-[11px] text-gray-500 mt-0.5">{group.description}</div>
              </div>
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b bg-gray-50/50">
                    {["Method", "Endpoint", "Auth", "What it does"].map(h => (
                      <th key={h} className="text-left px-4 py-2 text-gray-500 font-semibold text-[11px]">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {group.endpoints.map((ep, i) => (
                    <tr key={i} className="hover:bg-gray-50/50">
                      <td className="px-4 py-2.5">
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${methodColor(ep.method)}`}>{ep.method}</span>
                      </td>
                      <td className="px-4 py-2.5">
                        <code className="text-[10px] text-gray-700 font-mono">{ep.path}</code>
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={`px-1.5 py-0.5 rounded text-[10px] ${authBadge(ep.auth)}`}>{ep.auth}</span>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="text-[11px] text-gray-600">{ep.desc}</div>
                        {ep.note && (
                          <div className="text-[10px] text-amber-600 mt-0.5 flex items-start gap-1">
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
      )}

      {/* ── WEBHOOKS ── */}
      {section === "webhooks" && (
        <div className="space-y-4">

          {/* What are webhooks */}
          <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-4">
            <h3 className="text-xs font-bold text-blue-900 flex items-center gap-2 mb-2">
              <Webhook className="size-3.5 text-blue-600" /> What are Webhooks?
            </h3>
            <p className="text-[11px] text-blue-800 leading-relaxed mb-3">
              Webhooks are <strong>real-time push notifications</strong>. Instead of your app asking TechForce "did anything change?" on a schedule (polling), TechForce instantly POSTs a JSON payload to your server when an event occurs — like a job being completed or an invoice being paid. This is faster, cheaper, and more reliable than polling.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-white rounded-lg p-2.5 border border-blue-100">
                <div className="text-[10px] font-semibold text-gray-700 mb-1">Common use cases</div>
                <ul className="text-[11px] text-gray-500 space-y-0.5">
                  <li>• Sync paid invoices to QuickBooks</li>
                  <li>• Notify Slack when jobs complete</li>
                  <li>• Trigger billing on recurring jobs</li>
                  <li>• Update your CRM on customer changes</li>
                </ul>
              </div>
              <div className="bg-white rounded-lg p-2.5 border border-blue-100">
                <div className="text-[10px] font-semibold text-gray-700 mb-1">How to get started</div>
                <ul className="text-[11px] text-gray-500 space-y-0.5">
                  <li>1. Go to the Webhooks tab</li>
                  <li>2. Enter your server's HTTPS URL</li>
                  <li>3. Create a signing secret</li>
                  <li>4. Select the events you need</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Payload format */}
          <div className="bg-white rounded-xl border p-4 space-y-3">
            <h3 className="text-xs font-semibold text-gray-700">Payload Format</h3>
            <p className="text-[11px] text-gray-500 leading-relaxed">Every event uses the same envelope. The <code className="bg-gray-100 px-1 rounded font-mono">data</code> object contains the full record that changed.</p>
            <div className="bg-gray-900 rounded-lg px-3 py-3">
              <pre className="text-xs text-green-400 font-mono whitespace-pre overflow-x-auto">{`{
  "event": "job.completed",
  "timestamp": "2026-06-01T14:00:00.000Z",
  "data": {
    "id": "abc123",
    "status": "completed",
    "customerId": "cust_456",
    "revenue": 425.00
  }
}`}</pre>
            </div>
          </div>

          {/* Signature verification */}
          <div className="bg-white rounded-xl border p-4 space-y-3">
            <h3 className="text-xs font-semibold text-gray-700 flex items-center gap-2">
              <Shield className="size-3.5 text-red-500" /> Signature Verification — Important
            </h3>
            <p className="text-[11px] text-gray-500 leading-relaxed">
              Every delivery includes an <code className="bg-gray-100 px-1 rounded font-mono">X-TechForce-Signature</code> header containing an HMAC-SHA256 hash of the raw request body, signed with your webhook secret. <strong>Always verify this before processing</strong> — it proves the request genuinely came from TechForce and wasn't forged by an attacker.
            </p>
            <div className="bg-gray-900 rounded-lg px-3 py-3">
              <pre className="text-xs text-green-400 font-mono whitespace-pre overflow-x-auto">{`// Node.js / Express
const crypto = require('crypto');

app.post('/webhooks/techforce', express.raw({ type: 'application/json' }), (req, res) => {
  const sig      = req.headers['x-techforce-signature'];
  const expected = 'sha256=' + crypto
    .createHmac('sha256', process.env.WEBHOOK_SECRET)
    .update(req.body)   // req.body must be the raw Buffer, not parsed JSON
    .digest('hex');

  // timingSafeEqual prevents timing attacks
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return res.status(401).send('Invalid signature');
  }

  const event = JSON.parse(req.body);
  // Handle event.event === 'job.completed', etc.
  res.sendStatus(200); // Respond quickly — process async if needed
});`}
              </pre>
            </div>
            <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
              <AlertTriangle className="size-3.5 text-amber-600 shrink-0 mt-0.5" />
              <p className="text-[11px] text-amber-700 leading-relaxed">Respond with <code className="bg-amber-100 px-1 rounded">2xx</code> within 10 seconds or TechForce will retry with exponential back-off. Offload heavy work to a background queue so you can return 200 immediately.</p>
            </div>
          </div>

          {/* Event groups */}
          <div className="bg-white rounded-xl border p-4 space-y-4">
            <h3 className="text-xs font-semibold text-gray-700">Available Events by Category</h3>
            <div className="space-y-3">
              {DOC_WEBHOOK_GROUPS.map(group => (
                <div key={group.label}>
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${group.color}`}>{group.label}</span>
                    <span className="text-[11px] text-gray-400">{group.desc}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {group.events.map(e => (
                      <code key={e} className="text-[11px] bg-gray-50 border border-gray-100 text-gray-600 px-2 py-1 rounded font-mono">{e}</code>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── EXAMPLES ── */}
      {section === "examples" && (
        <div className="space-y-4">
          {[
            {
              label: "1. Verify your key works",
              note: "Always start here. The response shows key name, permissions, and call count.",
              code: `curl -H "Authorization: Bearer YOUR_KEY" \\\n  "${API_BASE}/api/v1/me"`,
            },
            {
              label: "2. List today's jobs",
              note: "Filter by date to pull the schedule into an external dashboard or dispatch tool.",
              code: `curl -H "Authorization: Bearer YOUR_KEY" \\\n  "${API_BASE}/api/v1/jobs?status=scheduled"`,
            },
            {
              label: "3. Create a customer",
              note: "After creation the customer is immediately available for job scheduling.",
              code: `curl -X POST \\\n  -H "Authorization: Bearer YOUR_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"name":"Acme Corp","facilityType":"Office","address":"123 Main St","contactName":"Jane Doe","contactPhone":"555-1234"}' \\\n  "${API_BASE}/api/v1/customers"`,
            },
            {
              label: "4. Mark an invoice as paid",
              note: "Fires an invoice.paid webhook to all subscribers — use this from your payment processor's callback.",
              code: `curl -X PUT \\\n  -H "Authorization: Bearer YOUR_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"status":"paid"}' \\\n  "${API_BASE}/api/v1/invoices/INVOICE_ID"`,
            },
            {
              label: "5. Submit a time-off request",
              note: "Triggers the time_off.submitted webhook and queues it for manager approval.",
              code: `curl -X POST \\\n  -H "Authorization: Bearer YOUR_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"employeeId":"EMP_ID","startDate":"2026-07-01","endDate":"2026-07-05","type":"vacation"}' \\\n  "${API_BASE}/api/v1/time-off"`,
            },
            {
              label: "6. Pull analytics into a BI tool",
              note: "Returns the full business snapshot — same data powering the Manager dashboard. Requires admin key.",
              code: `curl -H "Authorization: Bearer ADMIN_KEY" \\\n  "${API_BASE}/api/v1/analytics"`,
            },
          ].map((ex, i) => (
            <div key={i} className="bg-white rounded-xl border overflow-hidden">
              <div className="px-4 py-2.5 border-b bg-gray-50 flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <Code2 className="size-3.5 text-gray-400" />
                    <span className="text-xs font-semibold text-gray-700">{ex.label}</span>
                  </div>
                  <p className="text-[11px] text-gray-400 mt-0.5 ml-5">{ex.note}</p>
                </div>
                <button onClick={() => copy(ex.code.replace(/\\n/g, "\n"), `ex${i}`)}
                  className="text-gray-400 hover:text-gray-700 shrink-0 ml-4">
                  {copied === `ex${i}` ? <CheckCircle className="size-3.5 text-green-500" /> : <Copy className="size-3.5" />}
                </button>
              </div>
              <div className="bg-gray-900 px-4 py-3">
                <pre className="text-xs text-green-400 font-mono whitespace-pre-wrap">{ex.code}</pre>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function OrgSettingsTab({ org, orgId }: { org: any; orgId: Id<"organizations"> }) {
  const updateOrg = useMutation(api.organizations.update);
  const [name,    setName]    = useState(org?.name ?? "");
  const [email,   setEmail]   = useState(org?.billingEmail ?? "");
  const [phone,   setPhone]   = useState(org?.phone ?? "");
  const [website, setWebsite] = useState(org?.website ?? "");
  const [saving,  setSaving]  = useState(false);

  const planColor = (p: string) =>
    p === "enterprise" ? "bg-purple-100 text-purple-700"
    : p === "professional" || p === "pro" ? "bg-blue-100 text-blue-700"
    : "bg-gray-100 text-gray-600";

  async function handleSave() {
    setSaving(true);
    try {
      await updateOrg({ id: orgId, name: name.trim(), billingEmail: email.trim(), phone: phone.trim(), website: website.trim() });
      toast.success("Settings saved!");
    } catch (e) { toast.error(String(e)); }
    finally { setSaving(false); }
  }

  return (
    <div className="space-y-5 max-w-xl">
      <div className="bg-white rounded-xl border p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-900">Organization Details</h3>
          <span className={`px-2.5 py-1 rounded-full text-xs font-semibold capitalize ${planColor(org?.plan ?? "")}`}>
            {org?.plan ?? "—"} Plan
          </span>
        </div>
        <div className="space-y-3">
          {[
            { label: "Organization Name", value: name, set: setName, placeholder: "Acme Fire Protection" },
            { label: "Billing Email", value: email, set: setEmail, placeholder: "billing@company.com" },
            { label: "Phone", value: phone, set: setPhone, placeholder: "(555) 000-0000" },
            { label: "Website", value: website, set: setWebsite, placeholder: "https://company.com" },
          ].map(field => (
            <div key={field.label}>
              <label className="text-xs font-medium text-gray-600 block mb-1.5">{field.label}</label>
              <input value={field.value} onChange={e => field.set(e.target.value)} placeholder={field.placeholder}
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-gray-50 focus:outline-none focus:ring-2 focus:ring-red-500" />
            </div>
          ))}
        </div>
        <button onClick={handleSave} disabled={saving}
          className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-semibold hover:bg-red-700 disabled:opacity-50">
          {saving ? <RefreshCw className="size-4 animate-spin" /> : <CheckCircle className="size-4" />}
          Save Changes
        </button>
      </div>

      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
        <div className="flex items-start gap-3">
          <Shield className="size-4 text-amber-600 mt-0.5 shrink-0" />
          <div>
            <p className="text-xs font-semibold text-amber-800">To upgrade your plan</p>
            <p className="text-xs text-amber-700 mt-0.5">Contact your TechForce Pro administrator to change your subscription plan.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
