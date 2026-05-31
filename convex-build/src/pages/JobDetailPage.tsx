import "leaflet/dist/leaflet.css";
import L from "leaflet";
// Fix Leaflet default marker icons (webpack/vite asset path issue)
delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "/leaflet/marker-icon-2x.png",
  iconUrl:       "/leaflet/marker-icon.png",
  shadowUrl:     "/leaflet/marker-shadow.png",
});
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import {
  ArrowLeft, Navigation, Camera, MapPin, Info, FileText,
  Upload, CheckCircle2, Clock, AlertCircle,
  RotateCcw, CalendarClock, RefreshCw, Save, X,
  Edit2, User, DollarSign, Calendar, ChevronRight, ChevronLeft,
  Phone, Mail, UserPlus, Users, Trash2, Receipt, Paperclip, Download, Eye, History,
} from "lucide-react";
import { downloadInvoicePdf } from "@/lib/docDownload";
import { formatCurrency, statusColor } from "@/lib/utils";
import type { ConvexJob } from "@/lib/convex-types";

const STATUSES = [
  "pending","in_progress","completed","return","reschedule","will_return",
  "emergency","drop_off","private_job",
];
const STATUS_LABELS: Record<string, string> = {
  pending: "Pending", in_progress: "In Progress", completed: "Completed",
  return: "Return Visit", reschedule: "Reschedule", will_return: "Will Return",
  emergency: "Emergency", drop_off: "Drop Off", private_job: "Private Job",
};
const STATUS_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  pending: Clock, in_progress: RefreshCw, completed: CheckCircle2,
  return: RotateCcw, reschedule: CalendarClock, will_return: RotateCcw,
  emergency: AlertCircle, drop_off: DollarSign, private_job: User,
};
const STATUS_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  pending:     { bg: "bg-amber-50",   text: "text-amber-700",  border: "border-amber-200" },
  in_progress: { bg: "bg-blue-50",    text: "text-blue-700",   border: "border-blue-200" },
  completed:   { bg: "bg-green-50",   text: "text-green-700",  border: "border-green-200" },
  return:      { bg: "bg-red-50",     text: "text-red-700",    border: "border-red-200" },
  reschedule:  { bg: "bg-purple-50",  text: "text-purple-700", border: "border-purple-200" },
  will_return: { bg: "bg-orange-50",  text: "text-orange-700", border: "border-orange-200" },
  emergency:   { bg: "bg-red-100",    text: "text-red-800",    border: "border-red-400" },
  drop_off:    { bg: "bg-teal-50",    text: "text-teal-700",   border: "border-teal-200" },
  private_job: { bg: "bg-indigo-50",  text: "text-indigo-700", border: "border-indigo-200" },
};
const HERO_BG: Record<string, string> = {
  pending: "bg-amber-500", in_progress: "bg-blue-600", completed: "bg-green-700",
  return: "bg-red-600", reschedule: "bg-purple-600", will_return: "bg-orange-500",
  emergency: "bg-red-800", drop_off: "bg-teal-600", private_job: "bg-indigo-600",
};
const SERVICE_TYPES = [
  "extinguisher_inspection","sprinkler_test","hood_suppression","exit_light_check",
  "fire_alarm_test","standpipe_test","kitchen_suppression","other",
];

type Tab = "info" | "map" | "photo" | "docs" | "notes" | "history";

// ── Imperative Leaflet map — avoids "Map container already initialized" on remount ──
function LeafletMap({ coords, address, geocodeError }: { coords: [number,number]; address: string; geocodeError: boolean }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef       = useRef<L.Map | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    // Destroy any leftover Leaflet instance on this element before creating a new one
    if ((el as any)._leaflet_id) {
      try { mapRef.current?.remove(); } catch { /* ignore */ }
      delete (el as any)._leaflet_id;
    }

    const map = L.map(el, { scrollWheelZoom: false, zoomControl: true });
    mapRef.current = map;

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);

    const marker = L.marker(coords).addTo(map);
    marker.bindPopup(`<div style="font-size:11px">${geocodeError ? "Approximate location" : address}</div>`).openPopup();
    map.setView(coords, 15);

    return () => {
      try { map.remove(); } catch { /* ignore */ }
      mapRef.current = null;
    };
  }, [coords, address, geocodeError]);

  return (
    <div style={{ position: "relative", isolation: "isolate", zIndex: 0 }}>
      <div ref={containerRef} className="rounded-xl overflow-hidden border" style={{ height: 320, width: "100%", position: "relative" }} />
    </div>
  );
}

