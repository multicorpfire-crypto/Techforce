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
import { employees } from "@/lib/mockData";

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
      ? employees[0]
      : employees.find(e => e.id === user?.id) ?? employees[0];
    const req: TimeOffRequest = {
      id: `TOR-${Date.now()}`,
      techId: tech.id,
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
        <Button size="sm" className="gap-1.5 self-start sm:self-auto" onClick={() => setSubmitOpen(true)}>
          <Plus className="size-3.5" /> New Request
        </Button>
      </div>

      {/* Pending banner (manager only) */}
      {isManager && pending.length > 0 && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Clock className="size-5 text-amber-600 shrink-0" />
            <div>
              <div className="font-semibold text-amber-700 dark:text-amber-300">{pending.length} request{pending.length !== 1 ? "s" : ""} waiting for your approval</div>
              <div className="text-sm text-amber-600 dark:text-amber-400">
                {pending.map(r => r.techName).join(", ")}
              </div>
            </div>
          </div>
          <Button size="sm" variant="outline" className="border-amber-500/50 text-amber-700 dark:text-amber-300 shrink-0" onClick={() => setTab("pending")}>
            Review Now →
          </Button>
        </div>
      )}

      {/* Employee stats (manager only) */}
      {isManager && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {employees.map(emp => {
            const empReqs = requests.filter(r => r.techId === emp.id);
            const shopUsed = empReqs.filter(r => r.type === "shop-day" && r.status === "approved").length;
            return (
              <Card key={emp.id} className="text-center">
                <CardContent className="pt-3 pb-3">
                  <div className="size-9 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary text-sm mx-auto mb-2">
                    {emp.avatar}
                  </div>
                  <div className="text-xs font-medium leading-tight">{emp.name.split(" ")[0]}</div>
                  <div className="text-[10px] text-muted-foreground mt-1">
                    Shop: {emp.shopDaysUsed}/{emp.shopDaysAllowed}
                  </div>
                  {empReqs.filter(r => r.status === "pending").length > 0 && (
                    <Badge variant="destructive" className="text-[9px] mt-1 px-1.5 py-0">
                      {empReqs.filter(r => r.status === "pending").length} pending
                    </Badge>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Filter tabs */}
      <Tabs value={tab} onValueChange={v => setTab(v as typeof tab)}>
        <TabsList>
          <TabsTrigger value="all">All ({myRequests.length})</TabsTrigger>
          <TabsTrigger value="pending">Pending ({myRequests.filter(r => r.status === "pending").length})</TabsTrigger>
          <TabsTrigger value="approved">Approved ({myRequests.filter(r => r.status === "approved").length})</TabsTrigger>
          <TabsTrigger value="denied">Denied ({myRequests.filter(r => r.status === "denied").length})</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Requests list */}
      <div className="space-y-3">
        {displayed.length === 0 && (
          <Card>
            <CardContent className="py-12 text-center">
              <CalendarOff className="size-10 text-muted-foreground mx-auto mb-3" />
              <div className="text-muted-foreground text-sm">No requests found.</div>
            </CardContent>
          </Card>
        )}
        {displayed.map(req => {
          const TypeIcon = TYPE_CONFIG[req.type].icon;
          const multiDay = req.startDate !== req.endDate;
          return (
            <Card key={req.id} className={req.status === "pending" ? "border-amber-500/30" : ""}>
              <CardContent className="p-4">
                <div className="flex items-start gap-4">
                  <div className="size-10 rounded-lg bg-muted/50 flex items-center justify-center shrink-0">
                    <TypeIcon className="size-5 text-muted-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-sm">{req.techName}</span>
                          <Badge variant="secondary" className={`text-[10px] ${STATUS_COLOR[req.status]}`}>{req.status}</Badge>
                          <Badge variant="outline" className="text-[10px]">{TYPE_CONFIG[req.type].label}</Badge>
                        </div>
                        <div className="text-sm text-muted-foreground mt-0.5">
                          {req.startDate}{multiDay ? ` → ${req.endDate}` : ""}
                        </div>
                      </div>
                      {isManager && req.status === "pending" && (
                        <div className="flex gap-2 shrink-0">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 gap-1 text-red-600 border-red-200 hover:bg-red-50 dark:hover:bg-red-900/20"
                            onClick={() => { setReviewing(req); setReviewNote(""); setReviewOpen(true); }}
                          >
                            <XCircle className="size-3.5" /> Deny
                          </Button>
                          <Button
                            size="sm"
                            className="h-8 gap-1 bg-emerald-600 hover:bg-emerald-700"
                            onClick={() => { const updated = requests.map(r => r.id === req.id ? { ...r, status: "approved" as RequestStatus, reviewedBy: user?.name ?? "Admin", reviewNote: "" } : r); persist(updated); }}
                          >
                            <CheckCircle2 className="size-3.5" /> Approve
                          </Button>
                        </div>
                      )}
                    </div>
                    <div className="mt-2 text-xs text-foreground/80">{req.reason}</div>
                    {req.notes && <div className="text-xs text-muted-foreground mt-0.5">{req.notes}</div>}
                    {req.reviewNote && (
                      <div className="mt-2 text-xs text-muted-foreground bg-muted/40 rounded px-2 py-1">
                        <span className="font-medium">{req.reviewedBy}:</span> {req.reviewNote || "—"}
                      </div>
                    )}
                    <div className="text-[10px] text-muted-foreground mt-2">
                      Submitted {new Date(req.submittedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Submit dialog */}
      <Dialog open={submitOpen} onOpenChange={setSubmitOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="size-5 text-primary" /> New Request
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {isManager && (
              <div>
                <Label className="text-xs">Submit on behalf of</Label>
                <Select>
                  <SelectTrigger><SelectValue placeholder="Select employee…" /></SelectTrigger>
                  <SelectContent>
                    {employees.map(e => <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div>
              <Label className="text-xs">Request Type</Label>
              <Select value={form.type} onValueChange={v => setForm(f => ({ ...f, type: v as RequestType }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(TYPE_CONFIG) as RequestType[]).map(k => (
                    <SelectItem key={k} value={k}>{TYPE_CONFIG[k].label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Start Date</Label>
                <Input type="date" value={form.startDate} onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))} />
              </div>
              <div>
                <Label className="text-xs">End Date</Label>
                <Input type="date" value={form.endDate} onChange={e => setForm(f => ({ ...f, endDate: e.target.value }))} placeholder="Same as start" />
              </div>
            </div>
            <div>
              <Label className="text-xs">Reason *</Label>
              <Input placeholder="Brief reason for request" value={form.reason} onChange={e => setForm(f => ({ ...f, reason: e.target.value }))} />
            </div>
            <div>
              <Label className="text-xs">Additional Notes</Label>
              <Textarea placeholder="Any extra details…" rows={2} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setSubmitOpen(false)}>Cancel</Button>
              <Button disabled={!form.startDate || !form.reason} onClick={submitRequest}>Submit Request</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Deny with note dialog */}
      <Dialog open={reviewOpen} onOpenChange={setReviewOpen}>
        {reviewing && (
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-red-600">
                <XCircle className="size-5" /> Deny Request — {reviewing.techName}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="rounded-xl border border-border p-3 space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Type</span><span>{TYPE_CONFIG[reviewing.type].label}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Dates</span><span>{reviewing.startDate}{reviewing.startDate !== reviewing.endDate ? ` → ${reviewing.endDate}` : ""}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Reason</span><span>{reviewing.reason}</span></div>
              </div>
              <div>
                <Label className="text-xs">Denial note (optional)</Label>
                <Textarea placeholder="Explain why this was denied…" rows={2} value={reviewNote} onChange={e => setReviewNote(e.target.value)} />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setReviewOpen(false)}>Cancel</Button>
                <Button variant="destructive" onClick={() => review(reviewing, "denied")}>Confirm Denial</Button>
              </div>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
