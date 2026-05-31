import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import { useEffect, useRef, useState, useCallback } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  AlertCircle, Check, ChevronRight, Cpu, Edit3, MapPin, Navigation,
  Plus, Radio, RefreshCw, Signal, SignalZero, Trash2, Truck, X, Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";

// ─── Types ──────────────────────────────────────────────────────────────────

interface Van {
  _id: string;
  name: string;
  licensePlate: string;
  make: string;
  model: string;
  year: number;
  color: string;
  assignedEmployeeId?: string | null;
  assignedEmployeeName?: string | null;
  gpsTrackerId?: string | null;
  gpsTrackerSerial?: string | null;
  gpsTrackerModel?: string | null;
  gpsTrackerInstalledAt?: number | null;
  lat?: number | null;
  lng?: number | null;
  speed: number;
  heading: number;
  lastLocationUpdate?: number | null;
  status: string;
  notes?: string | null;
}

// ─── Leaflet icon fix ────────────────────────────────────────────────────────
delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "/leaflet/marker-icon-2x.png",
  iconUrl:       "/leaflet/marker-icon.png",
  shadowUrl:     "/leaflet/marker-shadow.png",
});

function vanDivIcon(van: Van, isSelected: boolean) {
  const speed  = van.speed ?? 0;
  const hasGps = !!van.gpsTrackerId;
  let color = "#6b7280";
  if (hasGps) {
    if (van.status === "inactive") color = "#6b7280";
    else if (speed > 5) color = "#2563eb";
    else if (speed > 0) color = "#f59e0b";
    else color = "#16a34a";
  }
  const size = isSelected ? 42 : 34;
  const html = `
    <div style="
      width:${size}px;height:${size}px;border-radius:50%;
      background:${color};border:3px solid white;
      box-shadow:0 2px 8px rgba(0,0,0,0.35);
      display:flex;align-items:center;justify-content:center;
      transition:all .2s;
    ">
      <svg xmlns='http://www.w3.org/2000/svg' width='${Math.round(size*0.52)}' height='${Math.round(size*0.52)}' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'>
        <path d='M1 3h15l4 5v4H1V3z'/><path d='M1 12v4h1'/><path d='M16 16h4'/><circle cx='5.5' cy='18.5' r='2.5'/><circle cx='18.5' cy='18.5' r='2.5'/>
      </svg>
    </div>`;
  return L.divIcon({ html, className: "", iconSize: [size, size], iconAnchor: [size / 2, size / 2] });
}

