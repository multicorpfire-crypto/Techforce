import { useParams, useNavigate, useLocation } from "react-router-dom";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useState, useEffect, useRef, Suspense, lazy } from "react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import {
  ArrowLeft, Navigation, Camera, MapPin, Info, FileText,
  ChevronRight, Upload, CheckCircle2, Clock, AlertCircle,
  RotateCcw, CalendarClock, RefreshCw, Save, X,
} from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import type { ConvexJob } from "@/lib/convex-types";

const STATUSES = [
  "pending",
  "in_progress",
  "completed",
  "return",
  "reschedule",
  "will_return",
];

const STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  in_progress: "In Progress",
  completed: "Completed",
  return: "Return Visit",
  reschedule: "Reschedule",
  will_return: "Will Return",
};

const STATUS_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  pending: Clock,
  in_progress: RefreshCw,
  completed: CheckCircle2,
  return: RotateCcw,
  reschedule: CalendarClock,
  will_return: RotateCcw,
};

const HERO_BG: Record<string, string> = {
  pending: "bg-amber-500",
  in_progress: "bg-blue-600",
  completed: "bg-green-700",
  return: "bg-red-600",
  reschedule: "bg-purple-600",
  will_return: "bg-orange-500",
};

const SERVICE_BADGE: Record<string, string> = {
  sprinkler_test: "bg-blue-100 text-blue-800",
  suppression: "bg-red-100 text-red-800",
  extinguisher: "bg-orange-100 text-orange-800",
  inspection: "bg-purple-100 text-purple-800",
  maintenance: "bg-gray-100 text-gray-700",
};

type Tab = "info" | "map" | "photo" | "notes";

// ── Circular status ring ──────────────────────────────────────────────────────
function StatusRing({
  status,
  onAdvance,
  canEdit,
}: {
  status: string;
  onAdvance: () => void;
  canEdit: boolean;
}) {
  const idx = STATUSES.indexOf(status);
  const total = STATUSES.length;
  const pct = (idx + 1) / total;
  const r = 44;
  const circ = 2 * Math.PI * r;
  const Icon = STATUS_ICONS[status] ?? Clock;

  return (
    <button
      onClick={canEdit ? onAdvance : undefined}
      aria-label="Change job status"
      className={`relative size-28 rounded-full flex items-center justify-center select-none
        ${canEdit ? "cursor-pointer active:scale-95" : "cursor-default"} transition-all`}
    >
      <svg className="absolute inset-0 -rotate-90" width="112" height="112">
        <circle
          cx="56" cy="56" r={r}
          fill="rgba(255,255,255,0.15)"
          stroke="rgba(255,255,255,0.2)"
          strokeWidth="5"
        />
        <circle
          cx="56" cy="56" r={r}
          fill="none"
          stroke="white"
          strokeWidth="5"
          strokeDasharray={`${pct * circ} ${circ}`}
          strokeLinecap="round"
        />
      </svg>
      <div className="text-center text-white z-10 px-2 pointer-events-none">
        <Icon className="size-5 mx-auto mb-1 opacity-90" />
        <div className="text-[11px] font-bold leading-tight">
          {STATUS_LABELS[status] ?? status}
        </div>
        {canEdit && (
          <div className="text-[9px] opacity-60 mt-0.5">Tap to change</div>
        )}
      </div>
    </button>
  );
}

// ── Initials avatar ───────────────────────────────────────────────────────────
function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" }) {
  const initials = name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const colors = [
    "bg-red-500", "bg-blue-500", "bg-green-600",
    "bg-purple-500", "bg-amber-500", "bg-pink-500",
  ];
  const color = colors[name.charCodeAt(0) % colors.length];
  const sz = size === "sm" ? "size-7 text-xs" : "size-9 text-sm";
  return (
    <div className={`${sz} ${color} rounded-full flex items-center justify-center text-white font-bold shrink-0`}>
      {initials}
    </div>
  );
}

