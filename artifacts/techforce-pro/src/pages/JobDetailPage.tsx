import { useNavigate, useParams } from "react-router-dom";
import { useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  Camera,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileText,
  History,
  Image,
  Map,
  MapPin,
  MessageSquare,
  Navigation,
  PenLine,
  Phone,
  Plus,
  RotateCcw,
  Save,
  Upload,
  User,
  Wrench,
  X,
  CalendarX,
  ChevronRight,
  AlertCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import {
  allCustomerJobs,
  todayJobs,
  previousYearJobs,
  employees,
  customers,
  serviceCategoryColors,
} from "@/lib/mockData";
import type { JobDocument, PreviousYearJob } from "@/lib/mockData";
import { useAuth } from "@/contexts/AuthContext";

// ─── Types & constants ────────────────────────────────────────────────────────

type TechStatus = "pending" | "en-route" | "on-site" | "in-progress" | "completed" | "return" | "reschedule";

const STATUS_KEY  = "tfpro_job_statuses";
const NOTES_KEY   = "tfpro_job_notes";

interface SavedNote { techNote: string; jobNote: string; savedAt: string }

function loadStatuses(): Record<string, TechStatus> {
  try { return JSON.parse(localStorage.getItem(STATUS_KEY) ?? "{}"); }
  catch { return {}; }
}
function saveStatuses(s: Record<string, TechStatus>) {
  localStorage.setItem(STATUS_KEY, JSON.stringify(s));
}

function loadNotes(): Record<string, SavedNote> {
  try { return JSON.parse(localStorage.getItem(NOTES_KEY) ?? "{}"); }
  catch { return {}; }
}
function saveNote(jobId: string, techNote: string, jobNote: string) {
  const all = loadNotes();
  all[jobId] = { techNote, jobNote, savedAt: new Date().toISOString() };
  localStorage.setItem(NOTES_KEY, JSON.stringify(all));
}

// ─── Status definitions ───────────────────────────────────────────────────────

const STATUS_OPTIONS: {
  value: TechStatus;
  label: string;
  icon: React.ReactNode;
  color: string;
  dot: string;
}[] = [
  { value: "pending",     label: "Scheduled",           icon: <CalendarDays className="size-6" />,   color: "text-gray-600",    dot: "bg-gray-400" },
  { value: "en-route",    label: "On Way to Job",        icon: <Navigation className="size-6" />,     color: "text-blue-600",    dot: "bg-blue-500" },
  { value: "on-site",     label: "Arrived at Job",       icon: <MapPin className="size-6" />,         color: "text-amber-600",   dot: "bg-amber-500" },
  { value: "in-progress", label: "In Progress",          icon: <Wrench className="size-6" />,         color: "text-primary",     dot: "bg-primary" },
  { value: "completed",   label: "Job Completed",        icon: <CheckCircle2 className="size-6" />,   color: "text-emerald-600", dot: "bg-emerald-500" },
  { value: "reschedule",  label: "Need to Reschedule",   icon: <CalendarX className="size-6" />,      color: "text-red-600",     dot: "bg-red-500" },
  { value: "return",      label: "Return Visit Needed",  icon: <RotateCcw className="size-6" />,      color: "text-orange-600",  dot: "bg-orange-500" },
];

function getStatusOption(val: TechStatus) {
  return STATUS_OPTIONS.find(s => s.value === val) ?? STATUS_OPTIONS[0];
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function DocumentCard({ doc, onView }: { doc: JobDocument; onView: (doc: JobDocument) => void }) {
  const isPhoto = doc.type === "photo";
  return (
    <div className="flex items-center gap-3 p-3 rounded-lg border bg-muted/30 hover:bg-muted/50 transition-colors group">
      <div className="size-10 rounded-lg bg-background border flex items-center justify-center shrink-0">
        {isPhoto ? <Image className="size-5 text-blue-500" /> : <FileText className="size-5 text-red-500" />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium truncate">{doc.name}</div>
        <div className="text-xs text-muted-foreground">{doc.uploadedBy} · {doc.uploadedAt} · {doc.size}</div>
      </div>
      <div className="flex gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
        <Button variant="outline" size="sm" className="h-7 gap-1 text-xs" onClick={e => { e.stopPropagation(); onView(doc); }}>
          <Eye className="size-3" /> View
        </Button>
        <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={e => e.stopPropagation()}>
          <Download className="size-3" />
        </Button>
      </div>
    </div>
  );
}

function PreviousYearJobCard({ job, onViewDoc }: { job: PreviousYearJob; onViewDoc: (doc: JobDocument) => void }) {
  const catColor = serviceCategoryColors[job.serviceCategory] || serviceCategoryColors["mixed"];
  return (
    <div className="p-4 rounded-lg border bg-muted/20 hover:bg-muted/30 transition-colors">
      <div className="flex items-start justify-between gap-2 mb-2">
        <div>
          <div className="font-semibold text-sm">{job.type}</div>
          <div className="text-xs text-muted-foreground">{job.client}</div>
        </div>
        <Badge className={`${catColor.bg} ${catColor.text} text-[10px] border-0`}>{catColor.label}</Badge>
      </div>
      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
        <span className="flex items-center gap-1"><User className="size-3" /> {job.techName}</span>
        <span className="flex items-center gap-1"><CalendarDays className="size-3" /> {new Date(job.completedDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
        <span className="flex items-center gap-1"><CheckCircle2 className="size-3 text-emerald-500" /> Completed</span>
      </div>
      {job.documents.length > 0 && (
        <div className="mt-3 space-y-1.5">
          {job.documents.map(doc => <DocumentCard key={doc.id} doc={doc} onView={onViewDoc} />)}
        </div>
      )}
    </div>
  );
}

// ─── Status Picker Modal ──────────────────────────────────────────────────────

function StatusPickerModal({
  current,
  open,
  onClose,
  onSelect,
}: {
  current: TechStatus;
  open: boolean;
  onClose: () => void;
  onSelect: (s: TechStatus) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-center text-base">Select Status</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-3 gap-3 py-2">
          {STATUS_OPTIONS.map(opt => {
            const isSelected = opt.value === current;
            return (
              <button
                key={opt.value}
                onClick={() => { onSelect(opt.value); onClose(); }}
                className={`flex flex-col items-center gap-2 p-3 rounded-xl border-2 transition-all ${
                  isSelected
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/40 hover:bg-muted/50"
                }`}
              >
                <div className={`size-14 rounded-full border-2 flex items-center justify-center ${
                  isSelected ? "border-primary text-primary bg-primary/10" : `border-border ${opt.color} bg-muted/40`
                }`}>
                  {opt.icon}
                </div>
                <span className={`text-[10px] font-semibold text-center leading-tight uppercase tracking-wide ${isSelected ? "text-primary" : "text-muted-foreground"}`}>
                  {opt.label}
                </span>
              </button>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

type Tab = "info" | "map" | "photo" | "sign";

export function JobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isTech    = user?.role === "technician";
  const isManager = user?.role === "manager";

  // Find job
  const allJobs = [...todayJobs, ...allCustomerJobs];
  const job = allJobs.find(j => j.id === id) ?? null;

  // Status — shared with TechPortalPage via same localStorage key
  const [status, setStatus] = useState<TechStatus>(() => {
    if (!id) return "pending";
    const saved = loadStatuses();
    return (saved[id] as TechStatus) ?? (job?.status as TechStatus) ?? "pending";
  });
  const [statusPickerOpen, setStatusPickerOpen] = useState(false);

  // Notes
  const saved = id ? loadNotes()[id] : null;
  const [techNote, setTechNote]           = useState(saved?.techNote ?? "");
  const [jobNote, setJobNote]             = useState(saved?.jobNote ?? "");
  const [editingTechNote, setEditingTechNote] = useState(false);
  const [editingJobNote, setEditingJobNote]   = useState(false);

  // View doc
  const [viewDocOpen, setViewDocOpen]     = useState(false);
  const [viewingDoc, setViewingDoc]       = useState<JobDocument | null>(null);

  // Active tab
  const [activeTab, setActiveTab]         = useState<Tab>("info");

  function handleViewDoc(doc: JobDocument) {
    setViewingDoc(doc);
    setViewDocOpen(true);
  }

  function handleStatusSelect(next: TechStatus) {
    if (!id) return;
    setStatus(next);
    const all = loadStatuses();
    all[id] = next;
    saveStatuses(all);
  }

  function handleSaveTechNote() {
    if (!id) return;
    saveNote(id, techNote, jobNote);
    setEditingTechNote(false);
  }

  function handleSaveJobNote() {
    if (!id) return;
    saveNote(id, techNote, jobNote);
    setEditingJobNote(false);
  }

  if (!job) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <h2 className="text-xl font-bold">Job not found</h2>
        <Button variant="outline" onClick={() => navigate(-1)}>
          <ArrowLeft className="size-4 mr-2" /> Go Back
        </Button>
      </div>
    );
  }

  const tech     = employees.find(e => e.id === job.techId);
  const customer = customers.find(c => c.id === job.customerId);
  const location = customer?.locations.find(l => l.id === job.locationId);
  const catColor = serviceCategoryColors[job.serviceCategory] || serviceCategoryColors["mixed"];
  const statusOpt = getStatusOption(status);

  const prevYearJobs   = previousYearJobs.filter(j =>
    j.customerId === job.customerId &&
    (j.locationId === job.locationId || (!job.locationId && j.customerId === job.customerId))
  );
  const scheduleHistory = allCustomerJobs.filter(j =>
    j.customerId === job.customerId && j.id !== job.id
  ).sort((a, b) => new Date(b.scheduledDate).getTime() - new Date(a.scheduledDate).getTime()).slice(0, 8);

  const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(job.address)}`;

  const tabs: { id: Tab; icon: React.ReactNode; label: string }[] = [
    { id: "info",  icon: <FileText className="size-5" />,  label: "Info"  },
    { id: "map",   icon: <Map className="size-5" />,       label: "Map"   },
    { id: "photo", icon: <Camera className="size-5" />,    label: "Photo" },
    { id: "sign",  icon: <PenLine className="size-5" />,   label: "Sign"  },
  ];

  return (
    <div className="space-y-0 pb-8">
      {/* ── Top nav bar ── */}
      <div className="flex items-center justify-between mb-4">
        <Button variant="ghost" size="sm" className="gap-1.5 -ml-2" onClick={() => navigate(-1)}>
          <ArrowLeft className="size-4" /> Back
        </Button>
        <h2 className="text-sm font-semibold truncate max-w-[60%] text-center">{job.client}</h2>
        {isManager ? (
          <Button variant="ghost" size="sm" className="text-primary text-xs">Edit</Button>
        ) : (
          <div className="w-10" />
        )}
      </div>

      {/* ── Status hero ── */}
      <div className={`rounded-2xl p-5 text-center mb-4 ${
        status === "completed"   ? "bg-emerald-600 text-white" :
        status === "in-progress" ? "bg-blue-600 text-white"    :
        status === "en-route"    ? "bg-blue-500 text-white"    :
        status === "on-site"     ? "bg-amber-500 text-white"   :
        status === "reschedule"  ? "bg-red-600 text-white"     :
        status === "return"      ? "bg-orange-500 text-white"  :
        "bg-primary text-white"
      }`}>
        {/* Status circle */}
        <div className="flex justify-center mb-3">
          <button
            onClick={() => setStatusPickerOpen(true)}
            className="size-24 rounded-full border-4 border-white/40 bg-white/20 flex flex-col items-center justify-center gap-1 hover:bg-white/30 transition-colors"
          >
            <div className="text-white">{statusOpt.icon}</div>
            <span className="text-[9px] font-bold uppercase tracking-wide text-white/90 leading-tight px-1 text-center">
              {statusOpt.label}
            </span>
          </button>
        </div>

        {/* Date + time + tech row */}
        <div className="flex items-center justify-center gap-4 text-sm text-white/90">
          <span className="flex items-center gap-1"><CalendarDays className="size-4" />
            {new Date(job.scheduledDate).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
          </span>
          <span className="flex items-center gap-1"><Clock className="size-4" /> {job.scheduledTime}</span>
          <span className="flex items-center gap-1"><User className="size-4" /> {job.techName}</span>
        </div>

        {/* Change status hint */}
        <button
          onClick={() => setStatusPickerOpen(true)}
          className="mt-2 text-xs text-white/70 underline-offset-2 hover:text-white transition-colors"
        >
          Tap circle to change status
        </button>
      </div>

      {/* ── Action tabs ── */}
      <div className="grid grid-cols-4 gap-2 mb-4">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex flex-col items-center gap-1 py-3 rounded-xl border-2 transition-all ${
              activeTab === tab.id
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card hover:border-primary/40 text-muted-foreground hover:text-primary"
            }`}
          >
            {tab.icon}
            <span className="text-[10px] font-semibold">{tab.label}</span>
          </button>
        ))}
      </div>

      {/* ── Tab content ── */}

      {/* INFO TAB */}
      {activeTab === "info" && (
        <div className="space-y-3">
          {/* Location */}
          <Card>
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Location</div>
                  <div className="text-sm font-medium leading-snug">{job.address}</div>
                  {location && <div className="text-xs text-muted-foreground mt-0.5">{location.name}</div>}
                </div>
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0"
                >
                  <Button size="sm" variant="outline" className="gap-1.5 text-xs text-primary border-primary/40 hover:bg-primary hover:text-primary-foreground">
                    <Navigation className="size-3.5" /> Directions
                  </Button>
                </a>
              </div>
            </CardContent>
          </Card>

          {/* Description */}
          <Card>
            <CardContent className="p-4">
              <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">Description</div>
              <div className="flex items-start gap-2">
                <Badge className={`${catColor.bg} ${catColor.text} text-[10px] border-0 shrink-0`}>{catColor.label}</Badge>
                <div>
                  <div className="text-sm font-semibold">{job.type}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">Job #{job.id} · {job.certRequired} required</div>
                </div>
              </div>
              <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
                <span>Due: {new Date(job.dueDate).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
                <span>Priority: <strong className={job.priority === "high" ? "text-red-600" : job.priority === "medium" ? "text-amber-600" : "text-muted-foreground"}>{job.priority}</strong></span>
                {isManager && <span>Revenue: <strong className="text-emerald-600">${job.revenue.toLocaleString()}</strong></span>}
              </div>
            </CardContent>
          </Card>

          {/* Assigned to */}
          <Card>
            <CardContent className="p-4">
              <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">Assigned To</div>
              <div className="flex items-center gap-3">
                <div className="size-9 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">
                  {tech?.avatar ?? job.techName.split(" ").map(w => w[0]).join("")}
                </div>
                <div>
                  <div className="text-sm font-semibold">{job.techName}</div>
                  {tech && <div className="text-xs text-muted-foreground">{tech.role}</div>}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Customer info — managers only, no phone for techs */}
          {customer && (
            <Card>
              <CardContent className="p-4">
                <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">Customer</div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">{customer.name}</span>
                  <Badge variant="outline" className="text-[10px]">{customer.type}</Badge>
                </div>
                <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1.5">
                  <User className="size-3" /> {customer.contact}
                </div>
                {/* Phone only visible to managers */}
                {isManager && (
                  <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1.5">
                    <Phone className="size-3" /> {customer.phone}
                  </div>
                )}
                {isManager && (
                  <Button variant="link" size="sm" className="p-0 h-auto text-xs text-primary mt-1" onClick={() => navigate(`/customers/${customer.id}`)}>
                    View all {customer.name} jobs →
                  </Button>
                )}
              </CardContent>
            </Card>
          )}

          {/* Notes for Techs (dispatcher-set notes, editable by managers) */}
          <Card className={`${job.notes ? "border-amber-200 dark:border-amber-800 bg-amber-50/30 dark:bg-amber-950/10" : ""}`}>
            <CardHeader className="pb-2 pt-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm flex items-center gap-1.5">
                  <AlertCircle className="size-4 text-amber-600" /> Notes for Techs
                </CardTitle>
              </div>
            </CardHeader>
            <CardContent className="pb-4">
              {job.notes ? (
                <p className="text-sm">{job.notes}</p>
              ) : (
                <p className="text-xs text-muted-foreground italic">No dispatcher notes for this job.</p>
              )}
            </CardContent>
          </Card>

          {/* Tech Note (added by tech on the job) */}
          <Card>
            <CardHeader className="pb-2 pt-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm flex items-center gap-1.5">
                  <MessageSquare className="size-4 text-primary" /> Completion Notes
                </CardTitle>
                {!editingTechNote && (
                  <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs" onClick={() => setEditingTechNote(true)}>
                    <Plus className="size-3" /> {techNote ? "Edit" : "Add"}
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="pb-4">
              {editingTechNote ? (
                <div className="space-y-2">
                  <Textarea
                    rows={3}
                    placeholder="Describe work performed, findings, units serviced..."
                    value={techNote}
                    onChange={e => setTechNote(e.target.value)}
                    className="text-sm"
                  />
                  <div className="flex gap-2 justify-end">
                    <Button variant="outline" size="sm" className="text-xs" onClick={() => setEditingTechNote(false)}>Cancel</Button>
                    <Button size="sm" className="gap-1 text-xs" onClick={handleSaveTechNote}>
                      <Save className="size-3" /> Save
                    </Button>
                  </div>
                </div>
              ) : techNote ? (
                <p className="text-sm">{techNote}</p>
              ) : (
                <p className="text-xs text-muted-foreground italic">No completion notes yet. Tap Add to write notes.</p>
              )}
            </CardContent>
          </Card>

          {/* Job Notes (general notes visible to all) */}
          <Card>
            <CardHeader className="pb-2 pt-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm flex items-center gap-1.5">
                  <FileText className="size-4 text-primary" /> Job Notes
                </CardTitle>
                {!editingJobNote && (
                  <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs" onClick={() => setEditingJobNote(true)}>
                    <Plus className="size-3" /> {jobNote ? "Edit" : "Add"}
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="pb-4">
              {editingJobNote ? (
                <div className="space-y-2">
                  <Textarea
                    rows={3}
                    placeholder="Additional job notes, deficiencies, follow-ups needed..."
                    value={jobNote}
                    onChange={e => setJobNote(e.target.value)}
                    className="text-sm"
                  />
                  <div className="flex gap-2 justify-end">
                    <Button variant="outline" size="sm" className="text-xs" onClick={() => setEditingJobNote(false)}>Cancel</Button>
                    <Button size="sm" className="gap-1 text-xs" onClick={handleSaveJobNote}>
                      <Save className="size-3" /> Save
                    </Button>
                  </div>
                </div>
              ) : jobNote ? (
                <p className="text-sm">{jobNote}</p>
              ) : (
                <p className="text-xs text-muted-foreground italic">No job notes available.</p>
              )}
            </CardContent>
          </Card>

          {/* Other jobs at customer — managers only */}
          {isManager && scheduleHistory.length > 0 && (
            <Card>
              <CardHeader className="pb-3 pt-4">
                <CardTitle className="text-sm flex items-center gap-1.5">
                  <History className="size-4 text-primary" /> Other Jobs at This Customer
                  <Badge variant="secondary" className="text-[10px] ml-1">{scheduleHistory.length}</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="pb-4">
                <div className="space-y-2">
                  {scheduleHistory.map(sj => (
                    <div
                      key={sj.id}
                      className="flex items-center justify-between p-2.5 rounded-lg border hover:bg-muted/30 cursor-pointer transition-colors"
                      onClick={() => navigate(`/jobs/${sj.id}`)}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold truncate">{sj.type}</div>
                        <div className="text-[10px] text-muted-foreground">
                          {new Date(sj.scheduledDate).toLocaleDateString("en-US", { month: "short", day: "numeric" })} · {sj.techName}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 ml-2">
                        <Badge variant={sj.status === "completed" ? "default" : "secondary"} className={`text-[9px] ${sj.status === "completed" ? "bg-emerald-600" : ""}`}>
                          {sj.status}
                        </Badge>
                        <ChevronRight className="size-3.5 text-muted-foreground" />
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Previous year history */}
          {prevYearJobs.length > 0 && (
            <Card>
              <CardHeader className="pb-3 pt-4">
                <CardTitle className="text-sm flex items-center gap-1.5">
                  <History className="size-4 text-primary" /> Previous Year History (2025)
                  <Badge variant="secondary" className="text-[10px] ml-1">{prevYearJobs.length}</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="pb-4">
                <div className="space-y-3">
                  {prevYearJobs.map(pj => <PreviousYearJobCard key={pj.id} job={pj} onViewDoc={handleViewDoc} />)}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* MAP TAB */}
      {activeTab === "map" && (
        <Card>
          <CardContent className="p-4 space-y-4">
            <div>
              <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Job Location</div>
              <div className="text-sm font-medium">{job.address}</div>
            </div>
            <div className="aspect-[4/3] rounded-xl bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-900 flex items-center justify-center border overflow-hidden">
              <div className="text-center space-y-3">
                <MapPin className="size-12 text-primary mx-auto" />
                <div>
                  <p className="text-sm font-semibold">{job.client}</p>
                  <p className="text-xs text-muted-foreground">{job.address}</p>
                </div>
                <a href={mapsUrl} target="_blank" rel="noopener noreferrer">
                  <Button className="gap-1.5">
                    <Navigation className="size-4" /> Open in Google Maps
                  </Button>
                </a>
              </div>
            </div>
            <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="block">
              <Button variant="outline" className="w-full gap-2">
                <Navigation className="size-4 text-primary" /> Get Directions
              </Button>
            </a>
          </CardContent>
        </Card>
      )}

      {/* PHOTO TAB */}
      {activeTab === "photo" && (
        <div className="space-y-3">
          <Card>
            <CardHeader className="pb-3 pt-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm flex items-center gap-1.5">
                  <Camera className="size-4 text-primary" /> Documents & Photos
                  {job.documents.length > 0 && <Badge variant="secondary" className="text-[10px] ml-1">{job.documents.length}</Badge>}
                </CardTitle>
                <Button size="sm" variant="outline" className="gap-1.5 text-xs h-7">
                  <Upload className="size-3" /> Upload
                </Button>
              </div>
            </CardHeader>
            <CardContent className="pb-4">
              {job.documents.length > 0 ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  {job.documents.map(doc => <DocumentCard key={doc.id} doc={doc} onView={handleViewDoc} />)}
                </div>
              ) : (
                <div className="text-center py-10 text-muted-foreground">
                  <Camera className="size-10 mx-auto mb-2 opacity-40" />
                  <p className="text-sm font-medium">No documents yet</p>
                  <p className="text-xs">Upload photos or inspection reports</p>
                  <Button variant="outline" className="mt-3 gap-1.5 text-xs">
                    <Camera className="size-3" /> Take Photo
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* SIGN TAB */}
      {activeTab === "sign" && (
        <Card>
          <CardContent className="p-4 space-y-4">
            <div className="text-center py-4">
              <PenLine className="size-10 text-muted-foreground mx-auto mb-2" />
              <div className="text-sm font-medium">Customer Signature</div>
              <div className="text-xs text-muted-foreground mt-1">Customer signs here to confirm work was completed</div>
            </div>
            <div className="aspect-[3/2] rounded-xl border-2 border-dashed border-border flex items-center justify-center bg-muted/20">
              <div className="text-center text-muted-foreground">
                <PenLine className="size-8 mx-auto mb-2 opacity-40" />
                <p className="text-xs">Tap here to capture signature</p>
              </div>
            </div>
            <Button className="w-full gap-2" disabled>
              <Save className="size-4" /> Submit Signature
            </Button>
          </CardContent>
        </Card>
      )}

      {/* ── Status Picker Modal ── */}
      <StatusPickerModal
        current={status}
        open={statusPickerOpen}
        onClose={() => setStatusPickerOpen(false)}
        onSelect={handleStatusSelect}
      />

      {/* ── Document Viewer Dialog ── */}
      <Dialog open={viewDocOpen} onOpenChange={setViewDocOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {viewingDoc?.type === "photo" ? <Image className="size-5 text-blue-500" /> : <FileText className="size-5 text-red-500" />}
              {viewingDoc?.name}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="border rounded-lg bg-muted/30 overflow-hidden">
              {viewingDoc?.type === "photo" ? (
                <div className="aspect-[4/3] flex items-center justify-center bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950/30 dark:to-blue-900/20">
                  <div className="text-center">
                    <Image className="size-16 mx-auto text-blue-400 mb-3" />
                    <p className="text-sm font-medium text-blue-700 dark:text-blue-300">{viewingDoc?.name}</p>
                    <p className="text-xs text-muted-foreground mt-1">Photo preview</p>
                  </div>
                </div>
              ) : (
                <div className="aspect-[3/4] max-h-[400px] flex items-center justify-center bg-gradient-to-br from-red-50 to-orange-50 dark:from-red-950/20 dark:to-orange-950/20">
                  <div className="text-center">
                    <FileText className="size-16 mx-auto text-red-400 mb-3" />
                    <p className="text-sm font-medium text-red-700 dark:text-red-300">{viewingDoc?.name}</p>
                  </div>
                </div>
              )}
            </div>
            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="bg-muted/50 rounded-lg p-3"><div className="text-muted-foreground mb-0.5">Uploaded By</div><div className="font-semibold">{viewingDoc?.uploadedBy}</div></div>
              <div className="bg-muted/50 rounded-lg p-3"><div className="text-muted-foreground mb-0.5">Date</div><div className="font-semibold">{viewingDoc?.uploadedAt}</div></div>
              <div className="bg-muted/50 rounded-lg p-3"><div className="text-muted-foreground mb-0.5">Size</div><div className="font-semibold">{viewingDoc?.size}</div></div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" className="gap-1.5 text-xs" onClick={() => setViewDocOpen(false)}>
                <X className="size-3" /> Close
              </Button>
              <Button className="gap-1.5 text-xs">
                <Download className="size-3" /> Download
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
