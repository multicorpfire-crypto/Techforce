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
  Crown, Shield, Upload,
} from "lucide-react";

type Tab = "team" | "invitations" | "imports" | "apikeys" | "webhooks" | "settings";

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
                      {m.isOrgOwner && <Crown className="size-3 text-amber-500" title="Org Owner" />}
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

  const pending  = invites.filter(i => i.status === "pending");
  const accepted = invites.filter(i => i.status === "accepted");
  const expired  = invites.filter(i => i.status !== "pending" && i.status !== "accepted");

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
              {pending.map(inv => (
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
              {accepted.map(inv => (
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