// ─── Map auto-pan ────────────────────────────────────────────────────────────
function MapPanner({ van }: { van: Van | null }) {
  const map  = useMap();
  const prev = useRef<string | null>(null);
  useEffect(() => {
    if (!van?.lat || !van?.lng) return;
    if (van._id === prev.current) return;
    prev.current = van._id;
    map.panTo([van.lat, van.lng], { animate: true });
  }, [van, map]);
  return null;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
function vanStatus(van: Van): "moving" | "idle" | "parked" | "offline" {
  if (!van.gpsTrackerId) return "offline";
  if (van.status === "inactive") return "offline";
  if (van.speed > 5) return "moving";
  if (van.speed > 0) return "idle";
  return "parked";
}
function statusMeta(s: ReturnType<typeof vanStatus>) {
  switch (s) {
    case "moving":  return { label: "Moving",  dot: "bg-blue-500",    text: "text-blue-600",    badge: "border-blue-400 text-blue-600" };
    case "idle":    return { label: "Idle",     dot: "bg-amber-400",   text: "text-amber-600",   badge: "border-amber-400 text-amber-600" };
    case "parked":  return { label: "Parked",   dot: "bg-emerald-500", text: "text-emerald-600", badge: "border-emerald-500 text-emerald-600" };
    case "offline": return { label: "No GPS",   dot: "bg-gray-400",    text: "text-gray-500",    badge: "border-gray-300 text-gray-500" };
  }
}
function fmtUpdate(ts: number | null | undefined) {
  if (!ts) return "—";
  const diff = Math.round((Date.now() - ts) / 1000);
  if (diff < 10) return "Just now";
  if (diff < 60) return `${diff}s ago`;
  return `${Math.round(diff / 60)}m ago`;
}

// ─── Shared dialog wrapper ────────────────────────────────────────────────────
function Dialog({ open, onClose, title, children }: {
  open: boolean; onClose: () => void; title: string; children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md mx-4 rounded-xl border border-border bg-card shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h2 className="font-semibold text-base text-foreground">{title}</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground rounded-md p-1 transition-colors">
            <X className="size-4" />
          </button>
        </div>
        <div className="px-5 py-4 space-y-4">{children}</div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium">{label}</Label>
      {children}
    </div>
  );
}

// ─── Add Van Dialog ───────────────────────────────────────────────────────────
function AddVanDialog({ open, onClose, createMut, orgId }: {
  open: boolean; onClose: () => void;
  createMut: (a: any) => Promise<any>;
  orgId?: Id<"organizations">;
}) {
  const blank = { name: "", licensePlate: "", make: "Ford", model: "Transit 250", year: "2023", color: "White", notes: "" };
  const [form, setForm] = useState(blank);
  const [saving, setSaving] = useState(false);

  async function submit() {
    if (!form.name || !form.licensePlate) return;
    setSaving(true);
    try {
      await createMut({ ...form, year: parseInt(form.year) || 2023, notes: form.notes || undefined, organizationId: orgId });
      setForm(blank);
      onClose();
    } finally { setSaving(false); }
  }

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setForm(f => ({ ...f, [k]: e.target.value }));

  return (
    <Dialog open={open} onClose={onClose} title="Add New Van">
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <Field label="Van Name / Label *"><Input value={form.name} onChange={set("name")} placeholder="e.g. Van 7 — Smith" className="h-9 text-sm" /></Field>
        </div>
        <Field label="License Plate *"><Input value={form.licensePlate} onChange={set("licensePlate")} placeholder="MD-XXXX-FC" className="h-9 text-sm" /></Field>
        <Field label="Year"><Input value={form.year} onChange={set("year")} type="number" min="2000" max="2030" className="h-9 text-sm" /></Field>
        <Field label="Make"><Input value={form.make} onChange={set("make")} placeholder="Ford" className="h-9 text-sm" /></Field>
        <Field label="Model"><Input value={form.model} onChange={set("model")} placeholder="Transit 250" className="h-9 text-sm" /></Field>
        <div className="col-span-2"><Field label="Color"><Input value={form.color} onChange={set("color")} placeholder="White" className="h-9 text-sm" /></Field></div>
        <div className="col-span-2"><Field label="Notes (optional)"><Input value={form.notes} onChange={set("notes")} placeholder="Any additional info…" className="h-9 text-sm" /></Field></div>
      </div>
      <div className="flex gap-2 pt-1">
        <Button variant="outline" className="flex-1 text-sm h-9" onClick={onClose}>Cancel</Button>
        <Button className="flex-1 text-sm h-9" onClick={submit} disabled={saving || !form.name || !form.licensePlate}>
          {saving ? "Adding…" : "Add Van"}
        </Button>
      </div>
    </Dialog>
  );
}

// ─── Edit Van Dialog ──────────────────────────────────────────────────────────
function EditVanDialog({ van, open, onClose, updateMut }: {
  van: Van | null; open: boolean; onClose: () => void;
  updateMut: (a: any) => Promise<any>;
}) {
  const [form, setForm] = useState({ name: "", licensePlate: "", make: "", model: "", year: "", color: "", status: "active", notes: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (van) setForm({ name: van.name, licensePlate: van.licensePlate, make: van.make, model: van.model, year: String(van.year), color: van.color, status: van.status, notes: van.notes ?? "" });
  }, [van]);

  async function submit() {
    if (!van) return;
    setSaving(true);
    try {
      await updateMut({ id: van._id as any, name: form.name, licensePlate: form.licensePlate, make: form.make, model: form.model, year: parseInt(form.year), color: form.color, status: form.status, notes: form.notes || undefined });
      onClose();
    } finally { setSaving(false); }
  }

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm(f => ({ ...f, [k]: e.target.value }));

  return (
    <Dialog open={open} onClose={onClose} title={`Edit — ${van?.name ?? ""}`}>
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2"><Field label="Van Name / Label"><Input value={form.name} onChange={set("name")} className="h-9 text-sm" /></Field></div>
        <Field label="License Plate"><Input value={form.licensePlate} onChange={set("licensePlate")} className="h-9 text-sm" /></Field>
        <Field label="Year"><Input value={form.year} onChange={set("year")} type="number" className="h-9 text-sm" /></Field>
        <Field label="Make"><Input value={form.make} onChange={set("make")} className="h-9 text-sm" /></Field>
        <Field label="Model"><Input value={form.model} onChange={set("model")} className="h-9 text-sm" /></Field>
        <Field label="Color"><Input value={form.color} onChange={set("color")} className="h-9 text-sm" /></Field>
        <Field label="Status">
          <select value={form.status} onChange={set("status")} className="w-full h-9 text-sm rounded-md border border-input bg-background px-3">
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="maintenance">Maintenance</option>
          </select>
        </Field>
        <div className="col-span-2"><Field label="Notes"><Input value={form.notes} onChange={set("notes")} className="h-9 text-sm" /></Field></div>
      </div>
      <div className="flex gap-2 pt-1">
        <Button variant="outline" className="flex-1 text-sm h-9" onClick={onClose}>Cancel</Button>
        <Button className="flex-1 text-sm h-9" onClick={submit} disabled={saving}>{saving ? "Saving…" : "Save Changes"}</Button>
      </div>
    </Dialog>
  );
}

// ─── Install Tracker Dialog ───────────────────────────────────────────────────
function InstallTrackerDialog({ van, open, onClose, installMut }: {
  van: Van | null; open: boolean; onClose: () => void;
  installMut: (a: any) => Promise<any>;
}) {
  const [serial, setSerial] = useState("");
  const [model, setModel] = useState("CalAmp LMU-4230");
  const [saving, setSaving] = useState(false);
  const autoSerial = `GPS-FC-${String(van?._id ?? "").slice(-3).toUpperCase()}-${Date.now().toString().slice(-4)}`;
  const MODELS = ["CalAmp LMU-4230", "Samsara VG34", "Verizon Connect Reveal", "Geotab GO9", "Spireon FleetLocate", "LynxFM Fleet Tracker"];

  async function submit() {
    if (!van) return;
    setSaving(true);
    try {
      await installMut({ id: van._id as any, gpsTrackerSerial: serial || autoSerial, gpsTrackerModel: model });
      onClose();
    } finally { setSaving(false); }
  }

  return (
    <Dialog open={open} onClose={onClose} title={`Install GPS Tracker — ${van?.name ?? ""}`}>
      <div className="rounded-lg border border-blue-200 bg-blue-50/60 dark:border-blue-800 dark:bg-blue-950/20 p-3 flex gap-2.5 items-start">
        <Cpu className="size-4 text-blue-500 mt-0.5 shrink-0" />
        <p className="text-xs text-blue-700 dark:text-blue-300">After physically mounting the tracker in the van, enter the serial number from the device label and select the model. The tracker will begin transmitting live location within 60 seconds.</p>
      </div>
      <Field label="Tracker Serial Number">
        <Input value={serial} onChange={e => setSerial(e.target.value)} placeholder={`Auto-assign: ${autoSerial}`} className="h-9 text-sm font-mono" />
        <p className="text-[10px] text-muted-foreground mt-1">Leave blank to auto-assign a serial number.</p>
      </Field>
      <Field label="Tracker Model">
        <select value={model} onChange={e => setModel(e.target.value)} className="w-full h-9 text-sm rounded-md border border-input bg-background px-3">
          {MODELS.map(m => <option key={m} value={m}>{m}</option>)}
        </select>
      </Field>
      <div className="rounded-lg bg-muted/50 p-3 space-y-1">
        <p className="text-xs font-semibold text-foreground">Installation checklist</p>
        {["Mount tracker in OBD-II port or hardwire under dashboard", "Verify solid LED indicator (green = connected)", "Enter serial number above and click Activate"].map(item => (
          <div key={item} className="flex items-start gap-1.5 text-xs text-muted-foreground">
            <Check className="size-3 text-emerald-500 mt-0.5 shrink-0" />{item}
          </div>
        ))}
      </div>
      <div className="flex gap-2 pt-1">
        <Button variant="outline" className="flex-1 text-sm h-9" onClick={onClose}>Cancel</Button>
        <Button className="flex-1 text-sm h-9 gap-1.5" onClick={submit} disabled={saving}>
          <Zap className="size-3.5" />{saving ? "Activating…" : "Activate Tracker"}
        </Button>
      </div>
    </Dialog>
  );
}

// ─── Confirm Dialog ───────────────────────────────────────────────────────────
function ConfirmDialog({ open, title, message, onConfirm, onClose, danger }: {
  open: boolean; title: string; message: string;
  onConfirm: () => void; onClose: () => void; danger?: boolean;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-sm mx-4 rounded-xl border border-border bg-card shadow-2xl">
        <div className="px-5 py-4 border-b border-border"><h2 className="font-semibold text-base">{title}</h2></div>
        <div className="px-5 py-4"><p className="text-sm text-muted-foreground">{message}</p></div>
        <div className="flex gap-2 px-5 pb-4">
          <Button variant="outline" className="flex-1 text-sm h-9" onClick={onClose}>Cancel</Button>
          <Button className={`flex-1 text-sm h-9 ${danger ? "bg-red-600 hover:bg-red-700 text-white" : ""}`} onClick={() => { onConfirm(); onClose(); }}>Confirm</Button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export function GPSTrackingPage() {
  const { user } = useAuth();
  const orgId = (user as any)?.organizationId as Id<"organizations"> | undefined;
  const isManager = user?.role === "manager";

  // Convex reactive data
  const rawVans = useQuery(api.vans.list, { organizationId: orgId });
  const vans: Van[] = (rawVans ?? []) as unknown as Van[];
  const isLoading = rawVans === undefined;

  // Convex mutations
  const locationsMut  = useMutation(api.vans.locations);
  const createMut     = useMutation(api.vans.create);
  const updateMut     = useMutation(api.vans.update);
  const removeMut     = useMutation(api.vans.remove);
  const installMut    = useMutation(api.vans.installTracker);
  const removeTrkMut  = useMutation(api.vans.removeTracker);

  // UI state
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = selectedId ? (vans.find(v => v._id === selectedId) ?? null) : null;
  const [lastPoll, setLastPoll] = useState<Date | null>(null);
  const [polling,  setPolling]  = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [showAdd,      setShowAdd]      = useState(false);
  const [editVan,      setEditVan]      = useState<Van | null>(null);
  const [installVan,   setInstallVan]   = useState<Van | null>(null);
  const [removeTrkVan, setRemoveTrkVan] = useState<Van | null>(null);
  const [deleteVan,    setDeleteVan]    = useState<Van | null>(null);

  const poll = useCallback(async () => {
    setPolling(true);
    try {
      await locationsMut({ organizationId: orgId });
      setLastPoll(new Date());
    } finally { setPolling(false); }
  }, [locationsMut, orgId]);

  useEffect(() => {
    const t = setTimeout(() => {
      poll();
      intervalRef.current = setInterval(poll, 5000);
    }, 1500);
    return () => {
      clearTimeout(t);
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [poll]);

  const tracked   = vans.filter(v => v.gpsTrackerId && v.lat && v.lng);
  const moving    = vans.filter(v => v.gpsTrackerId && (v.speed ?? 0) > 5);
  const noTracker = vans.filter(v => !v.gpsTrackerId);

  return (
    <div className="flex flex-col h-[calc(100vh-4.5rem)] -m-4 md:-m-6 overflow-hidden">

      {/* ── Header ── */}
      <div className="flex items-center justify-between px-4 md:px-6 py-3 border-b border-border bg-card/95 backdrop-blur shrink-0">
        <div className="flex items-center gap-3">
          <div className="size-9 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
            <Navigation className="size-5 text-blue-600" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-foreground">Fleet Live Tracking</h1>
            <p className="text-[11px] text-muted-foreground">
              {tracked.length} tracked · {moving.length} moving · {noTracker.length} without GPS
            </p>
          </div>
          <div className="flex items-center gap-1.5 ml-2">
            <span className={`size-2 rounded-full ${polling ? "bg-blue-500 animate-pulse" : "bg-emerald-500"}`} />
            <span className="text-[10px] text-muted-foreground">
              {polling ? "Updating…" : lastPoll ? `Updated ${fmtUpdate(lastPoll.getTime())}` : "Live"}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={poll}
            disabled={polling}
            className="flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs hover:bg-accent/50 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`size-3.5 text-muted-foreground ${polling ? "animate-spin" : ""}`} />
            Refresh
          </button>
          {isManager && (
            <Button size="sm" className="gap-1.5 text-xs h-8" onClick={() => setShowAdd(true)}>
              <Plus className="size-3.5" /> Add Van
            </Button>
          )}
        </div>
      </div>

      {/* ── Body ── */}
      <div className="flex flex-1 overflow-hidden">

        {/* ── Van List Sidebar ── */}
        <div className="w-64 shrink-0 border-r border-border bg-card/80 overflow-y-auto flex flex-col">
          {isLoading ? (
            <div className="p-4 space-y-3">
              {[...Array(5)].map((_, i) => <div key={i} className="h-16 rounded-lg bg-muted/40 animate-pulse" />)}
            </div>
          ) : (
            <div className="p-2 space-y-1">
              {vans.map(van => {
                const st   = vanStatus(van);
                const meta = statusMeta(st);
                const isSel = selectedId === van._id;
                return (
                  <button
                    key={van._id}
                    onClick={() => setSelectedId(isSel ? null : van._id)}
                    className={`w-full text-left rounded-lg p-2.5 transition-colors border ${isSel ? "border-primary/30 bg-primary/5" : "border-transparent hover:bg-muted/50"}`}
                  >
                    <div className="flex items-start gap-2">
                      <div className={`mt-0.5 size-2 rounded-full shrink-0 ${meta.dot}`} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-semibold text-foreground truncate">{van.name}</span>
                          {isSel && <ChevronRight className="size-3 text-primary shrink-0" />}
                        </div>
                        <div className="text-[10px] text-muted-foreground truncate">{van.licensePlate} · {van.year} {van.make}</div>
                        <div className="flex items-center gap-1 mt-0.5">
                          {van.gpsTrackerId ? (
                            <>
                              <Signal className="size-2.5 text-emerald-500" />
                              <span className={`text-[10px] font-medium ${meta.text}`}>{meta.label}</span>
                              {(van.speed ?? 0) > 0 && <span className="text-[10px] text-muted-foreground">{van.speed} mph</span>}
                            </>
                          ) : (
                            <>
                              <SignalZero className="size-2.5 text-muted-foreground" />
                              <span className="text-[10px] text-muted-foreground">No tracker</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
              {vans.length === 0 && !isLoading && (
                <div className="py-8 text-center text-xs text-muted-foreground">
                  No vans in fleet yet.{isManager && " Click \u201cAdd Van\u201d to get started."}
                </div>
              )}
            </div>
          )}

          {/* Summary footer */}
          <div className="mt-auto border-t border-border/50 p-3 space-y-1">
            {[
              { label: "Total vans", val: vans.length, cls: "text-foreground" },
              { label: "Moving",     val: moving.length, cls: "text-blue-600",    dot: "bg-blue-500" },
              { label: "Parked",     val: vans.filter(v => v.gpsTrackerId && (v.speed ?? 0) === 0 && v.lat).length, cls: "text-emerald-600", dot: "bg-emerald-500" },
              { label: "No GPS",     val: noTracker.length, cls: "text-foreground", dot: "bg-gray-400" },
            ].map(r => (
              <div key={r.label} className="flex items-center justify-between text-[10px] text-muted-foreground">
                <span className="flex items-center gap-1">
                  {r.dot && <span className={`size-1.5 rounded-full inline-block ${r.dot}`} />}
                  {r.label}
                </span>
                <span className={`font-semibold ${r.cls}`}>{r.val}</span>
              </div>
            ))}
          </div>
        </div>

        {/* ── Map + Detail ── */}
        <div className="flex flex-col flex-1 overflow-hidden">

          {/* ── Leaflet Map ── */}
          <div className="flex-1 overflow-hidden relative">
            <MapContainer center={[39.2037, -76.8610]} zoom={12} style={{ height: "100%", width: "100%" }} zoomControl>
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              />
              <MapPanner van={selected} />
              {vans.map(van => {
                if (!van.lat || !van.lng) return null;
                const meta = statusMeta(vanStatus(van));
                return (
                  <Marker
                    key={van._id}
                    position={[van.lat, van.lng]}
                    icon={vanDivIcon(van, selectedId === van._id)}
                    eventHandlers={{ click: () => setSelectedId(van._id) }}
                  >
                    <Popup>
                      <div className="min-w-36">
                        <div className="font-bold text-sm">{van.name}</div>
                        <div className="text-xs text-gray-500">{van.licensePlate} · {van.year} {van.make} {van.model}</div>
                        <div className={`text-xs font-semibold mt-1 ${meta.text}`}>{meta.label}{van.speed > 0 ? ` · ${van.speed} mph` : ""}</div>
                        {van.lastLocationUpdate && <div className="text-[10px] text-gray-400 mt-0.5">Updated {fmtUpdate(van.lastLocationUpdate)}</div>}
                      </div>
                    </Popup>
                  </Marker>
                );
              })}
            </MapContainer>

            {/* Legend */}
            <div className="absolute bottom-4 right-4 z-[1000] rounded-lg border border-border bg-card/95 backdrop-blur shadow-lg p-2.5 text-[10px] space-y-1">
              {[
                { dot: "bg-blue-500",    label: "Moving" },
                { dot: "bg-amber-400",   label: "Idle (<5 mph)" },
                { dot: "bg-emerald-500", label: "Parked" },
                { dot: "bg-gray-400",    label: "No GPS tracker" },
              ].map(item => (
                <div key={item.label} className="flex items-center gap-1.5 text-muted-foreground">
                  <span className={`size-2.5 rounded-full ${item.dot}`} />{item.label}
                </div>
              ))}
            </div>

            {/* No-GPS hint overlay */}
            {!isLoading && tracked.length === 0 && (
              <div className="absolute inset-0 z-[500] flex items-center justify-center pointer-events-none">
                <div className="bg-card/90 backdrop-blur border border-border rounded-xl p-5 text-center shadow-lg pointer-events-auto max-w-xs">
                  <MapPin className="size-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm font-medium text-foreground">No vans with GPS trackers yet</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {isManager
                      ? "Select a van from the list and install a GPS tracker to see it on the map."
                      : "GPS trackers have not been installed on any vans yet."}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* ── Van Detail Panel ── */}
          {selected && (
            <div className="shrink-0 border-t border-border bg-card/95 backdrop-blur overflow-x-auto">
              <div className="flex items-start gap-4 p-4 min-w-[600px]">
                <div className="size-12 rounded-xl bg-muted flex items-center justify-center shrink-0">
                  <Truck className="size-6 text-muted-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-bold text-foreground">{selected.name}</h3>
                    <Badge variant="outline" className={`text-[10px] ${statusMeta(vanStatus(selected)).badge}`}>
                      {statusMeta(vanStatus(selected)).label}
                    </Badge>
                    {selected.status === "inactive" && (
                      <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-400">Inactive</Badge>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-0.5 mt-1 text-xs text-muted-foreground">
                    <span>{selected.year} {selected.make} {selected.model} · {selected.color}</span>
                    <span>Plate: <span className="font-mono font-medium text-foreground">{selected.licensePlate}</span></span>
                    {selected.speed > 0 && <span>Speed: <span className="font-medium text-foreground">{selected.speed} mph</span></span>}
                    {selected.lat && selected.lng && (
                      <span>GPS: <span className="font-mono text-[10px] text-foreground">{selected.lat.toFixed(4)}°N, {Math.abs(selected.lng).toFixed(4)}°W</span></span>
                    )}
                    {selected.lastLocationUpdate && (
                      <span>Last update: <span className="text-foreground">{fmtUpdate(selected.lastLocationUpdate)}</span></span>
                    )}
                  </div>
                  {selected.gpsTrackerId ? (
                    <div className="flex items-center gap-1.5 mt-1.5 text-xs">
                      <Radio className="size-3 text-emerald-500" />
                      <span className="text-emerald-600 font-medium">Tracker active</span>
                      <span className="text-muted-foreground">·</span>
                      <span className="text-muted-foreground font-mono text-[10px]">{selected.gpsTrackerSerial}</span>
                      {selected.gpsTrackerModel && <span className="text-muted-foreground">· {selected.gpsTrackerModel}</span>}
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 mt-1.5 text-xs">
                      <AlertCircle className="size-3 text-amber-500" />
                      <span className="text-amber-600 font-medium">No GPS tracker installed</span>
                    </div>
                  )}
                  {selected.notes && <p className="text-xs text-muted-foreground mt-1">{selected.notes}</p>}
                </div>
                {isManager && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs" onClick={() => setEditVan(selected)}>
                      <Edit3 className="size-3.5" /> Edit
                    </Button>
                    {selected.gpsTrackerId ? (
                      <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs text-amber-600 border-amber-400 hover:bg-amber-50" onClick={() => setRemoveTrkVan(selected)}>
                        <SignalZero className="size-3.5" /> Remove Tracker
                      </Button>
                    ) : (
                      <Button size="sm" className="h-8 gap-1.5 text-xs bg-blue-600 hover:bg-blue-700 text-white" onClick={() => setInstallVan(selected)}>
                        <Cpu className="size-3.5" /> Install Tracker
                      </Button>
                    )}
                    <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs text-red-600 border-red-300 hover:bg-red-50" onClick={() => setDeleteVan(selected)}>
                      <Trash2 className="size-3.5" /> Remove Van
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Dialogs ── */}
      <AddVanDialog open={showAdd} onClose={() => setShowAdd(false)} createMut={createMut} orgId={orgId} />
      <EditVanDialog van={editVan} open={!!editVan} onClose={() => setEditVan(null)} updateMut={updateMut} />
      <InstallTrackerDialog van={installVan} open={!!installVan} onClose={() => setInstallVan(null)} installMut={installMut} />
      <ConfirmDialog
        open={!!removeTrkVan}
        title="Remove GPS Tracker"
        message={`This will deactivate the GPS tracker on ${removeTrkVan?.name ?? "this van"} and remove it from the live map. You can reinstall a tracker later.`}
        onConfirm={async () => { if (removeTrkVan) { await removeTrkMut({ id: removeTrkVan._id as any }); setRemoveTrkVan(null); } }}
        onClose={() => setRemoveTrkVan(null)}
        danger
      />
      <ConfirmDialog
        open={!!deleteVan}
        title="Remove Van from Fleet"
        message={`This will permanently remove ${deleteVan?.name ?? "this van"} and all its data from the fleet. This cannot be undone.`}
        onConfirm={async () => {
          if (!deleteVan) return;
          await removeMut({ id: deleteVan._id as any });
          if (selectedId === deleteVan._id) setSelectedId(null);
          setDeleteVan(null);
        }}
        onClose={() => setDeleteVan(null)}
        danger
      />
    </div>
  );
}