function MapTab({ address }: { address: string }) {
  const [coords, setCoords] = useState<[number,number] | null>(null);
  const [error,  setError]  = useState(false);
  useEffect(() => {
    if (!address) return;
    fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(address)}&format=json&limit=1`, { headers: { "Accept-Language": "en" } })
      .then(r => r.json())
      .then(data => { if (data[0]) setCoords([parseFloat(data[0].lat), parseFloat(data[0].lon)]); else setCoords([39.2037,-76.861]); })
      .catch(() => { setError(true); setCoords([39.2037,-76.861]); });
  }, [address]);
  if (!coords) return <div className="flex items-center justify-center h-64 text-gray-400 text-sm gap-2"><div className="animate-spin size-4 border-2 border-gray-300 border-t-gray-600 rounded-full" />Locating…</div>;
  return <LeafletMap coords={coords} address={address} geocodeError={error} />;
}

// ── Image compression helper ──────────────────────────────────────────────────
async function compressImage(
  file: File,
  maxPx = 1280,
  quality = 0.75,
): Promise<{ dataUrl: string; size: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const scale = Math.min(1, maxPx / Math.max(img.width, img.height));
      const w = Math.round(img.width * scale);
      const h = Math.round(img.height * scale);
      const canvas = document.createElement("canvas");
      canvas.width = w; canvas.height = h;
      const ctx2d = canvas.getContext("2d")!;
      ctx2d.drawImage(img, 0, 0, w, h);
      const dataUrl = canvas.toDataURL("image/jpeg", quality);
      const size = Math.round(dataUrl.length * 0.75);
      resolve({ dataUrl, size });
    };
    img.onerror = () => { URL.revokeObjectURL(objectUrl); reject(new Error("Failed to load image")); };
    img.src = objectUrl;
  });
}

// ── Photo Tab ─────────────────────────────────────────────────────────────────
function PhotoTab({ jobId, userRole }: { jobId: string; userRole: string }) {
  const photos    = (useQuery(api.jobDocuments.listPhotos, jobId ? { jobId: jobId as Id<"jobs"> } : "skip") ?? []) as any[];
  const addDoc    = useMutation(api.jobDocuments.add);
  const removeDoc = useMutation(api.jobDocuments.remove);
  const [uploading,   setUploading]   = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const canAddPhotos = !["customer"].includes(userRole);

  async function handleFiles(files: FileList | null) {
    if (!files || !canAddPhotos) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        if (!file.type.startsWith("image/")) { toast.error(`${file.name} is not an image.`); continue; }
        const { dataUrl, size } = await compressImage(file);
        if (size > 900_000) { toast.error(`${file.name} is too large even after compression. Try a smaller image.`); continue; }
        await addDoc({
          jobId:      jobId as Id<"jobs">,
          name:       file.name.replace(/\.[^.]+$/, ".jpg"),
          fileType:   "image/jpeg",
          dataUrl,
          fileSize:   size,
          uploadedBy: userRole,
          docType:    "photo",
        });
      }
      toast.success("Photo(s) uploaded");
    } catch (e) { toast.error(String(e)); }
    finally { setUploading(false); }
  }

  useEffect(() => {
    if (lightboxIdx === null) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setLightboxIdx(null);
      if (e.key === "ArrowRight") setLightboxIdx(i => i !== null ? Math.min(i + 1, photos.length - 1) : null);
      if (e.key === "ArrowLeft")  setLightboxIdx(i => i !== null ? Math.max(i - 1, 0) : null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxIdx, photos.length]);

  return (
    <>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500">{photos.length} photo{photos.length !== 1 ? "s" : ""} · click any to expand</p>
          {canAddPhotos && (
            <button onClick={() => fileRef.current?.click()} disabled={uploading}
              className="flex items-center gap-1.5 text-sm bg-red-600 text-white px-3 py-1.5 rounded-lg hover:bg-red-700 font-medium disabled:opacity-50">
              <Upload className="size-3.5" /> {uploading ? "Uploading…" : "Add Photo"}
            </button>
          )}
          <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={e => handleFiles(e.target.files)} />
        </div>
        {!canAddPhotos && (
          <div className="text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2 border border-amber-200">
            View only — customers cannot upload photos to jobs.
          </div>
        )}
        {photos.length === 0 ? (
          canAddPhotos ? (
            <div onClick={() => !uploading && fileRef.current?.click()}
              className="flex flex-col items-center justify-center gap-3 border-2 border-dashed border-gray-200 rounded-xl py-14 cursor-pointer hover:bg-gray-50">
              <Camera className="size-10 text-gray-300" />
              <p className="text-sm text-gray-400">Click to add photos — images are auto-compressed</p>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-3 border-2 border-dashed border-gray-200 rounded-xl py-14">
              <Camera className="size-10 text-gray-300" />
              <p className="text-sm text-gray-400">No photos on this job yet</p>
            </div>
          )
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {photos.map((doc: any, i: number) => (
              <div key={doc._id} className="relative group rounded-lg overflow-hidden aspect-square bg-gray-100 cursor-pointer"
                   onClick={() => setLightboxIdx(i)}>
                <img src={doc.dataUrl} alt={doc.name} className="w-full h-full object-cover transition-transform group-hover:scale-105" />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
                  <Eye className="size-6 text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow" />
                </div>
                {canAddPhotos && (
                  <button
                    onClick={e => { e.stopPropagation(); removeDoc({ id: doc._id as Id<"jobDocuments"> }).then(() => toast.success("Photo removed")); }}
                    className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                    <X className="size-3" />
                  </button>
                )}
              </div>
            ))}
            {canAddPhotos && (
              <div onClick={() => !uploading && fileRef.current?.click()}
                className="flex flex-col items-center justify-center gap-1 border-2 border-dashed border-gray-200 rounded-lg aspect-square cursor-pointer hover:bg-gray-50">
                {uploading ? <div className="size-5 border-2 border-gray-300 border-t-red-600 rounded-full animate-spin" /> : <Upload className="size-5 text-gray-300" />}
                <span className="text-xs text-gray-400">{uploading ? "…" : "Add"}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Photo Lightbox ── */}
      {lightboxIdx !== null && (
        <div className="fixed inset-0 bg-black/90 z-50 flex flex-col" onClick={() => setLightboxIdx(null)}>
          <div className="flex items-center justify-between px-4 py-3 shrink-0" onClick={e => e.stopPropagation()}>
            <span className="text-white/70 text-sm">Photo {lightboxIdx + 1} of {photos.length}</span>
            <div className="flex items-center gap-2">
              <a href={photos[lightboxIdx]?.dataUrl} download={photos[lightboxIdx]?.name ?? `photo-${lightboxIdx + 1}.jpg`}
                 className="flex items-center gap-1.5 text-white/70 hover:text-white text-xs border border-white/20 px-2.5 py-1 rounded-lg"
                 onClick={e => e.stopPropagation()}>
                <Download className="size-3.5" /> Save
              </a>
              <button onClick={() => setLightboxIdx(null)} className="text-white/70 hover:text-white p-1 rounded-lg hover:bg-white/10">
                <X className="size-5" />
              </button>
            </div>
          </div>
          <div className="flex-1 flex items-center justify-center px-4 pb-4 min-h-0 relative" onClick={e => e.stopPropagation()}>
            {lightboxIdx > 0 && (
              <button onClick={() => setLightboxIdx(i => Math.max((i ?? 1) - 1, 0))}
                className="absolute left-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/40 hover:bg-black/60 text-white z-10">
                <ChevronLeft className="size-6" />
              </button>
            )}
            <img
              src={photos[lightboxIdx]?.dataUrl}
              alt={photos[lightboxIdx]?.name ?? "Photo"}
              className="max-w-full max-h-full object-contain rounded-lg shadow-2xl"
            />
            {lightboxIdx < photos.length - 1 && (
              <button onClick={() => setLightboxIdx(i => Math.min((i ?? 0) + 1, photos.length - 1))}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/40 hover:bg-black/60 text-white z-10">
                <ChevronRight className="size-6" />
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}

// ── History Job Card (defined outside HistoryTab to avoid remount-on-rerender) ─
const HISTORY_STATUS_DOT: Record<string, string> = {
  completed:   "bg-green-500",
  in_progress: "bg-blue-500",
  pending:     "bg-amber-400",
  return:      "bg-red-500",
  reschedule:  "bg-purple-500",
  cancelled:   "bg-gray-400",
};
function HistoryJobCard({ j }: { j: any }) {
  const navigate = useNavigate();
  const [showFiles, setShowFiles] = useState(false);
  const photos = (useQuery(api.jobDocuments.listPhotos,    showFiles ? { jobId: j._id as any } : "skip") ?? []) as any[];
  const docs   = (useQuery(api.jobDocuments.listDocuments, showFiles ? { jobId: j._id as any } : "skip") ?? []) as any[];
  return (
    <div className="rounded-xl border bg-white dark:bg-gray-900 dark:border-gray-700 overflow-hidden">
      <div
        className="flex items-start gap-3 px-4 py-3 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
        onClick={() => navigate(`/jobs/${j._id}`)}
      >
        <div className={`mt-1.5 size-2.5 rounded-full shrink-0 ${HISTORY_STATUS_DOT[j.status] ?? "bg-gray-300"}`} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-medium text-sm capitalize">{(j.serviceType ?? "").replace(/_/g, " ")}</span>
            {j.locationName && (
              <span className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-0.5">
                <MapPin className="size-3" />{j.locationName}
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 mt-0.5 text-xs text-gray-500 dark:text-gray-400 flex-wrap">
            {j.scheduledDate && <span className="flex items-center gap-0.5"><Calendar className="size-3" />{j.scheduledDate}</span>}
            {j.employeeName  && <span className="flex items-center gap-0.5"><User className="size-3" />{j.employeeName}</span>}
            {j.revenue > 0   && <span className="flex items-center gap-0.5"><DollarSign className="size-3" />{j.revenue.toLocaleString()}</span>}
            <span className="px-1.5 py-0.5 rounded-full capitalize bg-gray-100 dark:bg-gray-700 text-[10px] font-medium">{j.status?.replace(/_/g, " ")}</span>
          </div>
          {j.notes && <p className="text-xs text-gray-400 dark:text-gray-500 mt-1 line-clamp-2">{j.notes}</p>}
        </div>
        <button
          onClick={e => { e.stopPropagation(); setShowFiles(p => !p); }}
          className={`shrink-0 text-xs px-2 py-1 rounded-lg border transition-colors flex items-center gap-1 ${showFiles ? "bg-red-50 border-red-200 text-red-600 dark:bg-red-950 dark:border-red-800" : "hover:bg-gray-100 text-gray-500 border-gray-200 dark:border-gray-600 dark:hover:bg-gray-700"}`}
        >
          <Camera className="size-3" /> Files
        </button>
      </div>
      {showFiles && (
        <div className="border-t bg-gray-50 dark:bg-gray-800/60 px-4 py-3 space-y-3">
          {photos.length > 0 && (
            <div>
              <p className="text-xs font-medium text-gray-500 mb-2">{photos.length} Photo{photos.length !== 1 ? "s" : ""}</p>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                {photos.map((p: any, i: number) => (
                  <a key={i} href={p.dataUrl} target="_blank" rel="noreferrer" className="block">
                    <img src={p.dataUrl} alt={p.name ?? "photo"} className="w-full h-16 object-cover rounded-lg border hover:opacity-90 transition-opacity" />
                  </a>
                ))}
              </div>
            </div>
          )}
          {docs.length > 0 && (
            <div>
              <p className="text-xs font-medium text-gray-500 mb-2">{docs.length} Document{docs.length !== 1 ? "s" : ""}</p>
              <div className="space-y-1">
                {docs.map((d: any) => (
                  <a key={d._id} href={d.dataUrl} target="_blank" rel="noreferrer" download={d.name}
                    className="flex items-center gap-2 text-xs text-blue-600 hover:text-blue-800 hover:underline">
                    <Paperclip className="size-3 shrink-0" />{d.name}
                  </a>
                ))}
              </div>
            </div>
          )}
          {photos.length === 0 && docs.length === 0 && (
            <p className="text-xs text-gray-400 text-center py-2">No files attached to this job</p>
          )}
        </div>
      )}
    </div>
  );
}

// ── History Tab ───────────────────────────────────────────────────────────────
function HistoryTab({ currentJobId, customerId, customerName, jobName, serviceType }: {
  currentJobId: string;
  customerId: string;
  customerName: string;
  jobName?: string;
  serviceType?: string;
}) {
  const { user } = useAuth();
  const orgId = (user as any)?.organizationId;
  const historyJobs = (useQuery(
    api.jobs.listByCustomer,
    customerId ? { customerId: customerId as any, ...(orgId ? { organizationId: orgId } : {}) } : "skip",
  ) ?? []) as any[];

  // Always filter to same job (by name when present, by service type as proxy otherwise).
  // Never fall back to showing all customer jobs — history is job-specific, not customer-wide.
  const pastJobs = historyJobs
    .filter(j => j._id !== currentJobId)
    .filter(j => {
      if (jobName) return j.jobName === jobName;
      // No job name set: use service type as a proxy for "same recurring job"
      return serviceType ? j.serviceType === serviceType : false;
    })
    .sort((a: any, b: any) => {
      const da = a.scheduledDate ?? ""; const db2 = b.scheduledDate ?? "";
      return da < db2 ? 1 : da > db2 ? -1 : 0;
    });

  if (historyJobs === undefined) {
    return <div className="flex items-center justify-center py-16"><div className="animate-spin size-6 border-2 border-red-600 border-t-transparent rounded-full" /></div>;
  }

  const filterLabel = jobName
    ? `"${jobName}"`
    : serviceType
      ? serviceType.replace(/_/g, " ")
      : null;

  if (pastJobs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-3 text-gray-400">
        <History className="size-10 text-gray-200" />
        <p className="text-sm text-center">
          {filterLabel
            ? <>No previous visits found for <span className="font-semibold text-gray-600 dark:text-gray-300">{filterLabel}</span></>
            : <>No job name set — history requires a job name to track visits</>}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
        <History className="size-4" />
        <span>
          {pastJobs.length} previous visit{pastJobs.length !== 1 ? "s" : ""}{" "}
          {filterLabel && <>for <strong className="text-gray-700 dark:text-gray-300">{filterLabel}</strong></>}
        </span>
      </div>
      <div className="space-y-2">
        {pastJobs.map(j => <HistoryJobCard key={j._id} j={j} />)}
      </div>
    </div>
  );
}

// ── Docs Tab ──────────────────────────────────────────────────────────────────
function DocsTab({ jobId, jobInvoice, job, userRole }: { jobId: string; jobInvoice: any; job: any; userRole: string }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const docs      = (useQuery(api.jobDocuments.listDocuments, jobId ? { jobId: jobId as Id<"jobs"> } : "skip") ?? []) as any[];
  const addDoc    = useMutation(api.jobDocuments.add);
  const removeDoc = useMutation(api.jobDocuments.remove);
  const canUpload = ["manager", "admin", "superadmin", "supervisor"].includes(userRole);
  const [uploading,  setUploading]  = useState(false);
  const [viewingDoc, setViewingDoc] = useState<any>(null);

  async function handleFiles(files: FileList | null) {
    if (!files) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const reader = new FileReader();
        await new Promise<void>(resolve => {
          reader.onload = async e => {
            const dataUrl = e.target?.result as string;
            await addDoc({
              jobId: jobId as Id<"jobs">,
              name: file.name,
              fileType: file.type || "application/octet-stream",
              dataUrl,
              fileSize: file.size,
              uploadedBy: "Manager",
            });
            resolve();
          };
          reader.readAsDataURL(file);
        });
      }
      toast.success("Document(s) uploaded");
    } catch (e) { toast.error(String(e)); }
    finally { setUploading(false); }
  }

  function forceDownload(doc: any) {
    const a = document.createElement("a");
    a.href = doc.dataUrl;
    a.download = doc.name;
    a.click();
  }

  useEffect(() => {
    if (!viewingDoc) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setViewingDoc(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [viewingDoc]);

  const isImage  = (type: string) => type.startsWith("image/");
  const isPdf    = (type: string) => type === "application/pdf";
  const canPreview = (type: string) => isImage(type) || isPdf(type);
  const fileIcon = (type: string) => {
    if (isImage(type)) return "🖼️";
    if (isPdf(type))   return "📄";
    if (type.includes("word")) return "📝";
    return "📎";
  };

  return (
    <>
      <div className="space-y-5">
        {/* Invoice section */}
        {jobInvoice && (
          <div className="bg-white dark:bg-gray-900 rounded-xl border dark:border-gray-700 p-4 space-y-3">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide flex items-center gap-1">
              <Receipt className="size-3" /> Linked Invoice
            </p>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="space-y-0.5">
                <p className="font-mono font-semibold text-sm text-red-700">{jobInvoice.invoiceNumber}</p>
                <p className="text-xs text-gray-500">{jobInvoice.customerName} · {formatCurrency(jobInvoice.totalAmount)}</p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => downloadInvoicePdf({
                    invoiceNumber: jobInvoice.invoiceNumber,
                    customerName: jobInvoice.customerName,
                    customerAddress: jobInvoice.customerAddress,
                    techName: jobInvoice.techName,
                    status: jobInvoice.status,
                    totalAmount: jobInvoice.totalAmount,
                    lineItems: jobInvoice.lineItems,
                    notes: jobInvoice.notes,
                    scheduledDate: job?.scheduledDate,
                    jobNumber: jobId?.slice(-8).toUpperCase(),
                  })}
                  className="flex items-center gap-1.5 text-xs bg-red-600 text-white px-3 py-1.5 rounded-lg hover:bg-red-700 font-medium"
                >
                  <Download className="size-3.5" /> Download Invoice
                </button>
              </div>
            </div>
            <div className="space-y-1">
              {(jobInvoice.lineItems ?? []).map((li: any, i: number) => (
                <div key={i} className="flex justify-between text-xs text-gray-600">
                  <span className="flex-1">{li.service}</span>
                  <span>{li.quantity} × {formatCurrency(li.rate)}</span>
                  <span className="font-semibold ml-3">{formatCurrency(li.total)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Uploaded documents */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border dark:border-gray-700 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide flex items-center gap-1">
              <Paperclip className="size-3" /> Job Documents ({docs.length})
            </p>
            {canUpload ? (
              <>
                <button
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading}
                  className="flex items-center gap-1.5 text-xs bg-red-600 text-white px-3 py-1.5 rounded-lg hover:bg-red-700 font-medium disabled:opacity-50"
                >
                  <Upload className="size-3.5" /> {uploading ? "Uploading…" : "Add File"}
                </button>
                <input ref={fileRef} type="file" multiple accept="image/*,.pdf,.doc,.docx,.txt" className="hidden"
                  onChange={e => handleFiles(e.target.files)} />
              </>
            ) : (
              <span className="text-[10px] text-gray-400 italic">Managers &amp; supervisors only</span>
            )}
          </div>

          {docs.length === 0 ? (
            <div onClick={() => fileRef.current?.click()}
              className="flex flex-col items-center justify-center gap-3 border-2 border-dashed border-gray-200 rounded-xl py-10 cursor-pointer hover:bg-gray-50">
              <Paperclip className="size-8 text-gray-300" />
              <p className="text-sm text-gray-400">Click to attach files (PDF, images, docs)</p>
            </div>
          ) : (
            <div className="space-y-2">
              {docs.map((doc: any) => (
                <div key={doc._id}
                  className="flex items-center gap-3 p-2.5 rounded-lg border hover:bg-gray-50 group cursor-pointer"
                  onClick={() => setViewingDoc(doc)}>
                  {isImage(doc.fileType) ? (
                    <img src={doc.dataUrl} alt={doc.name}
                      className="w-10 h-10 object-cover rounded-md border shrink-0" />
                  ) : (
                    <div className="w-10 h-10 rounded-md border bg-gray-100 flex items-center justify-center text-lg shrink-0">
                      {fileIcon(doc.fileType)}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{doc.name}</p>
                    <p className="text-xs text-gray-400">
                      {doc.fileSize ? `${(doc.fileSize / 1024).toFixed(0)} KB · ` : ""}
                      {new Date(doc.uploadedAt).toLocaleDateString()}
                      {canPreview(doc.fileType) ? " · click to view" : " · click to download"}
                    </p>
                  </div>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity" onClick={e => e.stopPropagation()}>
                    {canPreview(doc.fileType) && (
                      <button onClick={() => setViewingDoc(doc)}
                        className="p-1.5 rounded-lg hover:bg-blue-100 text-blue-600" title="View">
                        <Eye className="size-3.5" />
                      </button>
                    )}
                    <button onClick={() => forceDownload(doc)}
                      className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500" title="Download">
                      <Download className="size-3.5" />
                    </button>
                    <button onClick={async () => { await removeDoc({ id: doc._id as Id<"jobDocuments"> }); toast.success("Removed"); }}
                      className="p-1.5 rounded-lg hover:bg-red-100 text-red-500" title="Remove">
                      <X className="size-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <p className="text-[11px] text-gray-400 text-center">
          Documents are stored in the cloud and accessible from any device.
        </p>
      </div>

      {/* ── File Viewer Overlay ── */}
      {viewingDoc && (
        <div className="fixed inset-0 bg-black/90 z-50 flex flex-col" onClick={() => setViewingDoc(null)}>
          {/* Toolbar */}
          <div className="flex items-center justify-between px-4 py-3 shrink-0 bg-black/50"
               onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-3 min-w-0">
              <span className="text-white font-medium text-sm truncate">{viewingDoc.name}</span>
              <span className="text-white/40 text-xs shrink-0">
                {viewingDoc.fileSize ? `${(viewingDoc.fileSize / 1024).toFixed(0)} KB` : ""}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => forceDownload(viewingDoc)}
                className="flex items-center gap-1.5 text-white/80 hover:text-white text-xs border border-white/20 px-2.5 py-1 rounded-lg hover:bg-white/10 transition-colors">
                <Download className="size-3.5" /> Download
              </button>
              <button
                onClick={() => setViewingDoc(null)}
                className="text-white/70 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors">
                <X className="size-5" />
              </button>
            </div>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-hidden flex items-center justify-center p-4"
               onClick={e => e.stopPropagation()}>
            {isImage(viewingDoc.fileType) ? (
              <img
                src={viewingDoc.dataUrl}
                alt={viewingDoc.name}
                className="max-w-full max-h-full object-contain rounded-lg shadow-2xl"
              />
            ) : isPdf(viewingDoc.fileType) ? (
              <iframe
                src={viewingDoc.dataUrl}
                title={viewingDoc.name}
                className="w-full h-full rounded-lg bg-white shadow-2xl"
                style={{ minHeight: "calc(100vh - 120px)" }}
              />
            ) : (
              <div className="text-center space-y-4 text-white">
                <div className="text-7xl">{fileIcon(viewingDoc.fileType)}</div>
                <p className="text-lg font-medium">{viewingDoc.name}</p>
                <p className="text-white/50 text-sm">This file type can't be previewed</p>
                <button
                  onClick={() => forceDownload(viewingDoc)}
                  className="flex items-center gap-2 mx-auto bg-white text-gray-900 font-semibold px-5 py-2.5 rounded-xl hover:bg-gray-100">
                  <Download className="size-4" /> Download to Open
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

// ── Multi-assign Panel ────────────────────────────────────────────────────────
function AssignedToPanel({
  job, employees, canEdit, isManager,
}: {
  job: any; employees: any[]; canEdit: boolean; isManager: boolean;
}) {
  const updateJob = useMutation(api.jobs.update);
  const [saving, setSaving] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [addEmpId, setAddEmpId] = useState("");

  const currentAdditional: string[] = job.additionalEmployeeIds ?? [];
  const additionalNames: string[]   = job.additionalTechnicianNames ?? [];

  // All active employees not already assigned
  const unassignedEmployees = employees.filter(e =>
    e.isActive &&
    e._id !== job.employeeId &&
    !currentAdditional.includes(e._id)
  );

  async function changePrimary(empId: string) {
    setSaving(true);
    try {
      await updateJob({ id: job._id as Id<"jobs">, employeeId: (empId || undefined) as Id<"employees"> | undefined });
      toast.success("Primary technician updated");
    } catch (e) { toast.error(String(e)); } finally { setSaving(false); }
  }

  async function addTech() {
    if (!addEmpId) return;
    const next = [...currentAdditional, addEmpId];
    setSaving(true);
    try {
      await updateJob({ id: job._id as Id<"jobs">, additionalEmployeeIds: next as Id<"employees">[] });
      toast.success("Technician added");
      setAddEmpId("");
      setShowAdd(false);
    } catch (e) { toast.error(String(e)); } finally { setSaving(false); }
  }

  async function removeTech(empId: string) {
    const next = currentAdditional.filter(id => id !== empId);
    setSaving(true);
    try {
      await updateJob({ id: job._id as Id<"jobs">, additionalEmployeeIds: next as Id<"employees">[] });
      toast.success("Technician removed");
    } catch (e) { toast.error(String(e)); } finally { setSaving(false); }
  }

  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border dark:border-gray-700 p-4 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide flex items-center gap-1">
          <Users className="size-3" /> Assigned Team
        </p>
        {canEdit && (
          <button onClick={() => setShowAdd(s => !s)}
            className="text-xs flex items-center gap-1 text-red-600 hover:text-red-700 font-medium border border-red-200 rounded-lg px-2 py-1 hover:bg-red-50">
            <UserPlus className="size-3" /> Add Tech
          </button>
        )}
      </div>

      {/* Primary technician */}
      <div>
        <p className="text-[10px] text-gray-400 mb-1.5">Primary</p>
        {canEdit ? (
          <select
            value={job.employeeId ?? ""}
            onChange={e => changePrimary(e.target.value)}
            disabled={saving}
            className="w-full text-sm border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-red-500 bg-gray-50"
          >
            <option value="">— Unassigned —</option>
            {employees.filter(e => e.isActive).map(e => (
              <option key={e._id} value={e._id}>{e.name}</option>
            ))}
          </select>
        ) : (
          <div className="flex items-center gap-2">
            <InitialsAvatar name={job.employeeName ?? "?"} />
            <span className="font-medium text-sm">{job.employeeName ?? "Unassigned"}</span>
          </div>
        )}
      </div>

      {/* Additional technicians */}
      {(currentAdditional.length > 0 || additionalNames.length > 0) && (
        <div>
          <p className="text-[10px] text-gray-400 mb-1.5">Additional</p>
          <div className="space-y-1.5">
            {currentAdditional.map((empId, idx) => {
              const name = additionalNames[idx] ?? employees.find(e => e._id === empId)?.name ?? empId;
              return (
                <div key={empId} className="flex items-center gap-2 py-1">
                  <InitialsAvatar name={name} size="sm" />
                  <span className="text-sm flex-1">{name}</span>
                  {canEdit && (
                    <button onClick={() => removeTech(empId)} disabled={saving}
                      className="text-gray-300 hover:text-red-500 transition-colors">
                      <Trash2 className="size-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Add tech dropdown */}
      {showAdd && canEdit && (
        <div className="border-t pt-3 space-y-2">
          <p className="text-xs font-medium text-gray-600">Add another technician</p>
          <div className="flex gap-2">
            <select value={addEmpId} onChange={e => setAddEmpId(e.target.value)}
              className="flex-1 text-sm border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-red-500">
              <option value="">Select technician…</option>
              {unassignedEmployees.map(e => (
                <option key={e._id} value={e._id}>{e.name}</option>
              ))}
            </select>
            <button onClick={addTech} disabled={!addEmpId || saving}
              className="bg-red-600 text-white px-3 py-2 rounded-lg text-sm font-medium hover:bg-red-700 disabled:opacity-50">
              Add
            </button>
            <button onClick={() => { setShowAdd(false); setAddEmpId(""); }}
              className="border px-3 py-2 rounded-lg text-sm hover:bg-gray-50">
              <X className="size-4 text-gray-400" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function InitialsAvatar({ name, size = "md" }: { name: string; size?: "sm" | "md" }) {
  const initials = name.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase();
  const colors = ["bg-red-500","bg-blue-500","bg-green-600","bg-purple-500","bg-amber-500","bg-pink-500"];
  const color  = colors[name.charCodeAt(0) % colors.length];
  const sz     = size === "sm" ? "size-7 text-xs" : "size-9 text-sm";
  return <div className={`${sz} ${color} rounded-full flex items-center justify-center text-white font-bold shrink-0`}>{initials}</div>;
}

// ── Edit Modal ────────────────────────────────────────────────────────────────
function EditJobModal({ job, employees, isManager, open, onClose }: {
  job: any; employees: any[]; isManager: boolean; open: boolean; onClose: () => void;
}) {
  const updateJob = useMutation(api.jobs.update);
  const { user } = useAuth();
  const orgId = user?.organizationId as any;
  const allCustomers = (useQuery(api.customers.list, { organizationId: orgId }) ?? []) as any[];
  const dynStatuses = (useQuery(api.jobStatuses.list) ?? []) as Array<{ key: string; label: string }>;
  const allStatusOpts = dynStatuses.length > 0 ? dynStatuses.map(s => s.key) : STATUSES;
  function lblStatus(k: string) { return dynStatuses.find(s => s.key === k)?.label ?? STATUS_LABELS[k] ?? k.replace(/_/g, " "); }
  const [form, setForm] = useState({
    customerId: job.customerId ?? "",
    serviceType: job.serviceType ?? "",
    scheduledDate: job.scheduledDate ?? "",
    scheduledTime: job.scheduledTime ?? "09:00",
    priority: job.priority ?? "medium",
    revenue: job.revenue ?? 0,
    status: job.status ?? "pending",
    notes: job.notes ?? "",
  });
  const [saving, setSaving] = useState(false);

  // Load locations for the selected customer
  const customerLocations = (useQuery(
    api.customers.listLocations,
    form.customerId ? { customerId: form.customerId as Id<"customers"> } : "skip"
  ) ?? []) as any[];
  const [locationId, setLocationId] = useState<string>(job.locationId ?? "");

  useEffect(() => {
    if (open) {
      setForm({
        customerId: job.customerId ?? "",
        serviceType: job.serviceType ?? "",
        scheduledDate: job.scheduledDate ?? "",
        scheduledTime: job.scheduledTime ?? "09:00",
        priority: job.priority ?? "medium",
        revenue: job.revenue ?? 0,
        status: job.status ?? "pending",
        notes: job.notes ?? "",
      });
      setLocationId(job.locationId ?? "");
    }
  }, [open, job]);

  async function handleSave() {
    setSaving(true);
    try {
      await updateJob({
        id: job._id as Id<"jobs">,
        ...(form.customerId && form.customerId !== job.customerId ? { customerId: form.customerId as Id<"customers"> } : {}),
        ...(locationId && locationId !== job.locationId ? { locationId: locationId as Id<"customerLocations"> } : {}),
        ...(locationId === "" && job.locationId ? { locationId: undefined } : {}),
        serviceType: form.serviceType || undefined,
        scheduledDate: form.scheduledDate || undefined,
        scheduledTime: form.scheduledTime || undefined,
        priority: form.priority || undefined,
        ...(isManager ? { revenue: form.revenue } : {}),
        status: form.status || undefined,
        notes: form.notes || undefined,
      });
      toast.success("Job updated");
      onClose();
    } catch (e) { toast.error(String(e)); } finally { setSaving(false); }
  }

  if (!open) return null;
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-bold text-lg flex items-center gap-2"><Edit2 className="size-4 text-red-600" /> Edit Job</h2>
          <button onClick={onClose}><X className="size-5 text-gray-400 hover:text-gray-700" /></button>
        </div>
        <div className="space-y-4">
          {/* Customer assignment — manager only */}
          {isManager && (
            <div>
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1">Customer</label>
              <select
                value={form.customerId}
                onChange={e => { setForm(f => ({ ...f, customerId: e.target.value })); setLocationId(""); }}
                className="w-full border dark:border-gray-600 dark:bg-gray-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
              >
                <option value="">— No customer —</option>
                {allCustomers.map((c: any) => (
                  <option key={c._id} value={c._id}>{c.name}</option>
                ))}
              </select>
            </div>
          )}
          {/* Location picker — shows saved locations for the selected customer */}
          {isManager && form.customerId && customerLocations.length > 0 && (
            <div>
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1">Location</label>
              <select
                value={locationId}
                onChange={e => setLocationId(e.target.value)}
                className="w-full border dark:border-gray-600 dark:bg-gray-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
              >
                <option value="">— Any / not specified —</option>
                {customerLocations.map((loc: any) => (
                  <option key={loc._id} value={loc._id}>
                    {loc.isPrimary ? "★ " : ""}{loc.name} — {loc.address}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1">Service Type</label>
            <select value={form.serviceType} onChange={e => setForm(f => ({ ...f, serviceType: e.target.value }))}
              className="w-full border dark:border-gray-600 dark:bg-gray-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500">
              {SERVICE_TYPES.map(s => <option key={s} value={s}>{s.replace(/_/g, " ")}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1">Date</label>
              <input type="date" value={form.scheduledDate} onChange={e => setForm(f => ({ ...f, scheduledDate: e.target.value }))}
                className="w-full border dark:border-gray-600 dark:bg-gray-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500" />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1">Time</label>
              <input type="time" value={form.scheduledTime} onChange={e => setForm(f => ({ ...f, scheduledTime: e.target.value }))}
                className="w-full border dark:border-gray-600 dark:bg-gray-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1">Status</label>
              <select value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}
                className="w-full border dark:border-gray-600 dark:bg-gray-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500">
                {allStatusOpts.map(s => <option key={s} value={s}>{lblStatus(s)}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1">Priority</label>
              <select value={form.priority} onChange={e => setForm(f => ({ ...f, priority: e.target.value }))}
                className="w-full border dark:border-gray-600 dark:bg-gray-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500">
                {["low","medium","high"].map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
          </div>
          {/* Revenue — manager only */}
          {isManager && (
            <div>
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1">Revenue ($)</label>
              <input type="number" value={form.revenue} onChange={e => setForm(f => ({ ...f, revenue: Number(e.target.value) }))}
                className="w-full border dark:border-gray-600 dark:bg-gray-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500" />
            </div>
          )}
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1">Notes</label>
            <textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} rows={3}
              className="w-full border dark:border-gray-600 dark:bg-gray-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 resize-none" />
          </div>
        </div>
        <div className="flex gap-3 mt-6">
          <button onClick={onClose} className="flex-1 border dark:border-gray-600 rounded-lg py-2.5 text-sm hover:bg-gray-50 dark:hover:bg-gray-800 font-medium">Cancel</button>
          <button onClick={handleSave} disabled={saving}
            className="flex-1 bg-red-600 text-white rounded-lg py-2.5 text-sm font-semibold hover:bg-red-700 disabled:opacity-50">
            {saving ? "Saving…" : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export function JobDetailPage() {
  const { id }       = useParams<{ id: string }>();
  const navigate     = useNavigate();
  const location     = useLocation();
  const { user }     = useAuth();
  const role         = user?.role ?? "technician";
  const isManager    = role === "manager";
  const isTech       = role === "technician";
  const canEdit      = role === "manager" || role === "supervisor";
  // Statuses a tech is allowed to set directly (excludes management-only types)
  const TECH_STATUSES = ["pending","in_progress","completed","return","will_return","reschedule"];

  // Dynamic statuses from Convex (manager can configure these)
  const dynamicStatuses = (useQuery(api.jobStatuses.list) ?? []) as Array<{ key: string; label: string; bgColor: string; color: string; borderColor: string }>;
  // Merged list: Convex statuses if seeded, otherwise fall back to local constants
  const allStatusKeys = dynamicStatuses.length > 0 ? dynamicStatuses.map(s => s.key) : STATUSES;
  function getStatusLabel(key: string) { return dynamicStatuses.find(s => s.key === key)?.label ?? STATUS_LABELS[key] ?? key.replace(/_/g, " "); }
  function getStatusColor(key: string) { const d = dynamicStatuses.find(s => s.key === key); if (d) return { bg: d.bgColor, text: d.color, border: d.borderColor }; return STATUS_COLORS[key] ?? { bg:"bg-gray-50", text:"text-gray-700", border:"border-gray-200" }; }

  const job = useQuery(
    api.jobs.get,
    id ? { id: id as Id<"jobs"> } : "skip",
  ) as (ConvexJob & {
    certificationRequired?: string;
    locationName?: string;
    scheduledTime?: string;
    priority?: string;
    notes?: string;
    additionalEmployeeIds?: string[];
    additionalTechnicianNames?: string[];
    customerContactName?: string;
    customerContactPhone?: string;
    customerContactEmail?: string;
  }) | null | undefined;

  const orgId = user?.organizationId as any;
  const employees = (useQuery(api.employees.list, { organizationId: orgId }) ?? []) as Array<{ _id: string; name: string; isActive: boolean }>;

  const updateJob     = useMutation(api.jobs.update);
  const createInvoice = useMutation(api.invoices.create);
  const allInvoices   = (useQuery(api.invoices.list, job?.customerId ? { customerId: job.customerId as Id<"customers"> } : "skip") ?? []) as any[];
  const jobInvoice    = allInvoices.find((inv: any) => inv.jobId === id);

  const [tab, setTab]             = useState<Tab>("info");
  const [mapKey, setMapKey]       = useState(() => Date.now());
  const [saving, setSaving]       = useState(false);
  const [notesEdit, setNotesEdit] = useState("");
  const [editingNotes, setEditingNotes] = useState(false);
  const [editOpen, setEditOpen]   = useState(false);
  const [invoiceOpen, setInvoiceOpen]   = useState(false);
  const [invoiceSaving, setInvoiceSaving] = useState(false);
  const [invRevenue, setInvRevenue] = useState("");
  const [reasonDialogOpen, setReasonDialogOpen] = useState(false);
  const [pendingStatus,    setPendingStatus]    = useState("");
  const [reasonText,       setReasonText]       = useState("");
  const [followUpNeeded,   setFollowUpNeeded]   = useState(false);

  const fromPath = (location.state as { from?: string } | null)?.from;

  useEffect(() => {
    if (job?.notes && !editingNotes) setNotesEdit(job.notes);
  }, [job?.notes]);

  if (job === undefined) {
    return <div className="flex items-center justify-center h-64"><div className="animate-spin size-8 border-4 border-red-600 border-t-transparent rounded-full" /></div>;
  }
  if (job === null) {
    return <div className="text-center py-20 text-gray-500">Job not found</div>;
  }

  const heroBg     = HERO_BG[job.status] ?? "bg-gray-600";
  const statusCols = getStatusColor(job.status);
  const StatusIcon = STATUS_ICONS[job.status] ?? Clock;
  const mapsUrl    = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([job.locationName, job.customerAddress].filter(Boolean).join(", "))}`;

  function advanceStatus() {
    if (!canEdit && !isTech) return;
    const idx  = allStatusKeys.indexOf(job!.status);
    const next = allStatusKeys[(idx + 1) % allStatusKeys.length];
    if (["return","reschedule","will_return"].includes(next)) {
      setPendingStatus(next); setReasonText(""); setFollowUpNeeded(false); setReasonDialogOpen(true);
      return;
    }
    setSaving(true);
    updateJob({ id: id as Id<"jobs">, status: next })
      .then(() => toast.success(`Status → ${getStatusLabel(next)}`))
      .catch(e => toast.error(String(e)))
      .finally(() => setSaving(false));
  }

  async function handleCreateInvoice() {
    if (!job) return;
    const amount = invRevenue ? Number(invRevenue) : (job.revenue ?? 0);
    setInvoiceSaving(true);
    try {
      await createInvoice({
        customerId: job.customerId as Id<"customers">,
        jobId: id as Id<"jobs">,
        techId: job.employeeId ? (job.employeeId as Id<"employees">) : undefined,
        lineItems: [{ service: (job.serviceType ?? "").replace(/_/g," "), quantity: 1, rate: amount, total: amount }],
        totalAmount: amount,
        status: "draft",
      });
      toast.success("Invoice created — visible in Finance → Invoices");
      setInvoiceOpen(false);
      setInvRevenue("");
    } catch (e) { toast.error(String(e)); }
    finally { setInvoiceSaving(false); }
  }

  async function saveNotes() {
    setSaving(true);
    try { await updateJob({ id: id as Id<"jobs">, notes: notesEdit }); setEditingNotes(false); toast.success("Notes saved"); }
    catch (e) { toast.error(String(e)); } finally { setSaving(false); }
  }

  const TABS: { id: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id:"info",    label:"Details", icon:Info },
    { id:"map",     label:"Map",     icon:MapPin },
    { id:"photo",   label:"Photos",  icon:Camera },
    { id:"docs",    label:"Docs",    icon:Paperclip },
    { id:"notes",   label:"Notes",   icon:FileText },
    { id:"history", label:"History", icon:History },
  ];

  return (
    <div className="space-y-0 pb-10 -m-4 md:-m-6 lg:-m-8">
      {/* ── Top bar ─────────────────────────────────────────────────── */}
      <div className="flex items-center gap-3 px-4 md:px-6 py-3 bg-white dark:bg-gray-900 border-b dark:border-gray-700 sticky top-14 z-20">
        <button onClick={() => navigate(fromPath ?? "/jobs")} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors shrink-0">
          <ArrowLeft className="size-4" />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="font-bold text-base truncate">
            {job.jobName || (job.serviceType ?? "").replace(/_/g," ").replace(/\b\w/g,(c:string)=>c.toUpperCase()) || "Job Detail"}
          </h1>
          <p className="text-xs text-gray-400">{job.customerName} · {job.scheduledDate ?? "No date"}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {canEdit && (
            <button onClick={() => setEditOpen(true)}
              className="flex items-center gap-1.5 text-sm border border-gray-200 px-3 py-1.5 rounded-lg hover:bg-gray-50 font-medium">
              <Edit2 className="size-3.5" /> Edit
            </button>
          )}
          <button
            onClick={canEdit ? advanceStatus : undefined}
            disabled={!canEdit || saving}
            className={`flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg font-medium transition-colors
              ${canEdit
                ? `${statusCols.bg} ${statusCols.text} border ${statusCols.border} hover:opacity-80 cursor-pointer`
                : `${statusCols.bg} ${statusCols.text} border ${statusCols.border} cursor-default`}`}>
            <StatusIcon className="size-3.5" />
            {getStatusLabel(job.status)}
            {canEdit && <span className="text-[10px] opacity-60 ml-0.5">▶</span>}
          </button>
        </div>
      </div>

      {/* ── Two-column layout ──────────────────────────────────────── */}
      <div className="flex flex-col lg:flex-row min-h-0">

        {/* Left: tabs */}
        <div className="flex-1 min-w-0">
          <div className={`${heroBg} h-1.5 w-full`} />

          {/* Tab bar */}
          <div className="flex border-b bg-white dark:bg-gray-900 dark:border-gray-700">
            {TABS.map(({ id: tabId, label, icon: Icon }) => (
              <button key={tabId} onClick={() => { setTab(tabId); if (tabId === "map") setMapKey(Date.now()); }}
                className={`flex items-center gap-1.5 px-4 md:px-6 py-3 text-sm font-medium transition-colors border-b-2 -mb-px
                  ${tab === tabId ? "text-red-600 border-red-600" : "text-gray-500 border-transparent hover:text-gray-800 hover:bg-gray-50"}`}>
                <Icon className="size-3.5" />{label}
              </button>
            ))}
          </div>

          <div className="p-4 md:p-6 space-y-4">

            {/* ── INFO TAB ── */}
            {tab === "info" && (
              <div className="space-y-4">

                {/* ── Completion Report (completed jobs only) ── */}
                {job.status === "completed" && (
                  <div className="rounded-xl border-2 border-emerald-200 bg-emerald-50 p-4 space-y-3">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="size-5 text-emerald-600 shrink-0" />
                      <div>
                        <p className="font-bold text-emerald-800 text-sm">Job Completed</p>
                        <p className="text-[11px] text-emerald-600">
                          {(job.serviceType ?? "").replace(/_/g, " ")} — {job.scheduledDate ?? "No date"}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="bg-white dark:bg-gray-800 rounded-lg border border-emerald-100 dark:border-emerald-900/30 p-2.5 space-y-0.5">
                        <p className="text-gray-400 uppercase tracking-wide font-semibold" style={{ fontSize: 9 }}>Performed by</p>
                        <p className="font-semibold text-gray-800 truncate">{job.employeeName ?? "—"}</p>
                        {(job.additionalTechnicianNames ?? []).length > 0 && (
                          <p className="text-gray-500 truncate">+ {(job.additionalTechnicianNames ?? []).join(", ")}</p>
                        )}
                      </div>
                      <div className="bg-white dark:bg-gray-800 rounded-lg border border-emerald-100 dark:border-emerald-900/30 p-2.5 space-y-0.5">
                        <p className="text-gray-400 uppercase tracking-wide font-semibold" style={{ fontSize: 9 }}>Location</p>
                        <p className="font-semibold text-gray-800 truncate">{job.customerName}</p>
                        <p className="text-gray-500 truncate text-[10px]">{job.customerAddress ?? "—"}</p>
                      </div>
                    </div>

                    {job.notes && (
                      <div className="bg-white dark:bg-gray-800 rounded-lg border border-emerald-100 dark:border-emerald-900/30 p-3 space-y-1">
                        <p className="text-[9px] font-semibold text-gray-400 uppercase tracking-wide">Field Notes</p>
                        <p className="text-xs text-gray-700 whitespace-pre-wrap leading-relaxed">{job.notes}</p>
                      </div>
                    )}

                    <div className="flex gap-2 flex-wrap">
                      <button onClick={() => setTab("photo")}
                        className="flex items-center gap-1.5 text-xs bg-white border border-emerald-200 text-emerald-700 px-3 py-1.5 rounded-lg hover:bg-emerald-50 font-medium">
                        <Camera className="size-3.5" /> View Photos
                      </button>
                      <button onClick={() => setTab("docs")}
                        className="flex items-center gap-1.5 text-xs bg-white border border-emerald-200 text-emerald-700 px-3 py-1.5 rounded-lg hover:bg-emerald-50 font-medium">
                        <Paperclip className="size-3.5" /> View Docs
                      </button>
                      {jobInvoice && (
                        <button onClick={() => setTab("docs")}
                          className="flex items-center gap-1.5 text-xs bg-white border border-emerald-200 text-emerald-700 px-3 py-1.5 rounded-lg hover:bg-emerald-50 font-medium">
                          <Receipt className="size-3.5" /> View Invoice
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Key metrics */}
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  <div className="bg-white dark:bg-gray-800 border dark:border-gray-700 rounded-xl p-3">
                    <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide flex items-center gap-1"><Calendar className="size-3" /> Date</p>
                    <p className="font-semibold text-sm mt-1">{job.scheduledDate ?? "—"}</p>
                    {job.scheduledTime && <p className="text-xs text-gray-400">{job.scheduledTime}</p>}
                  </div>
                  <div className="bg-white dark:bg-gray-800 border dark:border-gray-700 rounded-xl p-3">
                    <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide flex items-center gap-1"><AlertCircle className="size-3" /> Priority</p>
                    <p className={`font-semibold text-sm mt-1 capitalize ${
                      job.priority === "high" ? "text-red-600" : job.priority === "medium" ? "text-amber-600" : "text-gray-700"
                    }`}>{job.priority ?? "medium"}</p>
                  </div>
                  {/* Revenue — manager only */}
                  {isManager && (
                    <div className="bg-white dark:bg-gray-800 border dark:border-gray-700 rounded-xl p-3">
                      <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide flex items-center gap-1"><DollarSign className="size-3" /> Revenue</p>
                      <p className="font-semibold text-sm mt-1">{formatCurrency(job.revenue ?? 0)}</p>
                    </div>
                  )}
                </div>

                {/* Customer contact details — visible to all */}
                {(job.customerContactName || job.customerContactPhone || job.customerContactEmail) && (
                  <div className="bg-white dark:bg-gray-900 rounded-xl border dark:border-gray-700 p-4">
                    <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-2">Customer Contact</p>
                    <div className="space-y-1.5">
                      {job.customerContactName && (
                        <div className="flex items-center gap-2 text-sm">
                          <User className="size-3.5 text-gray-400 shrink-0" />
                          <span className="font-medium">{job.customerContactName}</span>
                        </div>
                      )}
                      {job.customerContactPhone && (
                        <a href={`tel:${job.customerContactPhone}`} className="flex items-center gap-2 text-sm text-blue-600 hover:underline">
                          <Phone className="size-3.5 text-gray-400 shrink-0" />
                          {job.customerContactPhone}
                        </a>
                      )}
                      {job.customerContactEmail && (
                        <a href={`mailto:${job.customerContactEmail}`} className="flex items-center gap-2 text-sm text-blue-600 hover:underline">
                          <Mail className="size-3.5 text-gray-400 shrink-0" />
                          {job.customerContactEmail}
                        </a>
                      )}
                    </div>
                  </div>
                )}

                {/* Location */}
                <div className="bg-white dark:bg-gray-900 rounded-xl border dark:border-gray-700 p-4">
                  <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-2">Location</p>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-sm">{job.customerAddress || "—"}</p>
                      {job.locationName && <p className="text-xs text-gray-500 mt-0.5">{job.locationName}</p>}
                    </div>
                    <a href={mapsUrl} target="_blank" rel="noreferrer"
                      className="flex items-center gap-1.5 text-xs font-medium text-blue-600 border border-blue-200 bg-blue-50 px-3 py-1.5 rounded-lg hover:bg-blue-100 whitespace-nowrap shrink-0">
                      <Navigation className="size-3.5" /> Directions
                    </a>
                  </div>
                </div>

                {/* Service */}
                <div className="bg-white dark:bg-gray-900 rounded-xl border dark:border-gray-700 p-4">
                  <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-2">Service</p>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs px-2.5 py-1 rounded-full font-medium bg-red-100 text-red-700">{(job.serviceType ?? "").replace(/_/g," ")}</span>
                    {job.certificationRequired && job.certificationRequired !== "none" && (
                      <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-purple-100 text-purple-700">{job.certificationRequired} required</span>
                    )}
                  </div>
                </div>

                {/* Assigned team — multi-assign panel */}
                <AssignedToPanel job={job} employees={employees} canEdit={canEdit} isManager={isManager} />

                {/* Notes for techs */}
                {job.notes && (
                  <div className="bg-amber-50 rounded-xl border border-amber-200 p-4">
                    <p className="text-[10px] font-semibold text-amber-600 uppercase tracking-wide flex items-center gap-1 mb-1">
                      <span className="size-2 rounded-full bg-amber-400 inline-block" /> Notes for Techs
                    </p>
                    <p className="text-sm text-gray-700 whitespace-pre-wrap">{job.notes}</p>
                  </div>
                )}

                {/* Customer link */}
                <div className="bg-white dark:bg-gray-900 rounded-xl border dark:border-gray-700 p-4">
                  <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Customer</p>
                  <p className="font-semibold text-sm mt-1">{job.customerName}</p>
                  <button onClick={() => navigate("/jobs", { state: { filterCustomer: job.customerId } })}
                    className="text-xs text-red-600 hover:underline flex items-center gap-1 mt-1">
                    View all {job.customerName} jobs <ChevronRight className="size-3" />
                  </button>
                </div>
              </div>
            )}

            {/* ── MAP TAB ── */}
            {tab === "map" && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <MapPin className="size-4 text-gray-400" />
                  <p className="text-sm text-gray-600 flex-1">{job.customerAddress}</p>
                  <a href={mapsUrl} target="_blank" rel="noreferrer"
                    className="flex items-center gap-1 text-xs text-blue-600 font-medium border border-blue-200 bg-blue-50 px-2.5 py-1.5 rounded-lg hover:bg-blue-100">
                    <Navigation className="size-3" /> Open Maps
                  </a>
                </div>
                {job.customerAddress
                  ? <MapTab key={mapKey} address={job.customerAddress} />
                  : <div className="flex flex-col items-center justify-center gap-2 py-16 text-gray-400 text-sm"><MapPin className="size-8 text-gray-300" />No address on record</div>
                }
              </div>
            )}

            {/* ── PHOTO TAB ── */}
            {tab === "photo" && <PhotoTab jobId={id ?? "unknown"} userRole={user?.role ?? "technician"} />}

            {/* ── DOCS TAB ── */}
            {tab === "docs" && <DocsTab jobId={id ?? "unknown"} jobInvoice={jobInvoice} job={job} userRole={user?.role ?? "technician"} />}

            {/* ── HISTORY TAB ── */}
            {tab === "history" && (
              <HistoryTab
                currentJobId={id ?? "unknown"}
                customerId={String(job.customerId)}
                customerName={job.customerName ?? "Customer"}
                jobName={job.jobName}
                serviceType={job.serviceType}
              />
            )}

            {/* ── NOTES TAB ── */}
            {tab === "notes" && (
              <div className="bg-white rounded-xl border p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-gray-700">Job Notes</p>
                  {!editingNotes && canEdit && (
                    <button onClick={() => { setNotesEdit(job.notes ?? ""); setEditingNotes(true); }}
                      className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800 border rounded px-2 py-1 hover:bg-gray-50">
                      Edit Notes
                    </button>
                  )}
                </div>
                {editingNotes ? (
                  <div className="space-y-2">
                    <textarea value={notesEdit} onChange={e => setNotesEdit(e.target.value)} rows={6}
                      placeholder="Enter notes for this job…"
                      className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 resize-none" />
                    <div className="flex gap-2">
                      <button onClick={saveNotes} disabled={saving}
                        className="flex items-center gap-1.5 bg-red-600 text-white px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-red-700 disabled:opacity-50">
                        <Save className="size-3.5" /> {saving ? "Saving…" : "Save"}
                      </button>
                      <button onClick={() => setEditingNotes(false)} className="px-3 py-1.5 rounded-lg text-sm border hover:bg-gray-50">Cancel</button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-gray-600 whitespace-pre-wrap">
                    {job.notes || <span className="text-gray-400 italic">No notes yet{canEdit ? " — click Edit Notes to add" : ""}.</span>}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* ── Right sidebar ────────────────────────────────────────── */}
        <div className="lg:w-72 shrink-0 border-t lg:border-t-0 lg:border-l dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50">
          <div className="p-4 space-y-4">

            {/* Status card */}
            <div className="bg-white dark:bg-gray-900 rounded-xl border dark:border-gray-700 p-4">
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-3">Status</p>
              <div className={`flex items-center gap-2 px-3 py-2 rounded-lg ${statusCols.bg} ${statusCols.border} border`}>
                <StatusIcon className={`size-4 ${statusCols.text}`} />
                <span className={`font-semibold text-sm ${statusCols.text}`}>{getStatusLabel(job.status)}</span>
              </div>
              {(canEdit || isTech) && (
                <div className="mt-3 space-y-1.5">
                  <p className="text-[10px] text-gray-400">Change to:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {(isTech && !canEdit
                      ? allStatusKeys.filter(s => TECH_STATUSES.includes(s))
                      : allStatusKeys
                    ).filter(s => s !== job.status).map(s => {
                      const sc    = getStatusColor(s);
                      const SIcon = STATUS_ICONS[s] ?? Clock;
                      return (
                        <button key={s} disabled={saving}
                          onClick={() => {
                            if (["return","reschedule","will_return"].includes(s)) {
                              setPendingStatus(s); setReasonText(""); setFollowUpNeeded(false); setReasonDialogOpen(true);
                              return;
                            }
                            setSaving(true);
                            updateJob({ id: id as Id<"jobs">, status: s })
                              .then(() => toast.success(`Status → ${getStatusLabel(s)}`))
                              .catch(e => toast.error(String(e)))
                              .finally(() => setSaving(false));
                          }}
                          className={`flex items-center gap-1 text-xs px-2 py-1 rounded-lg border ${sc.bg} ${sc.text} ${sc.border} hover:opacity-80 disabled:opacity-40`}>
                          <SIcon className="size-3" />{getStatusLabel(s)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Customer card */}
            <div className="bg-white dark:bg-gray-900 rounded-xl border dark:border-gray-700 p-4 space-y-2">
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Customer</p>
              <button
                onClick={() => navigate(`/customers/${job.customerId}`)}
                className="flex items-center gap-2.5 w-full text-left hover:bg-gray-50 dark:hover:bg-gray-800 rounded-lg px-2 py-1.5 -mx-2 group transition-colors"
              >
                <div className="size-8 rounded-full bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-400 flex items-center justify-center font-bold text-xs shrink-0 uppercase">
                  {(job.customerName ?? "?")[0]}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-sm truncate group-hover:text-red-600 transition-colors">{job.customerName}</p>
                  {job.customerAddress && <p className="text-xs text-gray-400 truncate">{job.customerAddress}</p>}
                </div>
                <ChevronRight className="size-3.5 text-gray-300 shrink-0" />
              </button>
            </div>

            {/* Job summary */}
            <div className="bg-white rounded-xl border p-4 space-y-2.5">
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Job Summary</p>
              <InfoRow label="ID"        value={id?.slice(-8).toUpperCase() ?? "—"} />
              <InfoRow label="Customer"  value={job.customerName} />
              <InfoRow label="Service"   value={(job.serviceType ?? "").replace(/_/g," ")} />
              <InfoRow label="Scheduled" value={job.scheduledDate ? `${job.scheduledDate}${job.scheduledTime ? " @ "+job.scheduledTime : ""}` : "—"} />
              <InfoRow label="Primary"   value={job.employeeName ?? "Unassigned"} />
              {(job.additionalTechnicianNames ?? []).length > 0 && (
                <InfoRow label="Additional" value={(job.additionalTechnicianNames ?? []).join(", ")} />
              )}
              {/* Revenue — manager only */}
              {isManager && <InfoRow label="Revenue" value={formatCurrency(job.revenue ?? 0)} />}
              <InfoRow label="Priority" value={job.priority ?? "medium"} capitalize />
              {job.requiresFollowUp && (
                <div className="pt-1.5 border-t">
                  <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 font-medium">Follow-up required</span>
                </div>
              )}
            </div>

            {/* Customer contact in sidebar */}
            {(job.customerContactPhone || job.customerContactEmail) && (
              <div className="bg-white rounded-xl border p-4 space-y-2">
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Quick Contact</p>
                {job.customerContactPhone && (
                  <a href={`tel:${job.customerContactPhone}`}
                    className="flex items-center gap-2 w-full text-sm bg-blue-50 text-blue-700 border border-blue-200 rounded-lg px-3 py-2 hover:bg-blue-100 font-medium">
                    <Phone className="size-3.5" /> {job.customerContactPhone}
                  </a>
                )}
                {job.customerContactEmail && (
                  <a href={`mailto:${job.customerContactEmail}`}
                    className="flex items-center gap-2 w-full text-sm bg-gray-50 text-gray-700 border rounded-lg px-3 py-2 hover:bg-gray-100 font-medium truncate">
                    <Mail className="size-3.5 shrink-0" /> <span className="truncate">{job.customerContactEmail}</span>
                  </a>
                )}
              </div>
            )}

            {/* Invoice card — manager + completed */}
            {isManager && job.status === "completed" && (
              <div className="bg-white rounded-xl border p-4 space-y-2.5">
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide flex items-center gap-1">
                  <Receipt className="size-3" /> Invoice
                </p>
                {jobInvoice ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColor(jobInvoice.status)}`}>
                        {jobInvoice.status}
                      </span>
                      <span className="font-mono text-xs text-red-700">{jobInvoice.invoiceNumber}</span>
                    </div>
                    <p className="text-sm font-semibold">{formatCurrency(jobInvoice.totalAmount)}</p>
                    <button
                      onClick={() => navigate("/invoices")}
                      className="w-full flex items-center gap-2 text-sm px-3 py-2 rounded-lg border hover:bg-gray-50 font-medium"
                    >
                      <Receipt className="size-3.5 text-gray-500" /> View in Invoices
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => { setInvRevenue(String(job.revenue ?? "")); setInvoiceOpen(true); }}
                    className="w-full flex items-center justify-center gap-2 bg-green-600 text-white text-sm px-3 py-2.5 rounded-lg hover:bg-green-700 font-semibold"
                  >
                    <Receipt className="size-4" /> Create Invoice
                  </button>
                )}
              </div>
            )}

            {/* Quick actions */}
            {canEdit && (
              <div className="bg-white dark:bg-gray-900 rounded-xl border dark:border-gray-700 p-4">
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-3">Quick Actions</p>
                <div className="space-y-2">
                  <button onClick={() => setEditOpen(true)}
                    className="w-full flex items-center gap-2 text-sm px-3 py-2 rounded-lg border hover:bg-gray-50 font-medium">
                    <Edit2 className="size-3.5 text-gray-500" /> Edit Job Details
                  </button>
                  <a href={mapsUrl} target="_blank" rel="noreferrer"
                    className="w-full flex items-center gap-2 text-sm px-3 py-2 rounded-lg border hover:bg-gray-50 font-medium">
                    <Navigation className="size-3.5 text-gray-500" /> Open in Maps
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <EditJobModal job={job} employees={employees} isManager={isManager} open={editOpen} onClose={() => setEditOpen(false)} />

      {/* ── Return / Reschedule Reason Dialog ── */}
      {reasonDialogOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-lg flex items-center gap-2">
                {pendingStatus === "reschedule" || pendingStatus === "will_return"
                  ? <CalendarClock className="size-5 text-purple-600" />
                  : <RotateCcw className="size-5 text-red-600" />}
                {pendingStatus === "reschedule" ? "Reschedule Job"
                  : pendingStatus === "will_return" ? "Will Return"
                  : "Return Visit Required"}
              </h2>
              <button onClick={() => setReasonDialogOpen(false)}><X className="size-5 text-gray-400" /></button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                {pendingStatus === "reschedule" || pendingStatus === "will_return"
                  ? "Reason for rescheduling"
                  : "Reason for return visit"}
                {" "}<span className="text-red-500">*</span>
              </label>
              <textarea
                value={reasonText}
                onChange={e => setReasonText(e.target.value)}
                rows={3}
                placeholder={
                  pendingStatus === "reschedule" ? "Why does this job need to be rescheduled?"
                  : pendingStatus === "will_return" ? "Why will you return to this site?"
                  : "Why does this job require a return visit?"
                }
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 resize-none dark:bg-gray-800 dark:border-gray-700"
              />
            </div>

            {(pendingStatus === "reschedule" || pendingStatus === "will_return") && (
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={followUpNeeded}
                  onChange={e => setFollowUpNeeded(e.target.checked)}
                  className="size-4 rounded accent-red-600"
                />
                <span className="text-sm font-medium">This requires a follow-up job to be scheduled</span>
              </label>
            )}

            <div className="flex gap-2 pt-1">
              <button
                onClick={() => setReasonDialogOpen(false)}
                className="flex-1 border py-2.5 rounded-lg text-sm hover:bg-gray-50 dark:hover:bg-gray-800">
                Cancel
              </button>
              <button
                disabled={!reasonText.trim() || saving}
                onClick={async () => {
                  setSaving(true);
                  try {
                    await updateJob({
                      id: id as Id<"jobs">,
                      status: pendingStatus,
                      ...(pendingStatus === "reschedule" || pendingStatus === "will_return"
                        ? { rescheduleReason: reasonText.trim(), requiresFollowUp: followUpNeeded }
                        : { returnReason: reasonText.trim() }),
                    });
                    toast.success(`Status → ${getStatusLabel(pendingStatus)}`);
                    setReasonDialogOpen(false);
                  } catch (e) { toast.error(String(e)); }
                  finally { setSaving(false); }
                }}
                className="flex-1 bg-red-600 text-white py-2.5 rounded-lg text-sm font-semibold hover:bg-red-700 disabled:opacity-50">
                {saving ? "Saving…" : "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Create Invoice Modal ──────────────────────────────────────── */}
      {invoiceOpen && job && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-lg flex items-center gap-2">
                <Receipt className="size-5 text-green-600" /> Create Invoice
              </h2>
              <button onClick={() => setInvoiceOpen(false)}><X className="size-5 text-gray-400" /></button>
            </div>

            <div className="rounded-xl bg-gray-50 border p-3 space-y-1.5 text-sm">
              <div className="flex justify-between"><span className="text-gray-500">Customer</span><span className="font-medium">{job.customerName}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Service</span><span className="font-medium capitalize">{(job.serviceType ?? "").replace(/_/g," ")}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Date</span><span className="font-medium">{job.scheduledDate ?? "—"}</span></div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-gray-700">Invoice Amount ($)</label>
              <input
                type="number" min="0" step="0.01"
                value={invRevenue}
                onChange={e => setInvRevenue(e.target.value)}
                placeholder={String(job.revenue ?? 0)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
              />
              <p className="text-[11px] text-gray-400">Leave blank to use the job revenue ({formatCurrency(job.revenue ?? 0)})</p>
            </div>

            <p className="text-xs text-gray-500 bg-blue-50 border border-blue-100 rounded-lg px-3 py-2">
              The invoice will be saved as a <strong>Draft</strong>. Open Finance → Invoices to review and send it to the customer portal.
            </p>

            <div className="flex gap-2 pt-1">
              <button onClick={() => setInvoiceOpen(false)} className="flex-1 border py-2.5 rounded-lg text-sm hover:bg-gray-50">Cancel</button>
              <button
                onClick={handleCreateInvoice}
                disabled={invoiceSaving}
                className="flex-1 bg-green-600 text-white py-2.5 rounded-lg text-sm font-semibold hover:bg-green-700 disabled:opacity-50"
              >
                {invoiceSaving ? "Creating…" : "Create Draft Invoice"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function InfoRow({ label, value, capitalize }: { label: string; value: string; capitalize?: boolean }) {
  return (
    <div className="flex justify-between items-start gap-2">
      <span className="text-xs text-gray-500 shrink-0">{label}</span>
      <span className={`text-xs font-medium text-gray-800 text-right ${capitalize ? "capitalize" : ""}`}>{value}</span>
    </div>
  );
}
