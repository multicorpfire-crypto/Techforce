import { useState, useEffect } from "react";
import {
  CalendarOff,
  CheckCircle2,
  XCircle,
  Clock,
  Plus,
  Wrench,
  Plane,
  Stethoscope,
  GraduationCap,
  Truck,
  MoreHorizontal,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/contexts/AuthContext";
import { getEmployees, type ApiEmployee } from "@/lib/api";

type RequestType = "shop-day" | "vacation" | "sick" | "training" | "truck-maintenance" | "other";
type RequestStatus = "pending" | "approved" | "denied";

interface TimeOffRequest {
  id: string;
  techId: string;
  techName: string;
  type: RequestType;
  startDate: string;
  endDate: string;
  reason: string;
  notes: string;
  status: RequestStatus;
  submittedAt: string;
  reviewedBy?: string;
  reviewNote?: string;
}

const STORAGE_KEY = "tfpro_timeoff_requests";

const INITIAL_REQUESTS: TimeOffRequest[] = [
  { id: "TOR-001", techId: "3", techName: "Marcus Taylor", type: "shop-day", startDate: "2026-06-16", endDate: "2026-06-16", reason: "Recharging Extinguishers", notes: "Need to restock truck", status: "pending", submittedAt: "2026-06-10T08:00:00Z" },
  { id: "TOR-002", techId: "4", techName: "James Rodriguez", type: "shop-day", startDate: "2026-06-17", endDate: "2026-06-18", reason: "Inventory & Stocking", notes: "", status: "pending", submittedAt: "2026-06-10T09:30:00Z" },
  { id: "TOR-003", techId: "2", techName: "Derek Williams", type: "training", startDate: "2026-06-20", endDate: "2026-06-21", reason: "NICET Level III Recertification", notes: "Required every 3 years", status: "approved", submittedAt: "2026-06-08T14:00:00Z", reviewedBy: "Admin", reviewNote: "Approved — important cert maintenance" },
  { id: "TOR-004", techId: "5", techName: "Kevin Park", type: "vacation", startDate: "2026-07-04", endDate: "2026-07-06", reason: "Independence Day weekend", notes: "", status: "approved", submittedAt: "2026-06-05T10:00:00Z", reviewedBy: "Admin", reviewNote: "" },
  { id: "TOR-005", techId: "1", techName: "Sarah Johnson", type: "sick", startDate: "2026-06-12", endDate: "2026-06-12", reason: "Sick leave", notes: "", status: "denied", submittedAt: "2026-06-12T06:30:00Z", reviewedBy: "Admin", reviewNote: "Insufficient notice — please reschedule if possible" },
];

function loadRequests(): TimeOffRequest[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as TimeOffRequest[]) : INITIAL_REQUESTS;
  } catch { return INITIAL_REQUESTS; }
}

function saveRequests(r: TimeOffRequest[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(r));
}

const TYPE_CONFIG: Record<RequestType, { label: string; icon: React.ComponentType<{ className?: string }> }> = {
  "shop-day": { label: "Shop Day", icon: Wrench },
  "vacation": { label: "Vacation", icon: Plane },
  "sick": { label: "Sick Leave", icon: Stethoscope },
  "training": { label: "Training / Cert", icon: GraduationCap },
  "truck-maintenance": { label: "Truck Maintenance", icon: Truck },
  "other": { label: "Other", icon: MoreHorizontal },
};

const STATUS_COLOR: Record<RequestStatus, string> = {
  pending: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
  approved: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
  denied: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
};