// ── Map Tab ───────────────────────────────────────────────────────────────────
function MapTab({ address }: { address: string }) {
  const [coords, setCoords] = useState<[number, number] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!address) return;
    fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(address)}&format=json&limit=1`,
      { headers: { "Accept-Language": "en" } },
    )
      .then((r) => r.json())
      .then((data) => {
        if (data[0]) {
          setCoords([parseFloat(data[0].lat), parseFloat(data[0].lon)]);
        } else {
          setCoords([39.2037, -76.861]);
        }
      })
      .catch(() => {
        setError(true);
        setCoords([39.2037, -76.861]);
      });
  }, [address]);

  if (!coords) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-400 text-sm gap-2">
        <div className="animate-spin size-4 border-2 border-gray-300 border-t-gray-600 rounded-full" />
        Locating address…
      </div>
    );
  }

  return (
    <LeafletMap
      coords={coords}
      address={address}
      geocodeError={error}
    />
  );
}

function LeafletMap({
  coords,
  address,
  geocodeError,
}: {
  coords: [number, number];
  address: string;
  geocodeError: boolean;
}) {
  const { MapContainer, TileLayer, Marker, Popup } =
    require("react-leaflet") as typeof import("react-leaflet");
  const L = require("leaflet") as typeof import("leaflet");

  delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl;
  L.Icon.Default.mergeOptions({
    iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
    iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
    shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  });

  return (
    <div className="rounded-xl overflow-hidden border" style={{ height: 340 }}>
      <MapContainer
        center={coords}
        zoom={15}
        style={{ height: "100%", width: "100%" }}
        scrollWheelZoom={false}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Marker position={coords}>
          <Popup>
            <div className="text-xs">
              {geocodeError ? "Approximate location" : address}
            </div>
          </Popup>
        </Marker>
      </MapContainer>
    </div>
  );
}

// ── Photo Tab ─────────────────────────────────────────────────────────────────
function PhotoTab({ jobId }: { jobId: string }) {
  const key = `job_photos_${jobId}`;
  const [photos, setPhotos] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? "[]");
    } catch {
      return [];
    }
  });
  const fileRef = useRef<HTMLInputElement>(null);

  function handleFiles(files: FileList | null) {
    if (!files) return;
    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const url = e.target?.result as string;
        setPhotos((prev) => {
          const next = [...prev, url];
          localStorage.setItem(key, JSON.stringify(next));
          return next;
        });
      };
      reader.readAsDataURL(file);
    });
  }

  function removePhoto(idx: number) {
    setPhotos((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      localStorage.setItem(key, JSON.stringify(next));
      return next;
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">{photos.length} photo{photos.length !== 1 ? "s" : ""}</p>
        <button
          onClick={() => fileRef.current?.click()}
          className="flex items-center gap-1.5 text-sm bg-red-600 text-white px-3 py-1.5 rounded-lg hover:bg-red-700 font-medium"
        >
          <Upload className="size-3.5" /> Add Photo
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
      </div>

      {photos.length === 0 ? (
        <div
          onClick={() => fileRef.current?.click()}
          className="flex flex-col items-center justify-center gap-3 border-2 border-dashed border-gray-200 rounded-xl py-14 cursor-pointer hover:bg-gray-50 transition-colors"
        >
          <Camera className="size-10 text-gray-300" />
          <p className="text-sm text-gray-400">Tap to add photos</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {photos.map((src, i) => (
            <div key={i} className="relative group rounded-lg overflow-hidden aspect-square bg-gray-100">
              <img src={src} alt={`Photo ${i + 1}`} className="w-full h-full object-cover" />
              <button
                onClick={() => removePhoto(i)}
                className="absolute top-1 right-1 bg-black/50 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <X className="size-3" />
              </button>
            </div>
          ))}
          <div
            onClick={() => fileRef.current?.click()}
            className="flex flex-col items-center justify-center gap-1 border-2 border-dashed border-gray-200 rounded-lg aspect-square cursor-pointer hover:bg-gray-50 transition-colors"
          >
            <Upload className="size-5 text-gray-300" />
            <span className="text-xs text-gray-400">Add</span>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export function JobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const role = user?.role ?? "technician";
  const canEdit = role === "manager" || role === "supervisor";

  const job = useQuery(
    api.jobs.get,
    id ? { id: id as Id<"jobs"> } : "skip",
  ) as (ConvexJob & {
    certificationRequired?: string;
    locationName?: string;
    scheduledTime?: string;
    priority?: string;
    notes?: string;
  }) | null | undefined;

  const employees = (useQuery(api.employees.list) ?? []) as Array<{
    _id: string;
    name: string;
    isActive: boolean;
  }>;

  const customerJobs = useQuery(
    api.jobs.list,
    job?.customerId ? { } : "skip",
  ) as ConvexJob[] | undefined;

  const updateJob = useMutation(api.jobs.update);

  const [tab, setTab] = useState<Tab>("info");
  const [saving, setSaving] = useState(false);
  const [notesEdit, setNotesEdit] = useState("");
  const [editingNotes, setEditingNotes] = useState(false);

  const fromPath = (location.state as { from?: string } | null)?.from;

  useEffect(() => {
    if (job?.notes && !editingNotes) {
      setNotesEdit(job.notes);
    }
  }, [job?.notes]);

  if (job === undefined) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin size-8 border-4 border-red-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  if (job === null) {
    return (
      <div className="text-center py-20 text-gray-500">Job not found</div>
    );
  }

  const heroBg = HERO_BG[job.status] ?? "bg-gray-600";
  const badgeClass = SERVICE_BADGE[job.serviceType] ?? "bg-gray-100 text-gray-700";

  async function advanceStatus() {
    if (!canEdit) return;
    const idx = STATUSES.indexOf(job!.status);
    const next = STATUSES[(idx + 1) % STATUSES.length];
    setSaving(true);
    try {
      await updateJob({ id: id as Id<"jobs">, status: next });
      toast.success(`Status → ${STATUS_LABELS[next]}`);
    } catch (e) {
      toast.error(String(e));
    } finally {
      setSaving(false);
    }
  }

  async function saveNotes() {
    setSaving(true);
    try {
      await updateJob({ id: id as Id<"jobs">, notes: notesEdit });
      setEditingNotes(false);
      toast.success("Notes saved");
    } catch (e) {
      toast.error(String(e));
    } finally {
      setSaving(false);
    }
  }

  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    [job.locationName, job.customerAddress].filter(Boolean).join(", "),
  )}`;

  const sameCustomerJobs = customerJobs?.filter(
    (j) => j.customerId === job.customerId && j._id !== job._id,
  ) ?? [];

  const TABS: { id: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "info", label: "Info", icon: Info },
    { id: "map", label: "Map", icon: MapPin },
    { id: "photo", label: "Photo", icon: Camera },
    { id: "notes", label: "Notes", icon: FileText },
  ];

  return (
    <div className="max-w-2xl mx-auto space-y-0 pb-10">
      {/* Back nav */}
      <div className="flex items-center gap-2 pb-3">
        <button
          onClick={() => navigate(fromPath ?? "/jobs")}
          className="p-2 rounded-lg hover:bg-gray-100 transition-colors"
        >
          <ArrowLeft className="size-4" />
        </button>
        <h1 className="text-base font-bold truncate flex-1">{job.customerName}</h1>
      </div>

      {/* Hero banner */}
      <div className={`${heroBg} rounded-2xl px-5 pt-6 pb-5 flex flex-col items-center gap-3 transition-colors duration-500`}>
        <StatusRing status={job.status} onAdvance={advanceStatus} canEdit={canEdit} />

        <div className="flex items-center gap-4 text-white/90 text-sm">
          {job.scheduledDate && (
            <span className="flex items-center gap-1">
              <svg className="size-3.5" viewBox="0 0 16 16" fill="currentColor">
                <rect x="1" y="3" width="14" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="1.5"/>
                <path d="M5 1v4M11 1v4M1 7h14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
              {new Date(job.scheduledDate).toLocaleDateString("en-US", {
                weekday: "short", month: "short", day: "numeric",
              })}
            </span>
          )}
          {job.scheduledTime && (
            <span className="flex items-center gap-1">
              <svg className="size-3.5" viewBox="0 0 16 16" fill="none">
                <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.5"/>
                <path d="M8 5v3.5l2 2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
              {job.scheduledTime}
            </span>
          )}
          {job.employeeName && (
            <span className="flex items-center gap-1">
              <svg className="size-3.5" viewBox="0 0 16 16" fill="none">
                <circle cx="8" cy="5" r="3" stroke="currentColor" strokeWidth="1.5"/>
                <path d="M2 14c0-3.314 2.686-6 6-6s6 2.686 6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
              {job.employeeName}
            </span>
          )}
        </div>
      </div>

      {/* Tab bar */}
      <div className="flex border-b bg-white sticky top-0 z-10">
        {TABS.map(({ id: tabId, label, icon: Icon }) => (
          <button
            key={tabId}
            onClick={() => setTab(tabId)}
            className={`flex-1 flex flex-col items-center gap-1 py-3 text-xs font-medium transition-colors
              ${tab === tabId
                ? "text-white bg-red-600 border-b-2 border-red-600"
                : "text-gray-500 hover:text-gray-800 hover:bg-gray-50"
              }`}
          >
            <Icon className="size-4" />
            {label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="pt-4 space-y-4">

        {/* ── INFO TAB ── */}
        {tab === "info" && (
          <>
            {/* Location */}
            <div className="bg-white rounded-xl border p-4 space-y-1">
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Location</p>
              <div className="flex items-start justify-between gap-3 mt-1">
                <div>
                  <p className="font-medium text-sm">{job.customerAddress || "—"}</p>
                  {job.locationName && (
                    <p className="text-xs text-gray-500 mt-0.5">{job.locationName}</p>
                  )}
                </div>
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1.5 text-xs font-medium text-blue-600 border border-blue-200 bg-blue-50 px-3 py-1.5 rounded-lg hover:bg-blue-100 whitespace-nowrap shrink-0"
                >
                  <Navigation className="size-3.5" /> Directions
                </a>
              </div>
            </div>

            {/* Description */}
            <div className="bg-white rounded-xl border p-4 space-y-2">
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Description</p>
              <div className="flex items-center gap-2 flex-wrap mt-1">
                <span className={`text-xs px-2 py-0.5 rounded font-medium ${badgeClass}`}>
                  {job.serviceType.replace(/_/g, " ")}
                </span>
                {job.certificationRequired && job.certificationRequired !== "none" && (
                  <span className="text-xs px-2 py-0.5 rounded font-medium bg-purple-100 text-purple-700">
                    {job.certificationRequired} required
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500 mt-1">
                {job.scheduledDate && (
                  <span>Due: {job.scheduledDate}</span>
                )}
                {job.priority && (
                  <span className={`font-medium ${
                    job.priority === "high" ? "text-red-600" :
                    job.priority === "medium" ? "text-amber-600" : "text-gray-600"
                  }`}>
                    Priority: {job.priority}
                  </span>
                )}
                {canEdit && (
                  <span>Revenue: {formatCurrency(job.revenue ?? 0)}</span>
                )}
              </div>
            </div>

            {/* Assigned To */}
            <div className="bg-white rounded-xl border p-4">
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-2">Assigned To</p>
              {job.employeeName ? (
                <div className="flex items-center gap-3">
                  <Avatar name={job.employeeName} />
                  <span className="font-medium text-sm">{job.employeeName}</span>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-gray-400 text-sm">
                  <div className="size-9 rounded-full border-2 border-dashed border-gray-200 flex items-center justify-center">
                    <svg className="size-4 text-gray-300" viewBox="0 0 16 16" fill="none">
                      <circle cx="8" cy="5" r="3" stroke="currentColor" strokeWidth="1.5"/>
                      <path d="M2 14c0-3.314 2.686-6 6-6s6 2.686 6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                    </svg>
                  </div>
                  Unassigned
                </div>
              )}
              {canEdit && (
                <div className="mt-3">
                  <select
                    defaultValue={job.employeeId ?? ""}
                    onChange={async (e) => {
                      setSaving(true);
                      try {
                        await updateJob({
                          id: id as Id<"jobs">,
                          employeeId: (e.target.value || undefined) as Id<"employees"> | undefined,
                        });
                        toast.success("Technician updated");
                      } catch (err) {
                        toast.error(String(err));
                      } finally {
                        setSaving(false);
                      }
                    }}
                    className="w-full text-sm border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-red-500 bg-gray-50"
                  >
                    <option value="">Unassigned</option>
                    {employees.filter((e) => e.isActive).map((e) => (
                      <option key={e._id} value={e._id}>{e.name}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Customer */}
            <div className="bg-white rounded-xl border p-4 space-y-1">
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Customer</p>
              <p className="font-semibold text-sm mt-1">{job.customerName}</p>
              <button
                onClick={() => navigate("/jobs", { state: { filterCustomer: job.customerId } })}
                className="text-xs text-red-600 hover:underline flex items-center gap-1 mt-0.5"
              >
                View all {job.customerName} jobs
                <ChevronRight className="size-3" />
              </button>
            </div>

            {/* Notes for Techs */}
            {tab === "info" && job.notes && (
              <div className="bg-yellow-50 rounded-xl border border-yellow-200 p-4">
                <p className="text-[10px] font-semibold text-amber-600 uppercase tracking-wide flex items-center gap-1 mb-1">
                  <span className="size-2 rounded-full bg-amber-400 inline-block" />
                  Notes for Techs
                </p>
                <p className="text-sm text-gray-700">{job.notes}</p>
              </div>
            )}
          </>
        )}

        {/* ── MAP TAB ── */}
        {tab === "map" && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <MapPin className="size-4 text-gray-400" />
              <p className="text-sm text-gray-600 flex-1">{job.customerAddress}</p>
              <a
                href={mapsUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1 text-xs text-blue-600 font-medium border border-blue-200 bg-blue-50 px-2.5 py-1.5 rounded-lg hover:bg-blue-100"
              >
                <Navigation className="size-3" /> Open Maps
              </a>
            </div>
            {job.customerAddress ? (
              <MapTab address={job.customerAddress} />
            ) : (
              <div className="flex flex-col items-center justify-center gap-2 py-16 text-gray-400 text-sm">
                <MapPin className="size-8 text-gray-300" />
                No address on record
              </div>
            )}
          </div>
        )}

        {/* ── PHOTO TAB ── */}
        {tab === "photo" && <PhotoTab jobId={id ?? "unknown"} />}

        {/* ── NOTES TAB ── */}
        {tab === "notes" && (
          <div className="bg-white rounded-xl border p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-gray-700">Job Notes</p>
              {!editingNotes && canEdit && (
                <button
                  onClick={() => { setNotesEdit(job.notes ?? ""); setEditingNotes(true); }}
                  className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800"
                >
                  <Pencil className="size-3.5" /> Edit
                </button>
              )}
            </div>
            {editingNotes ? (
              <div className="space-y-2">
                <textarea
                  value={notesEdit}
                  onChange={(e) => setNotesEdit(e.target.value)}
                  rows={6}
                  placeholder="Enter notes for this job…"
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 resize-none"
                />
                <div className="flex gap-2">
                  <button
                    onClick={saveNotes}
                    disabled={saving}
                    className="flex items-center gap-1.5 bg-red-600 text-white px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-red-700 disabled:opacity-50"
                  >
                    <Save className="size-3.5" /> {saving ? "Saving…" : "Save"}
                  </button>
                  <button
                    onClick={() => setEditingNotes(false)}
                    className="px-3 py-1.5 rounded-lg text-sm border hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-gray-600 whitespace-pre-wrap">
                {job.notes || <span className="text-gray-400 italic">No notes yet{canEdit ? " — tap Edit to add" : ""}.</span>}
              </p>
            )}

            {/* Job history strip */}
            <div className="pt-3 border-t space-y-1">
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Job History</p>
              <div className="flex flex-col gap-2 mt-1">
                <HistoryEntry
                  icon={<div className={`size-2 rounded-full ${HERO_BG[job.status] ?? "bg-gray-400"}`} />}
                  label={`Status: ${STATUS_LABELS[job.status] ?? job.status}`}
                  date={job.scheduledDate}
                />
                {job.requiresFollowUp && (
                  <HistoryEntry
                    icon={<div className="size-2 rounded-full bg-amber-400" />}
                    label="Follow-up required"
                    date={undefined}
                  />
                )}
                <HistoryEntry
                  icon={<div className="size-2 rounded-full bg-blue-400" />}
                  label={`Service: ${job.serviceType.replace(/_/g, " ")}`}
                  date={undefined}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function HistoryEntry({
  icon,
  label,
  date,
}: {
  icon: React.ReactNode;
  label: string;
  date?: string;
}) {
  return (
    <div className="flex items-center gap-2 text-xs text-gray-600">
      <div className="shrink-0 flex items-center justify-center size-5">{icon}</div>
      <span className="flex-1">{label}</span>
      {date && <span className="text-gray-400">{date}</span>}
    </div>
  );
}

function Pencil({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11.5 2.5l2 2-8 8H3.5v-2l8-8z" />
    </svg>
  );
}
