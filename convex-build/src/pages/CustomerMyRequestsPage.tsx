import { useState, useMemo } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ClipboardList,
  FileText,
  Flame,
  MapPin,
  MessageSquare,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  X,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

// ─── Constants ─────────────────────────────────────────────────────────────────

const SERVICE_TYPES = [
  "Sprinkler Inspection",
  "Suppression Inspection",
  "Extinguisher Inspection",
  "Fire Alarm Inspection",
  "Kitchen Hood Inspection",
  "Emergency Service",
  "Consultation / Site Visit",
  "Repair",
  "Other",
];

const URGENCY_CONFIG: Record<string, { label: string; badge: string; dot: string }> = {
  normal:    { label: "Standard",   badge: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",   dot: "bg-slate-400" },
  urgent:    { label: "Urgent",     badge: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300", dot: "bg-amber-500" },
  emergency: { label: "Emergency",  badge: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",         dot: "bg-red-500" },
};

const STATUS_STEPS = [
  { key: "pending",   label: "Submitted",    icon: Send },
  { key: "in-review", label: "Under Review", icon: Sparkles },
  { key: "scheduled", label: "Scheduled",    icon: Calendar },
  { key: "completed", label: "Completed",    icon: CheckCircle2 },
];

const STATUS_CONFIG: Record<string, { label: string; badge: string; stepIndex: number }> = {
  pending:   { label: "Submitted",    badge: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",       stepIndex: 0 },
  "in-review": { label: "Under Review", badge: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300", stepIndex: 1 },
  scheduled: { label: "Scheduled",    badge: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300", stepIndex: 2 },
  completed: { label: "Completed",    badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300", stepIndex: 3 },
  declined:  { label: "Declined",     badge: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",           stepIndex: -1 },
  cancelled: { label: "Cancelled",    badge: "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400",          stepIndex: -1 },
};

// ─── Helpers ────────────────────────────────────────────────────────────────────

function fmtDate(d: string) {
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function timeAgo(ts: number) {
  const diff = Date.now() - ts;
  const m = Math.floor(diff / 60000);
  if (m < 1) return "Just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return fmtDate(new Date(ts).toISOString().slice(0, 10));
}

// ─── Progress Stepper ───────────────────────────────────────────────────────────

function ProgressStepper({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status];
  const currentStep = cfg?.stepIndex ?? -1;
  const isTerminal = status === "declined" || status === "cancelled";

  if (isTerminal) return null;

  return (
    <div className="flex items-center gap-0 mt-3">
      {STATUS_STEPS.map((step, i) => {
        const done = currentStep > i;
        const active = currentStep === i;
        const Icon = step.icon;
        return (
          <div key={step.key} className="flex items-center flex-1 last:flex-none">
            <div className="flex flex-col items-center gap-1">
              <div
                className={cn(
                  "size-7 rounded-full flex items-center justify-center transition-colors",
                  done
                    ? "bg-emerald-500 text-white"
                    : active
                      ? "bg-red-600 text-white ring-2 ring-red-300 dark:ring-red-800"
                      : "bg-gray-100 text-gray-400 dark:bg-gray-800 dark:text-gray-600"
                )}
              >
                <Icon className="size-3.5" />
              </div>
              <span className={cn(
                "text-[10px] font-medium whitespace-nowrap",
                done ? "text-emerald-600 dark:text-emerald-400"
                  : active ? "text-red-600 dark:text-red-400"
                  : "text-gray-400 dark:text-gray-600"
              )}>
                {step.label}
              </span>
            </div>
            {i < STATUS_STEPS.length - 1 && (
              <div className={cn(
                "flex-1 h-0.5 mx-1 mb-4 rounded-full",
                done ? "bg-emerald-400 dark:bg-emerald-600" : "bg-gray-200 dark:bg-gray-700"
              )} />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── Request Card ───────────────────────────────────────────────────────────────

function RequestCard({
  req,
  onCancel,
}: {
  req: any;
  onCancel?: (id: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const statusCfg = STATUS_CONFIG[req.status] ?? { label: req.status, badge: "bg-gray-100 text-gray-600", stepIndex: -1 };
  const urgencyCfg = URGENCY_CONFIG[req.urgency] ?? URGENCY_CONFIG.normal;
  const isActive = !["completed", "declined", "cancelled"].includes(req.status);
  const isCompleted = req.status === "completed";
  const isDeclined = req.status === "declined";

  return (
    <Card className={cn(
      "border transition-shadow hover:shadow-md dark:bg-gray-900/50",
      isDeclined && "opacity-70",
    )}>
      <CardContent className="p-4">
        {/* Top row */}
        <div className="flex items-start gap-3">
          <div className={cn(
            "size-9 rounded-lg flex items-center justify-center shrink-0",
            isCompleted ? "bg-emerald-50 dark:bg-emerald-900/20"
              : isDeclined ? "bg-gray-50 dark:bg-gray-800"
              : "bg-red-50 dark:bg-red-900/20"
          )}>
            <Flame className={cn(
              "size-4",
              isCompleted ? "text-emerald-600 dark:text-emerald-400"
                : isDeclined ? "text-gray-400"
                : "text-red-600"
            )} />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-0.5">
              <span className="font-semibold text-sm truncate">{req.serviceType}</span>
              <Badge className={cn("text-[10px] px-1.5 py-0 h-4 border-0 font-medium", statusCfg.badge)}>
                {statusCfg.label}
              </Badge>
              <Badge className={cn("text-[10px] px-1.5 py-0 h-4 border-0 font-medium", urgencyCfg.badge)}>
                {urgencyCfg.label}
              </Badge>
            </div>
            <p className="text-xs text-gray-400 dark:text-gray-500">
              Submitted {timeAgo(req._creationTime)}
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {isActive && onCancel && (
              <button
                onClick={() => onCancel(req._id)}
                className="text-gray-400 hover:text-red-500 transition-colors p-1 rounded"
                title="Cancel request"
              >
                <XCircle className="size-4" />
              </button>
            )}
            <button
              onClick={() => setExpanded(!expanded)}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors p-1 rounded"
            >
              {expanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
            </button>
          </div>
        </div>

        {/* Progress stepper for active requests */}
        {isActive && <ProgressStepper status={req.status} />}

        {/* Declined / completed quick info */}
        {isDeclined && (
          <div className="mt-2 flex items-center gap-1.5 text-xs text-red-500 dark:text-red-400">
            <XCircle className="size-3.5" /> Request was declined
            {req.managerNote && <span className="text-gray-500 dark:text-gray-400">— {req.managerNote}</span>}
          </div>
        )}
        {isCompleted && (
          <div className="mt-2 flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="size-3.5" /> Service completed
          </div>
        )}

        {/* Expanded details */}
        {expanded && (
          <div className="mt-3 pt-3 border-t border-gray-100 dark:border-gray-800 space-y-2">
            {req.locationName && (
              <div className="flex items-start gap-2 text-sm">
                <MapPin className="size-3.5 mt-0.5 text-gray-400 shrink-0" />
                <span className="text-gray-600 dark:text-gray-300">{req.locationName}</span>
              </div>
            )}
            {req.preferredDate && (
              <div className="flex items-start gap-2 text-sm">
                <Calendar className="size-3.5 mt-0.5 text-gray-400 shrink-0" />
                <span className="text-gray-600 dark:text-gray-300">
                  Preferred date: <span className="font-medium">{fmtDate(req.preferredDate)}</span>
                </span>
              </div>
            )}
            {req.description && (
              <div className="flex items-start gap-2 text-sm">
                <FileText className="size-3.5 mt-0.5 text-gray-400 shrink-0" />
                <span className="text-gray-600 dark:text-gray-300">{req.description}</span>
              </div>
            )}
            {req.managerNote && !isDeclined && (
              <div className="flex items-start gap-2 text-sm p-2.5 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-900/40">
                <MessageSquare className="size-3.5 mt-0.5 text-blue-500 shrink-0" />
                <div>
                  <p className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 mb-0.5">Note from Multicorp</p>
                  <p className="text-blue-700 dark:text-blue-300">{req.managerNote}</p>
                </div>
              </div>
            )}
            {req.status === "scheduled" && req.fulfilledJobId && (
              <div className="flex items-start gap-2 text-sm p-2.5 rounded-lg bg-purple-50 dark:bg-purple-900/20 border border-purple-100 dark:border-purple-900/40">
                <ShieldCheck className="size-3.5 mt-0.5 text-purple-500 shrink-0" />
                <span className="text-purple-700 dark:text-purple-300 font-medium">A service visit has been scheduled — check "My Jobs" for the date and details.</span>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ─── New Request Form ────────────────────────────────────────────────────────────

function NewRequestForm({
  customerId,
  organizationId,
  onClose,
}: {
  customerId: Id<"customers">;
  organizationId?: string;
  onClose: () => void;
}) {
  const createRequest = useMutation(api.serviceRequests.create);
  const [serviceType, setServiceType] = useState("");
  const [urgency, setUrgency] = useState("normal");
  const [locationName, setLocationName] = useState("");
  const [preferredDate, setPreferredDate] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!serviceType) { toast.error("Please select a service type"); return; }
    setSubmitting(true);
    try {
      await createRequest({
        customerId,
        serviceType,
        urgency,
        locationName: locationName.trim() || undefined,
        preferredDate: preferredDate || undefined,
        description: description.trim() || undefined,
        organizationId: organizationId as any,
      });
      toast.success("Service request submitted! We'll be in touch shortly.");
      onClose();
    } catch (err: any) {
      toast.error(err.message ?? "Failed to submit request");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="svc">Service Type <span className="text-red-500">*</span></Label>
          <Select value={serviceType} onValueChange={setServiceType}>
            <SelectTrigger id="svc">
              <SelectValue placeholder="Select service…" />
            </SelectTrigger>
            <SelectContent>
              {SERVICE_TYPES.map((s) => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="urgency">Priority</Label>
          <Select value={urgency} onValueChange={setUrgency}>
            <SelectTrigger id="urgency">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="normal">Standard — schedule at next availability</SelectItem>
              <SelectItem value="urgent">Urgent — within the next 1–2 weeks</SelectItem>
              <SelectItem value="emergency">Emergency — immediate response needed</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="location">Location / Facility</Label>
          <Input
            id="location"
            placeholder="e.g. Main building, Warehouse B…"
            value={locationName}
            onChange={(e) => setLocationName(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="date">Preferred Date</Label>
          <Input
            id="date"
            type="date"
            value={preferredDate}
            min={new Date().toISOString().slice(0, 10)}
            onChange={(e) => setPreferredDate(e.target.value)}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="desc">Additional Details</Label>
        <Textarea
          id="desc"
          placeholder="Describe the service needed, any access requirements, or other notes for our team…"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="resize-none"
        />
      </div>

      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
          Cancel
        </Button>
        <Button type="submit" disabled={submitting || !serviceType} className="bg-red-600 hover:bg-red-700 text-white">
          {submitting ? "Submitting…" : "Submit Request"}
        </Button>
      </div>
    </form>
  );
}

// ─── Main Page ──────────────────────────────────────────────────────────────────

export function CustomerMyRequestsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [showForm, setShowForm] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("active");

  const customerId = user?.id as Id<"customers"> | undefined;
  const rawRequests = useQuery(
    api.serviceRequests.list,
    customerId ? { customerId } : "skip"
  );

  const cancelRequest = useMutation(api.serviceRequests.cancel);

  const requests = useMemo(() => {
    if (!rawRequests) return [];
    const q = search.toLowerCase();
    return q
      ? rawRequests.filter((r: any) =>
          r.serviceType.toLowerCase().includes(q) ||
          (r.locationName ?? "").toLowerCase().includes(q) ||
          (r.description ?? "").toLowerCase().includes(q)
        )
      : rawRequests;
  }, [rawRequests, search]);

  const activeRequests = useMemo(
    () => requests.filter((r: any) => !["completed", "declined", "cancelled"].includes(r.status))
      .sort((a: any, b: any) => b._creationTime - a._creationTime),
    [requests]
  );
  const historyRequests = useMemo(
    () => requests.filter((r: any) => ["completed", "declined", "cancelled"].includes(r.status))
      .sort((a: any, b: any) => b._creationTime - a._creationTime),
    [requests]
  );

  // Stats
  const total = rawRequests?.length ?? 0;
  const pending = rawRequests?.filter((r: any) => r.status === "pending").length ?? 0;
  const scheduled = rawRequests?.filter((r: any) => r.status === "scheduled").length ?? 0;
  const completed = rawRequests?.filter((r: any) => r.status === "completed").length ?? 0;

  async function handleCancel(id: string) {
    try {
      await cancelRequest({ id: id as Id<"serviceRequests"> });
      toast.success("Request cancelled");
    } catch (err: any) {
      toast.error(err.message ?? "Failed to cancel request");
    } finally {
      setCancelTarget(null);
    }
  }

  if (!user || user.role !== "customer") {
    return (
      <div className="p-8 text-center text-gray-500">
        This page is only available for customers.
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 max-w-4xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate("/customer-portal")}
          className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500"
        >
          <ArrowLeft className="size-4" />
        </button>
        <div className="flex-1">
          <h1 className="text-xl font-bold text-gray-900 dark:text-gray-100">Service Requests</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Request fire protection services and track their progress
          </p>
        </div>
        <Button
          onClick={() => setShowForm(true)}
          className="bg-red-600 hover:bg-red-700 text-white gap-1.5"
          size="sm"
        >
          <Plus className="size-4" /> New Request
        </Button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Total",     value: total,     color: "text-gray-700 dark:text-gray-200",    bg: "bg-gray-50 dark:bg-gray-900/50" },
          { label: "Pending",   value: pending,   color: "text-blue-700 dark:text-blue-400",    bg: "bg-blue-50 dark:bg-blue-900/20" },
          { label: "Scheduled", value: scheduled, color: "text-purple-700 dark:text-purple-400", bg: "bg-purple-50 dark:bg-purple-900/20" },
          { label: "Completed", value: completed, color: "text-emerald-700 dark:text-emerald-400", bg: "bg-emerald-50 dark:bg-emerald-900/20" },
        ].map(({ label, value, color, bg }) => (
          <div key={label} className={cn("rounded-xl p-3.5 border border-gray-100 dark:border-gray-800", bg)}>
            <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">{label}</p>
            <p className={cn("text-2xl font-bold mt-0.5", color)}>
              {rawRequests === undefined ? "—" : value}
            </p>
          </div>
        ))}
      </div>

      {/* New request form */}
      {showForm && customerId && (
        <Card className="border-red-200 dark:border-red-900/40 bg-red-50/30 dark:bg-red-900/10">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base">New Service Request</CardTitle>
                <CardDescription>Fill in the details and we'll get back to you to confirm a date.</CardDescription>
              </div>
              <button onClick={() => setShowForm(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                <X className="size-4" />
              </button>
            </div>
          </CardHeader>
          <CardContent>
            <NewRequestForm customerId={customerId} organizationId={user?.organizationId} onClose={() => setShowForm(false)} />
          </CardContent>
        </Card>
      )}

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-gray-400" />
        <Input
          placeholder="Search requests…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid grid-cols-2 w-full sm:w-72">
          <TabsTrigger value="active" className="gap-1.5">
            <Clock className="size-3.5" />
            Active
            {activeRequests.length > 0 && (
              <span className="ml-0.5 bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300 text-[10px] font-bold px-1.5 rounded-full">
                {activeRequests.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="history" className="gap-1.5">
            <ClipboardList className="size-3.5" />
            History
            {historyRequests.length > 0 && (
              <span className="ml-0.5 bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400 text-[10px] font-bold px-1.5 rounded-full">
                {historyRequests.length}
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        {/* Active tab */}
        <TabsContent value="active" className="mt-4 space-y-3">
          {rawRequests === undefined ? (
            <div className="space-y-3">
              {[1, 2].map((i) => (
                <div key={i} className="h-28 rounded-xl bg-gray-100 dark:bg-gray-800/50 animate-pulse" />
              ))}
            </div>
          ) : activeRequests.length === 0 ? (
            <div className="text-center py-14 text-gray-400 dark:text-gray-600">
              <ClipboardList className="size-10 mx-auto mb-3 opacity-30" />
              <p className="font-medium text-gray-500 dark:text-gray-400">No active requests</p>
              <p className="text-sm mt-1">
                {search ? "No requests match your search." : "Click \"New Request\" to submit a service request."}
              </p>
              {!search && (
                <Button
                  size="sm"
                  className="mt-4 bg-red-600 hover:bg-red-700 text-white gap-1.5"
                  onClick={() => setShowForm(true)}
                >
                  <Plus className="size-3.5" /> Submit a Request
                </Button>
              )}
            </div>
          ) : (
            activeRequests.map((req: any) => (
              <RequestCard
                key={req._id}
                req={req}
                onCancel={(id) => setCancelTarget(id)}
              />
            ))
          )}
        </TabsContent>

        {/* History tab */}
        <TabsContent value="history" className="mt-4 space-y-3">
          {rawRequests === undefined ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-20 rounded-xl bg-gray-100 dark:bg-gray-800/50 animate-pulse" />
              ))}
            </div>
          ) : historyRequests.length === 0 ? (
            <div className="text-center py-14 text-gray-400 dark:text-gray-600">
              <ClipboardList className="size-10 mx-auto mb-3 opacity-30" />
              <p className="font-medium text-gray-500 dark:text-gray-400">No history yet</p>
              <p className="text-sm mt-1">Completed and declined requests will appear here.</p>
            </div>
          ) : (
            historyRequests.map((req: any) => (
              <RequestCard key={req._id} req={req} />
            ))
          )}
        </TabsContent>
      </Tabs>

      {/* Cancel confirm dialog */}
      <Dialog open={!!cancelTarget} onOpenChange={() => setCancelTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertCircle className="size-5 text-amber-500" />
              Cancel Request?
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Are you sure you want to cancel this service request? This action cannot be undone.
          </p>
          <div className="flex justify-end gap-2 mt-2">
            <Button variant="outline" onClick={() => setCancelTarget(null)}>Keep It</Button>
            <Button
              variant="destructive"
              onClick={() => cancelTarget && handleCancel(cancelTarget)}
            >
              Yes, Cancel
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