export function TimeOffPage() {
  const { user } = useAuth();
  const isManager = user?.role === "manager";
  const [requests, setRequests] = useState<TimeOffRequest[]>(loadRequests);
  const [tab, setTab] = useState<"all" | RequestStatus>("all");
  const [submitOpen, setSubmitOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewing, setReviewing] = useState<TimeOffRequest | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [apiEmployees, setApiEmployees] = useState<ApiEmployee[]>([]);

  useEffect(() => {
    getEmployees().then(setApiEmployees).catch(() => {});
  }, []);

  // New request form state
  const [form, setForm] = useState({
    type: "shop-day" as RequestType,
    startDate: "",
    endDate: "",
    reason: "",
    notes: "",
  });

  function persist(updated: TimeOffRequest[]) {
    setRequests(updated);
    saveRequests(updated);
  }

  function submitRequest() {
    if (!form.startDate || !form.reason) return;
    const tech = isManager
      ? apiEmployees[0]
      : apiEmployees.find(e => String(e.id) === user?.id) ?? apiEmployees[0];
    if (!tech) return;
    const req: TimeOffRequest = {
      id: `TOR-${Date.now()}`,
      techId: String(tech.id),
      techName: tech.name,
      type: form.type,
      startDate: form.startDate,
      endDate: form.endDate || form.startDate,
      reason: form.reason,
      notes: form.notes,
      status: "pending",
      submittedAt: new Date().toISOString(),
    };
    persist([req, ...requests]);
    setSubmitOpen(false);
    setForm({ type: "shop-day", startDate: "", endDate: "", reason: "", notes: "" });
  }

  function review(req: TimeOffRequest, decision: RequestStatus) {
    const updated = requests.map(r =>
      r.id === req.id ? { ...r, status: decision, reviewedBy: user?.name ?? "Admin", reviewNote } : r
    );
    persist(updated);
    setReviewOpen(false);
    setReviewing(null);
    setReviewNote("");
  }

  const myRequests = isManager ? requests : requests.filter(r => r.techId === user?.id);
  const displayed = tab === "all" ? myRequests : myRequests.filter(r => r.status === tab);

  const pending = isManager ? requests.filter(r => r.status === "pending") : [];

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
            <CalendarOff className="size-6 text-primary shrink-0" />
            {isManager ? "Time-Off & Shop Day Requests" : "My Requests"}
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {isManager
              ? `${pending.length} pending approval · ${requests.length} total requests`
              : "Submit shop day, vacation, training, and leave requests"}
          </p>
        </div>
        <Button className="gap-1.5 self-start sm:self-auto" onClick={() => setSubmitOpen(true)}>
          <Plus className="size-4" /> New Request
        </Button>
      </div>

      {/* Pending count alert for manager */}
      {isManager && pending.length > 0 && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/80 dark:bg-amber-950/20 p-4 flex items-center gap-3">
          <Clock className="size-5 text-amber-600 shrink-0" />
          <div className="flex-1">
            <p className="text-sm font-semibold text-amber-700 dark:text-amber-400">
              {pending.length} request{pending.length !== 1 ? "s" : ""} pending your review
            </p>
            <p className="text-xs text-amber-600/80 mt-0.5">Review and approve or deny below</p>
          </div>
        </div>
      )}

      {/* Filter tabs */}
      <div className="flex items-center gap-3">
        <Tabs value={tab} onValueChange={v => setTab(v as typeof tab)}>
          <TabsList>
            <TabsTrigger value="all">All ({myRequests.length})</TabsTrigger>
            <TabsTrigger value="pending">Pending ({myRequests.filter(r => r.status === "pending").length})</TabsTrigger>
            <TabsTrigger value="approved">Approved ({myRequests.filter(r => r.status === "approved").length})</TabsTrigger>
            <TabsTrigger value="denied">Denied ({myRequests.filter(r => r.status === "denied").length})</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Request List */}
      {displayed.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <CalendarOff className="size-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">No {tab === "all" ? "" : tab} requests found.</p>
            <Button variant="link" size="sm" className="mt-2" onClick={() => setSubmitOpen(true)}>Submit a request →</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {displayed.map(req => {
            const TypeIcon = TYPE_CONFIG[req.type]?.icon ?? MoreHorizontal;
            return (
              <Card key={req.id} className="overflow-hidden">
                <CardContent className="p-4">
                  <div className="flex items-start gap-4">
                    <div className="size-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
                      <TypeIcon className="size-5 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <div>
                          <div className="font-semibold text-sm">{TYPE_CONFIG[req.type]?.label ?? req.type}</div>
                          {isManager && (
                            <div className="text-xs text-muted-foreground mt-0.5">{req.techName}</div>
                          )}
                        </div>
                        <Badge className={`text-[10px] ${STATUS_COLOR[req.status]}`} variant="secondary">
                          {req.status === "approved" && <CheckCircle2 className="size-3 mr-1" />}
                          {req.status === "denied" && <XCircle className="size-3 mr-1" />}
                          {req.status === "pending" && <Clock className="size-3 mr-1" />}
                          {req.status.charAt(0).toUpperCase() + req.status.slice(1)}
                        </Badge>
                      </div>

                      <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground flex-wrap">
                        <span>
                          {req.startDate}{req.endDate !== req.startDate ? ` – ${req.endDate}` : ""}
                        </span>
                        <span>Submitted {new Date(req.submittedAt).toLocaleDateString()}</span>
                        {req.reviewedBy && <span>Reviewed by {req.reviewedBy}</span>}
                      </div>

                      <p className="text-sm mt-2">{req.reason}</p>
                      {req.notes && <p className="text-xs text-muted-foreground mt-1 italic">"{req.notes}"</p>}
                      {req.reviewNote && (
                        <p className="text-xs mt-1.5 rounded bg-muted/50 px-2 py-1">
                          <span className="font-medium">Manager note:</span> {req.reviewNote}
                        </p>
                      )}

                      {isManager && req.status === "pending" && (
                        <div className="flex gap-2 mt-3">
                          <Button
                            size="sm"
                            className="gap-1.5 text-xs bg-emerald-600 hover:bg-emerald-700"
                            onClick={() => { setReviewing(req); setReviewNote(""); setReviewOpen(true); }}
                          >
                            <CheckCircle2 className="size-3.5" /> Review
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="gap-1.5 text-xs text-emerald-600"
                            onClick={() => review(req, "approved")}
                          >
                            Quick Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="gap-1.5 text-xs text-red-600"
                            onClick={() => review(req, "denied")}
                          >
                            Quick Deny
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Submit Request Dialog */}
      <Dialog open={submitOpen} onOpenChange={setSubmitOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="size-5 text-primary" />
              Submit Request
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-xs">Request Type</Label>
              <Select value={form.type} onValueChange={v => setForm(f => ({ ...f, type: v as RequestType }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(TYPE_CONFIG).map(([k, v]) => (
                    <SelectItem key={k} value={k}>{v.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Start Date *</Label>
                <Input
                  type="date"
                  value={form.startDate}
                  onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))}
                />
              </div>
              <div>
                <Label className="text-xs">End Date</Label>
                <Input
                  type="date"
                  value={form.endDate}
                  onChange={e => setForm(f => ({ ...f, endDate: e.target.value }))}
                />
              </div>
            </div>
            <div>
              <Label className="text-xs">Reason *</Label>
              <Input
                placeholder="Brief reason for this request"
                value={form.reason}
                onChange={e => setForm(f => ({ ...f, reason: e.target.value }))}
              />
            </div>
            <div>
              <Label className="text-xs">Additional Notes</Label>
              <Textarea
                placeholder="Any additional details (optional)"
                rows={2}
                value={form.notes}
                onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setSubmitOpen(false)}>Cancel</Button>
              <Button
                disabled={!form.startDate || !form.reason}
                onClick={submitRequest}
              >
                Submit Request
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Review Dialog */}
      <Dialog open={reviewOpen} onOpenChange={setReviewOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Review Request — {reviewing?.techName}</DialogTitle>
          </DialogHeader>
          {reviewing && (
            <div className="space-y-4">
              <div className="rounded-lg border bg-muted/30 p-3 text-sm space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Type</span>
                  <span className="font-medium">{TYPE_CONFIG[reviewing.type]?.label}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Dates</span>
                  <span className="font-medium">{reviewing.startDate}{reviewing.endDate !== reviewing.startDate ? ` – ${reviewing.endDate}` : ""}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Reason</span>
                  <span className="font-medium text-right max-w-[60%]">{reviewing.reason}</span>
                </div>
              </div>
              <div>
                <Label className="text-xs">Review Note (optional)</Label>
                <Textarea
                  placeholder="Add a note for the employee..."
                  rows={2}
                  value={reviewNote}
                  onChange={e => setReviewNote(e.target.value)}
                />
              </div>
              <div className="flex gap-2 pt-2">
                <Button variant="outline" className="flex-1" onClick={() => setReviewOpen(false)}>Cancel</Button>
                <Button
                  variant="destructive"
                  className="flex-1"
                  onClick={() => review(reviewing, "denied")}
                >
                  <XCircle className="size-3.5 mr-1.5" /> Deny
                </Button>
                <Button
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700"
                  onClick={() => review(reviewing, "approved")}
                >
                  <CheckCircle2 className="size-3.5 mr-1.5" /> Approve
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
