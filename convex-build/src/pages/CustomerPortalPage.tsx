import { serviceTypeLabel, cn } from "@/lib/utils";
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { downloadDocument } from "@/lib/docDownload";
import { toast } from "sonner";
import {
  ArrowLeft,
  Building2,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  Download,
  FileText,
  FileUp,
  History,
  Mail,
  MapPin,
  MessageSquare,
  Paperclip,
  Phone,
  Plus,
  Receipt,
  Reply,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
  countUnread,
  deleteMessage,
  loadMessages,
  markAsRead,
  seedMessagesIfNeeded,
  sendMessage,
  type Attachment,
  type Message,
} from "@/lib/messaging";
import { useQuery, useMutation } from "convex/react";
import type { ConvexJob, ConvexCustomer, ConvexInvoice, ConvexEmployee, ConvexServiceRequest } from "@/lib/convex-types";
import { api } from "@/convex/_generated/api";

import { downloadInvoicePdf } from "@/lib/docDownload";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { JobSearchBar, applyJobSearch, type JobSearchCriteria } from "@/components/JobSearchBar";

// ─── Static customer data ─────────────────────────────────────────────────


// ─── Helpers ─────────────────────────────────────────────────────────────

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1)   return "Just now";
  if (mins < 60)  return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24)   return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function inferAttachType(filename: string): Attachment["type"] {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  if (["jpg", "jpeg", "png", "gif", "webp", "svg", "heic"].includes(ext)) return "image";
  if (ext === "pdf") return "pdf";
  return "document";
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

// ─── Inline document viewer ───────────────────────────────────────────────

function DocViewerDialog({
  open,
  fileName,
  onClose,
}: {
  open: boolean;
  fileName: string;
  onClose: () => void;
}) {
  const isPdf = fileName.endsWith(".pdf");
  return (
    <Dialog open={open} onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-sm">
            <FileText className="size-4 text-red-500" />
            {fileName}
          </DialogTitle>
        </DialogHeader>
        <div className="flex-1 overflow-y-auto space-y-4">
          {/* Simulated PDF viewer */}
          <div className="rounded-lg border bg-gray-50 dark:bg-gray-900 flex flex-col items-center justify-center p-8 gap-3 min-h-40">
            <div className="size-14 rounded-xl bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
              <FileText className="size-8 text-red-500" />
            </div>
            <div className="text-center">
              <p className="text-sm font-semibold">{fileName}</p>
              <p className="text-xs text-muted-foreground mt-1">Multicorp Fire Protection Services</p>
              <p className="text-xs text-muted-foreground">Issued May 2026</p>
            </div>
            <Badge variant="default" className="bg-emerald-600 gap-1 text-xs">
              <ShieldCheck className="size-3" /> Official Document
            </Badge>
          </div>
        </div>
        <div className="flex gap-2 justify-end pt-3 border-t">
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button className="gap-1.5" onClick={() => downloadDocument(fileName, { date: "May 2026", issuedBy: "Multicorp Fire Protection Services" })}>
            <Download className="size-3.5" /> Download {isPdf ? "PDF" : "File"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── AI Invoice Scanner ───────────────────────────────────────────────────────

type ScannedService = { name: string; description: string; qty: number; unitPrice: number };
type ScannedData = { companyName: string; address: string; services: ScannedService[]; notes: string };

function ScanInvoiceDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [step, setStep] = useState<"upload" | "analyzing" | "review" | "done">("upload");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState("");
  const [mimeType, setMimeType] = useState("image/jpeg");
  const [scannedData, setScannedData] = useState<ScannedData | null>(null);
  const [items, setItems] = useState<ScannedService[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  function reset() {
    setStep("upload");
    setImagePreview(null);
    setImageBase64("");
    setScannedData(null);
    setItems([]);
  }

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const result = ev.target?.result as string;
      setImagePreview(result);
      setImageBase64(result.split(",")[1]);
      setMimeType(file.type || "image/jpeg");
    };
    reader.readAsDataURL(file);
  }

  async function analyze() {
    setStep("analyzing");
    try {
      const resp = await fetch("/api/invoice-scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64, mimeType }),
      });
      if (!resp.ok) throw new Error("unavailable");
      const result = await resp.json();
      if (result.success && result.data) {
        setScannedData(result.data);
        setItems((result.data.services ?? []).map((s: ScannedService) => ({
          name: s.name || "",
          description: s.description || "",
          qty: Number(s.qty) || 1,
          unitPrice: Number(s.unitPrice) || 0,
        })));
        setStep("review");
      } else {
        toast.error("Could not read the invoice. Please try a clearer photo.");
        setStep("upload");
      }
    } catch {
      toast.error("AI invoice scanning is not available on this deployment.");
      setStep("upload");
    }
  }

  function updateItem(i: number, field: keyof ScannedService, value: string | number) {
    setItems(prev => prev.map((item, idx) => idx === i ? { ...item, [field]: value } : item));
  }

  function addItem() {
    setItems(prev => [...prev, { name: "", description: "", qty: 1, unitPrice: 0 }]);
  }

  function removeItem(i: number) {
    setItems(prev => prev.filter((_, idx) => idx !== i));
  }

  function handleSubmit() {
    toast.success("Invoice submitted! Your team will review and process the items.");
    setStep("done");
  }

  const total = items.reduce((sum, it) => sum + it.qty * it.unitPrice, 0);

  return (
    <Dialog open={open} onOpenChange={o => { if (!o) { onClose(); reset(); } }}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Camera className="size-5 text-primary" /> Scan Invoice Template
          </DialogTitle>
        </DialogHeader>

        {step === "upload" && (
          <>
            <div className="flex-1 overflow-y-auto space-y-4">
              <p className="text-sm text-muted-foreground">
                Take a photo of your paper invoice. AI will extract the template structure so you can confirm or edit the line items before submitting.
              </p>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
              {imagePreview ? (
                <div className="relative rounded-xl overflow-hidden border">
                  <img src={imagePreview} alt="Invoice preview" className="w-full max-h-64 object-contain bg-muted/30" />
                  <button
                    className="absolute top-2 right-2 bg-black/60 text-white rounded-full p-1 hover:bg-black/80"
                    onClick={() => { setImagePreview(null); setImageBase64(""); if (fileRef.current) fileRef.current.value = ""; }}
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              ) : (
                <div
                  className="rounded-xl border-2 border-dashed border-border p-10 flex flex-col items-center gap-3 cursor-pointer hover:bg-muted/20 transition-colors"
                  onClick={() => fileRef.current?.click()}
                >
                  <div className="size-14 rounded-full bg-primary/10 flex items-center justify-center">
                    <Camera className="size-7 text-primary" />
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-semibold">Take a photo or upload an image</p>
                    <p className="text-xs text-muted-foreground mt-1">JPEG, PNG, or HEIC — camera supported on mobile</p>
                  </div>
                  <Button variant="outline" size="sm" className="gap-1.5 mt-1" onClick={e => { e.stopPropagation(); fileRef.current?.click(); }}>
                    <FileUp className="size-3.5" /> Choose File
                  </Button>
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t">
              <Button variant="outline" onClick={() => { onClose(); reset(); }}>Cancel</Button>
              <Button disabled={!imageBase64} onClick={analyze} className="gap-1.5">
                <Sparkles className="size-4" /> Analyze Invoice
              </Button>
            </div>
          </>
        )}

        {step === "analyzing" && (
          <div className="flex-1 flex flex-col items-center justify-center py-12 gap-5">
            <div className="size-16 rounded-full bg-primary/10 flex items-center justify-center animate-pulse">
              <Sparkles className="size-8 text-primary" />
            </div>
            <div className="text-center">
              <p className="text-sm font-semibold">Analyzing your invoice…</p>
              <p className="text-xs text-muted-foreground mt-1">AI is reading the template structure</p>
            </div>
            <div className="w-48 h-1.5 bg-muted rounded-full overflow-hidden">
              <div className="h-full w-3/5 bg-primary rounded-full animate-pulse" />
            </div>
          </div>
        )}

        {step === "review" && scannedData && (
          <>
            <div className="flex-1 overflow-y-auto space-y-4 pr-1">
              {scannedData.companyName && (
                <div className="rounded-lg bg-primary/5 border border-primary/20 p-3">
                  <p className="text-[10px] font-semibold text-primary uppercase tracking-wide">Template Detected</p>
                  <p className="text-sm font-bold mt-0.5">{scannedData.companyName}</p>
                  {scannedData.address && <p className="text-xs text-muted-foreground mt-0.5">{scannedData.address}</p>}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-2">
                  <Label className="text-xs font-semibold">Line Items — Edit as Needed</Label>
                  <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={addItem}>
                    <Plus className="size-3" /> Add Row
                  </Button>
                </div>
                <div className="rounded-lg border overflow-hidden">
                  <table className="w-full text-xs">
                    <thead className="bg-muted/40 border-b">
                      <tr>
                        <th className="text-left px-3 py-2 font-medium text-muted-foreground">Service / Item</th>
                        <th className="text-center px-2 py-2 font-medium text-muted-foreground w-14">Qty</th>
                        <th className="text-right px-2 py-2 font-medium text-muted-foreground w-24">Unit $</th>
                        <th className="w-8" />
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {items.map((item, i) => (
                        <tr key={i} className="hover:bg-muted/10">
                          <td className="px-2 py-1.5">
                            <input
                              className="w-full text-xs bg-transparent outline-none focus:ring-1 focus:ring-primary/40 rounded px-1 py-0.5"
                              value={item.name}
                              onChange={e => updateItem(i, "name", e.target.value)}
                              placeholder="Service name…"
                            />
                          </td>
                          <td className="px-2 py-1.5">
                            <input
                              type="number"
                              className="w-full text-xs text-center bg-transparent outline-none focus:ring-1 focus:ring-primary/40 rounded px-1 py-0.5"
                              value={item.qty}
                              min={1}
                              onChange={e => updateItem(i, "qty", Number(e.target.value))}
                            />
                          </td>
                          <td className="px-2 py-1.5">
                            <input
                              type="number"
                              className="w-full text-xs text-right bg-transparent outline-none focus:ring-1 focus:ring-primary/40 rounded px-1 py-0.5"
                              value={item.unitPrice}
                              min={0}
                              onChange={e => updateItem(i, "unitPrice", Number(e.target.value))}
                            />
                          </td>
                          <td className="px-1 py-1.5 text-center">
                            <button onClick={() => removeItem(i)} className="text-muted-foreground hover:text-destructive transition-colors">
                              <X className="size-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                      {items.length === 0 && (
                        <tr><td colSpan={4} className="text-center py-4 text-muted-foreground text-xs">No items extracted — add them manually</td></tr>
                      )}
                    </tbody>
                    <tfoot className="bg-muted/20 border-t">
                      <tr>
                        <td colSpan={2} className="px-3 py-2 text-right font-bold text-xs">Total</td>
                        <td className="px-3 py-2 text-right font-extrabold text-sm text-primary">
                          ${total.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {scannedData.notes && (
                <div className="rounded-lg bg-muted/40 p-3 text-xs">
                  <span className="font-semibold">Notes: </span>
                  <span className="text-muted-foreground">{scannedData.notes}</span>
                </div>
              )}
            </div>
            <div className="flex items-center justify-between gap-2 pt-3 border-t">
              <Button variant="ghost" size="sm" className="gap-1.5 text-xs" onClick={reset}>
                <Camera className="size-3.5" /> Re-scan
              </Button>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => { onClose(); reset(); }}>Cancel</Button>
                <Button disabled={items.length === 0} onClick={handleSubmit} className="gap-1.5">
                  <CheckCircle2 className="size-4" /> Submit Invoice
                </Button>
              </div>
            </div>
          </>
        )}

        {step === "done" && (
          <div className="flex-1 flex flex-col items-center justify-center py-12 gap-4">
            <div className="size-16 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
              <CheckCircle2 className="size-8 text-emerald-600" />
            </div>
            <div className="text-center">
              <p className="text-base font-bold text-emerald-700 dark:text-emerald-400">Invoice Submitted!</p>
              <p className="text-xs text-muted-foreground mt-1">Your team will review and process the invoice items.</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => { onClose(); reset(); }}>Close</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ─── Component ───────────────────────────────────────────────────────────

export function CustomerPortalPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const userId   = user?.id ?? "cust-1";
  const userName = user?.name ?? "Customer";

  // ── Real data from Convex ──
  const orgId = user?.organizationId as any;
  const allEmployees = (useQuery(api.employees.list, { organizationId: orgId }) ?? []) as ConvexEmployee[];
  const allCustomers = (useQuery(api.customers.list, { organizationId: orgId }) ?? []) as ConvexCustomer[];
  const apiJobs      = (useQuery(api.jobs.list, { organizationId: orgId })      ?? []) as ConvexJob[];
  const apiInvoices  = (useQuery(api.invoices.list, { organizationId: orgId })  ?? []) as ConvexInvoice[];

  // Resolve the current customer record.
  // Invite-linked accounts: user.id is the Convex _id — match directly.
  // Demo login: user.id is a sequential number — fall back to sorted-index lookup.
  const myCust: ConvexCustomer | undefined = (() => {
    if (!allCustomers.length) return undefined;
    const byId = allCustomers.find(c => String(c._id) === userId);
    if (byId) return byId;
    const customerPickerIndex = Math.max(1, parseInt(userId.replace(/\D/g, ""), 10) || 1);
    const sortedCustomers = [...allCustomers].sort((a, b) => a._creationTime - b._creationTime);
    return customerPickerIndex <= sortedCustomers.length ? sortedCustomers[customerPickerIndex - 1] : undefined;
  })();

  // Service requests are scoped to myCust._id. "skip" keeps the query inactive
  // while allCustomers is still loading, preventing cross-account data exposure.
  const convexRequests = (useQuery(
    api.serviceRequests.list,
    myCust ? { customerId: myCust._id } : "skip",
  ) ?? []) as ConvexServiceRequest[];
  const myLocations = (useQuery(
    api.customers.listLocations,
    myCust ? { customerId: myCust._id } : "skip",
  ) ?? []) as Array<{ _id: string; name: string; address: string; contactName?: string; contactPhone?: string; isPrimary: boolean; _creationTime: number }>;
  const createServiceRequest = useMutation(api.serviceRequests.create);
  const staffList = allEmployees.filter((e: any) => {
    const r = (e.role ?? "").toLowerCase();
    return r === "admin" || r === "manager" || r === "supervisor" || r.includes("lead");
  });

  // Derived: jobs + invoices scoped to this customer — never fall back to all data while loading
  const myJobs     = myCust ? apiJobs.filter(j     => j.customerId    === myCust._id) : [];
  const myInvoices = myCust ? apiInvoices.filter(inv => inv.customerId === myCust._id) : [];
  const upcomingJobs = myJobs
    .filter(j => j.status !== "completed")
    .sort((a, b) => (a.scheduledDate ?? "").localeCompare(b.scheduledDate ?? ""));
  const completedJobs = myJobs.filter(j => j.status === "completed");

  const locationStats = useMemo(() => {
    const stats: Record<string, { lastDate: string; nextDate: string; status: string }> = {};
    const fmtD = (d: string | null) =>
      d ? new Date(d + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "N/A";
    const isDone = (s: string) => ["completed","complete","done","closed","invoiced","paid"].includes((s ?? "").toLowerCase().trim());
    for (const loc of myLocations) {
      const lJobs = myJobs.filter(j => String(j.locationId) === String(loc._id) || j.locationName === loc.name);
      const done = lJobs.filter(j => isDone(j.status)).sort((a, b) => (b.scheduledDate ?? "").localeCompare(a.scheduledDate ?? ""));
      const upcoming = lJobs.filter(j => !isDone(j.status) && j.scheduledDate).sort((a, b) => (a.scheduledDate ?? "").localeCompare(b.scheduledDate ?? ""));
      const lastDate = done[0]?.scheduledDate ?? null;
      const nextDate = upcoming[0]?.scheduledDate ?? null;
      let status = "overdue";
      if (lastDate) {
        const mthsAgo = (Date.now() - new Date(lastDate + "T00:00:00").getTime()) / (30 * 24 * 60 * 60 * 1000);
        status = mthsAgo <= 9 ? "current" : mthsAgo <= 12 ? "due-soon" : "overdue";
      } else if (nextDate) {
        status = "current";
      }
      stats[String(loc._id)] = { lastDate: fmtD(lastDate), nextDate: fmtD(nextDate), status };
    }
    return stats;
  }, [myLocations, myJobs]);

  const unpaidInvoices = myInvoices.filter(inv => inv.status !== "paid");
  const totalOutstanding = unpaidInvoices.reduce((s, inv) => s + inv.totalAmount, 0);

  // ── Service request form state ──
  const [reqLocation, setReqLocation] = useState("");
  const [reqServiceType, setReqServiceType] = useState("");
  const [reqUrgency, setReqUrgency] = useState("");
  const [reqDate, setReqDate] = useState("");
  const [reqNotes, setReqNotes] = useState("");
  const [reqSaving, setReqSaving] = useState(false);

  // Compose recipients — managers and supervisors
  const empRecipients = staffList.map((e: any) => ({
    id: String(e._id),
    name: e.name,
    role: (e.role === "admin" || e.role === "manager") ? "Manager" : "Supervisor",
    subtitle: (e.role ?? "").replace(/_/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase()),
  }));

  // ── Overview state ──
  const [requestOpen, setRequestOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState<string | null>(null);
  const [searchLoc, setSearchLoc] = useState("");

  // ── Customer job calendar state ──
  const _calNow = new Date();
  const [calViewYear, setCalViewYear] = useState(_calNow.getFullYear());
  const [calViewMonth, setCalViewMonth] = useState(_calNow.getMonth());
  const [calSelectedDate, setCalSelectedDate] = useState<string | null>(null);
  const calIsCurrentMonth = calViewYear === _calNow.getFullYear() && calViewMonth === _calNow.getMonth();
  const calToday = _calNow.toISOString().slice(0, 10);

  function calPrevMonth() {
    if (calViewMonth === 0) { setCalViewYear(y => y - 1); setCalViewMonth(11); }
    else setCalViewMonth(m => m - 1);
    setCalSelectedDate(null);
  }
  function calNextMonth() {
    if (calViewMonth === 11) { setCalViewYear(y => y + 1); setCalViewMonth(0); }
    else setCalViewMonth(m => m + 1);
    setCalSelectedDate(null);
  }

  const calJobsByDate = useMemo(() => {
    const m = new Map<string, ConvexJob[]>();
    for (const j of myJobs) {
      if (j.scheduledDate) {
        const arr = m.get(j.scheduledDate) ?? [];
        arr.push(j);
        m.set(j.scheduledDate, arr);
      }
    }
    return m;
  }, [myJobs]);

  const calFirstDow    = new Date(calViewYear, calViewMonth, 1).getDay();
  const calDaysInMonth = new Date(calViewYear, calViewMonth + 1, 0).getDate();
  const calCells = useMemo(() => {
    const out: Array<{ dateStr: string; day: number } | null> = [];
    for (let i = 0; i < calFirstDow; i++) out.push(null);
    for (let d = 1; d <= calDaysInMonth; d++) {
      out.push({
        dateStr: `${calViewYear}-${String(calViewMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
        day: d,
      });
    }
    return out;
  }, [calViewYear, calViewMonth, calFirstDow, calDaysInMonth]);
  const calMonthLabel = new Date(calViewYear, calViewMonth, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const calSelectedJobs = calSelectedDate ? (calJobsByDate.get(calSelectedDate) ?? []) : [];

  // ── Job History state ──
  const [historyLocation, setHistoryLocation] = useState<string>("");

  // ── History search state ──
  const EMPTY_HIST_SEARCH: JobSearchCriteria = { c1: { type: "", value: "" }, c2: { type: "", value: "" }, freeText: "" };
  const [histSearch, setHistSearch] = useState<JobSearchCriteria>(EMPTY_HIST_SEARCH);
  const histSearchActive = !!(histSearch.freeText || histSearch.c1.type || histSearch.c2.type);

  // ── Doc viewer state ──
  const [docViewOpen, setDocViewOpen] = useState(false);
  const [viewingFile, setViewingFile] = useState("");

  function openDoc(fileName: string) {
    setViewingFile(fileName);
    setDocViewOpen(true);
  }

  // ── Messaging state ──
  const [messages, setMessages] = useState<Message[]>([]);
  const [selectedMsg, setSelectedMsg] = useState<Message | null>(null);
  const [composeOpen, setComposeOpen] = useState(false);
  const [toId, setToId] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const fileAttachRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    seedMessagesIfNeeded();
    setMessages(loadMessages());
  }, []);

  function refreshMsgs() { setMessages(loadMessages()); }

  const inbox  = messages.filter(m => m.toId === userId && !m.deletedByRecipient);
  const sent   = messages.filter(m => m.fromId === userId && !m.deletedBySender);
  const unread = countUnread(userId);

  function canDeleteMsg(msg: Message): boolean {
    return msg.fromId === userId;
  }

  function openMessage(msg: Message) {
    if (msg.toId === userId && !msg.readByRecipient) { markAsRead(msg.id); refreshMsgs(); }
    setSelectedMsg(msg);
  }

  function handleDeleteMsg(msg: Message) {
    if (!canDeleteMsg(msg)) return;
    deleteMessage(msg.id, userId);
    if (selectedMsg?.id === msg.id) setSelectedMsg(null);
    refreshMsgs();
  }

  function handleSend() {
    const recipient = empRecipients.find(r => r.id === toId);
    if (!recipient || !subject.trim() || !body.trim()) return;
    sendMessage({
      fromId: userId, fromName: userName, fromRole: "customer",
      toId: recipient.id, toName: recipient.name, toRole: "manager",
      subject: subject.trim(), body: body.trim(), attachments,
    });
    setToId(""); setSubject(""); setBody(""); setAttachments([]);
    setComposeOpen(false);
    refreshMsgs();
  }

  function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    const newAtts: Attachment[] = files.map(f => ({
      name: f.name,
      type: inferAttachType(f.name),
      size: formatFileSize(f.size),
    }));
    setAttachments(prev => [...prev, ...newAtts]);
    if (fileAttachRef.current) fileAttachRef.current.value = "";
  }

  const filteredLocations = myLocations.filter(l =>
    l.name.toLowerCase().includes(searchLoc.toLowerCase()) ||
    l.address.toLowerCase().includes(searchLoc.toLowerCase())
  );

  const selectedLocationData = historyLocation
    ? myLocations.find(l => String(l._id) === historyLocation)
    : null;

  const isDoneStatus = (s: string) => ["completed","complete","done","closed","invoiced","paid"].includes((s ?? "").toLowerCase().trim());
  const historyJobs = myJobs.filter(j => isDoneStatus(j.status)).sort((a, b) => (b.scheduledDate ?? "").localeCompare(a.scheduledDate ?? ""));
  const filteredHistoryJobs = historyLocation
    ? historyJobs.filter(j => String(j.locationId) === historyLocation || j.locationName === selectedLocationData?.name)
    : historyJobs;
  const filteredHistoryJobsFinal = histSearchActive
    ? (applyJobSearch(filteredHistoryJobs as any[], histSearch) as ConvexJob[])
    : filteredHistoryJobs;

  // ── My service requests (live from Convex) ──
  // convexRequests is already loaded above in the hooks block

  const requestStatusConfig: Record<string, { label: string; color: string }> = {
    pending:    { label: "Pending",    color: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300" },
    "in-review":{ label: "In Review", color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300" },
    scheduled:  { label: "Scheduled", color: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300" },
    completed:  { label: "Completed", color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300" },
    declined:   { label: "Declined",  color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300" },
  };

  // ── Handle service request submission ──
  async function handleServiceRequest() {
    if (!reqServiceType) return;
    const custDocId = myCust?._id;
    if (!custDocId) { toast.error("Unable to identify your account. Please reload."); return; }
    setReqSaving(true);
    try {
      const urgencyMap: Record<string, string> = { routine: "normal", soon: "normal", urgent: "urgent", emergency: "urgent" };
      await createServiceRequest({
        customerId: custDocId,
        serviceType: reqServiceType,
        urgency: urgencyMap[reqUrgency] ?? "normal",
        description: reqNotes || undefined,
        organizationId: orgId,
      });
      toast.success("Service request submitted! We'll be in touch shortly.");
      setRequestOpen(false);
      setReqLocation(""); setReqServiceType(""); setReqUrgency(""); setReqDate(""); setReqNotes("");
    } catch {
      toast.error("Failed to submit request. Please try again.");
    } finally {
      setReqSaving(false);
    }
  }

  // Customer info from real Convex data
  const customerInfo = {
    name: myCust?.name ?? "Your Account",
    contactName: myCust?.contactName ?? userName,
    locationCount: myLocations.length,
    contractExpiry: "Dec 31, 2026",
    annualValue: "$28,500",
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
            <Building2 className="size-6 text-primary shrink-0" />
            Customer Portal
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Welcome, {customerInfo.contactName} — {customerInfo.name}
          </p>
        </div>
        <div className="flex gap-2 self-start sm:self-auto">
          <Button variant="outline" size="sm" className="gap-1.5" asChild>
            <a href="tel:4108765000"><Phone className="size-3.5" /> (410) 876-5000</a>
          </Button>
          <Button size="sm" className="gap-1.5" onClick={() => setComposeOpen(true)}>
            <Mail className="size-3.5" /> Message Us
          </Button>
        </div>
      </div>

      {/* Account Summary */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <Card><CardContent className="p-4">
          <div className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">Open Balance</div>
          <div className="text-xl font-extrabold text-amber-600">
            {`$${totalOutstanding.toLocaleString()}`}
          </div>
          <div className="text-[10px] text-muted-foreground">{unpaidInvoices.length} unpaid invoice{unpaidInvoices.length !== 1 ? "s" : ""}</div>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <div className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">Scheduled Jobs</div>
          <div className="text-xl font-extrabold text-primary">
            {upcomingJobs.length}
          </div>
          <div className="text-[10px] text-muted-foreground">{completedJobs.length} completed YTD</div>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <div className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">Contract Status</div>
          <div className="flex items-center gap-1.5 mt-1">
            <Badge variant="default" className="bg-emerald-600 text-xs">Active</Badge>
          </div>
          <div className="text-[10px] text-muted-foreground mt-1">Expires {customerInfo.contractExpiry}</div>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <div className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">Locations</div>
          <div className="text-xl font-extrabold">{customerInfo.locationCount}</div>
          <div className="text-[10px] text-muted-foreground">service sites</div>
        </CardContent></Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="overview" className="w-full">
        <div className="overflow-x-auto">
          <TabsList className="h-9 w-max min-w-full sm:w-auto">
            <TabsTrigger value="overview" className="text-xs">Overview</TabsTrigger>
            <TabsTrigger value="invoices" className="text-xs gap-1.5">
              <Receipt className="size-3.5" />
              Invoices
              {unpaidInvoices.length > 0 && (
                <Badge className="text-[9px] h-4 min-w-4 px-1 bg-amber-600">{unpaidInvoices.length}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="history" className="text-xs gap-1.5">
              <History className="size-3.5" /> Job History
            </TabsTrigger>
            <TabsTrigger value="messages" className="text-xs gap-1.5">
              <Mail className="size-3.5" />
              Messages
              {unread > 0 && (
                <Badge className="text-[9px] h-4 min-w-4 px-1 bg-primary">{unread}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="requests" className="text-xs gap-1.5">
              <ClipboardList className="size-3.5" />
              My Requests
              {convexRequests.filter(r => r.status === "in-review" || r.status === "scheduled").length > 0 && (
                <Badge className="text-[9px] h-4 min-w-4 px-1 bg-primary">
                  {convexRequests.filter(r => r.status === "in-review" || r.status === "scheduled").length}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>
        </div>

        {/* ── Tab: Overview ── */}
        <TabsContent value="overview" className="mt-4 space-y-4">
          {/* Upcoming Services */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Calendar className="size-4 text-primary" /> Upcoming Services
                  </CardTitle>
                  <CardDescription>
                    {`${upcomingJobs.length} scheduled job${upcomingJobs.length !== 1 ? "s" : ""}`}
                  </CardDescription>
                </div>
                <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => setRequestOpen(true)}>
                  <Plus className="size-3.5" /> Request Service
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {upcomingJobs.length === 0 ? (
                <div className="text-center py-6">
                  <Calendar className="size-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">No upcoming scheduled services.</p>
                  <Button variant="link" size="sm" className="text-xs mt-1" onClick={() => setRequestOpen(true)}>
                    Request a service visit →
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {upcomingJobs.map(job => {
                    const statusColor = job.status === "completed" ? "bg-emerald-600" : job.status === "in-progress" || job.status === "in_progress" ? "bg-blue-600" : job.status === "return" || job.status === "will_return" ? "bg-amber-600" : "bg-gray-500";
                    const statusLabel = job.status === "completed" ? "Completed" : job.status === "in-progress" || job.status === "in_progress" ? "In Progress" : job.status === "return" || job.status === "will_return" ? "Return Visit" : "Pending";
                    return (
                      <div key={job._id} className="flex items-start gap-3 p-3 rounded-lg border hover:bg-muted/20 transition-colors">
                        <div className="size-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                          <Calendar className="size-5 text-primary" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-bold truncate">{job.customerAddress || job.customerName}</h3>
                            <Badge className={`text-[10px] shrink-0 text-white ${statusColor}`}>{statusLabel}</Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">{serviceTypeLabel(job.serviceType)}</p>
                          <div className="flex items-center gap-3 mt-1.5 text-[11px] text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <Clock className="size-3" />
                              {job.scheduledDate ?? "TBD"} {job.scheduledTime ? `· ${job.scheduledTime}` : ""}
                            </span>
                            {job.employeeName && <span>Tech: {job.employeeName}</span>}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* ── Job Calendar ── */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Calendar className="size-4 text-primary" />
                My Service Calendar
              </CardTitle>
              <CardDescription>All scheduled and completed service visits</CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              {/* Navigation */}
              <div className="flex items-center justify-between mb-2">
                <button onClick={calPrevMonth} className="p-1.5 rounded-lg hover:bg-muted transition-colors" aria-label="Previous month">
                  <ChevronLeft className="size-4 text-muted-foreground" />
                </button>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold">{calMonthLabel}</span>
                  {!calIsCurrentMonth && (
                    <button
                      onClick={() => { setCalViewYear(_calNow.getFullYear()); setCalViewMonth(_calNow.getMonth()); setCalSelectedDate(null); }}
                      className="text-[10px] text-primary hover:underline font-medium"
                    >Today</button>
                  )}
                </div>
                <button onClick={calNextMonth} className="p-1.5 rounded-lg hover:bg-muted transition-colors" aria-label="Next month">
                  <ChevronRight className="size-4 text-muted-foreground" />
                </button>
              </div>
              {/* Day headers */}
              <div className="grid grid-cols-7 text-center">
                {["Su","Mo","Tu","We","Th","Fr","Sa"].map(d => (
                  <div key={d} className="text-[10px] font-semibold text-muted-foreground py-1">{d}</div>
                ))}
              </div>
              {/* Day cells */}
              <div className="grid grid-cols-7 gap-0.5">
                {calCells.map((cell, i) => {
                  if (!cell) return <div key={i} />;
                  const { dateStr, day } = cell;
                  const isToday    = dateStr === calToday;
                  const hasJobs    = calJobsByDate.has(dateStr);
                  const isSelected = dateStr === calSelectedDate;
                  const isPast     = dateStr < calToday;
                  const dayJobs    = calJobsByDate.get(dateStr) ?? [];
                  return (
                    <button
                      key={dateStr}
                      onClick={() => hasJobs ? setCalSelectedDate(isSelected ? null : dateStr) : undefined}
                      className={cn(
                        "relative flex flex-col items-center justify-center pb-2.5 pt-1 rounded-lg text-xs font-medium transition-all h-9",
                        isSelected  && "bg-primary text-primary-foreground",
                        !isSelected && isToday && "ring-2 ring-primary bg-primary/10 text-primary",
                        !isSelected && !isToday && hasJobs && !isPast && "bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 cursor-pointer hover:bg-blue-100",
                        !isSelected && !isToday && hasJobs && isPast  && "bg-gray-100 dark:bg-gray-800 text-gray-500 cursor-pointer hover:bg-gray-200",
                        !isSelected && !isToday && !hasJobs && "text-muted-foreground cursor-default",
                        isPast && !hasJobs && "opacity-40",
                      )}
                    >
                      {day}
                      {hasJobs && (
                        <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 flex gap-0.5">
                          {dayJobs.slice(0, 3).map((_, ji) => (
                            <span key={ji} className={cn("size-1 rounded-full", isSelected ? "bg-primary-foreground" : isPast ? "bg-gray-400" : "bg-blue-500")} />
                          ))}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              {/* Selected day details */}
              {calSelectedDate && calSelectedJobs.length > 0 && (
                <div className="mt-3 border-t pt-2 space-y-1.5">
                  <div className="text-xs font-semibold text-muted-foreground">
                    {new Date(`${calSelectedDate}T12:00:00`).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}
                  </div>
                  {calSelectedJobs.map(j => {
                    const statusColor = j.status === "completed" ? "bg-emerald-600" : j.status === "in_progress" || j.status === "in-progress" ? "bg-blue-600" : "bg-gray-500";
                    const statusLabel = j.status === "completed" ? "Done" : j.status === "in_progress" || j.status === "in-progress" ? "In Progress" : "Scheduled";
                    return (
                      <div key={String(j._id)} className="flex items-center gap-2 text-xs p-2.5 rounded-lg bg-muted/40">
                        <MapPin className="size-3 text-primary shrink-0" />
                        <div className="flex-1 min-w-0">
                          <div className="font-medium truncate">{j.customerAddress || j.customerName}</div>
                          <div className="text-muted-foreground truncate">{serviceTypeLabel(j.serviceType)}{j.scheduledTime ? ` · ${j.scheduledTime}` : ""}</div>
                        </div>
                        <Badge className={`text-[9px] text-white ${statusColor} shrink-0`}>{statusLabel}</Badge>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Locations Grid */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <CardTitle className="text-sm flex items-center gap-2">
                    <MapPin className="size-4 text-primary" /> Your Locations
                  </CardTitle>
                  <CardDescription>{myLocations.length} service sites</CardDescription>
                </div>
                <div className="relative max-w-xs">
                  <Search className="absolute left-2 top-2 size-3.5 text-muted-foreground" />
                  <Input placeholder="Search locations..." className="pl-7 h-8 text-xs" value={searchLoc} onChange={e => setSearchLoc(e.target.value)} />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {filteredLocations.map(loc => {
                  const stats = locationStats[String(loc._id)] ?? { lastDate: "N/A", nextDate: "N/A", status: "current" };
                  const statusColor = stats.status === "current" ? "border-emerald-200 dark:border-emerald-800" : stats.status === "due-soon" ? "border-amber-200 dark:border-amber-800" : "border-red-200 dark:border-red-800";
                  const statusBadge = stats.status === "current"
                    ? <Badge variant="default" className="bg-emerald-600 text-[9px]">Current</Badge>
                    : stats.status === "due-soon"
                    ? <Badge variant="default" className="bg-amber-600 text-[9px]">Due Soon</Badge>
                    : <Badge variant="destructive" className="text-[9px]">Overdue</Badge>;
                  return (
                    <div
                      key={String(loc._id)}
                      className={`rounded-xl border p-4 cursor-pointer hover:shadow-sm transition-all ${statusColor} ${selectedLocation === String(loc._id) ? "ring-2 ring-primary" : ""}`}
                      onClick={() => setSelectedLocation(selectedLocation === String(loc._id) ? null : String(loc._id))}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <h3 className="text-sm font-bold leading-tight">{loc.name}</h3>
                        {statusBadge}
                      </div>
                      <p className="text-[11px] text-muted-foreground flex items-center gap-1 mb-2">
                        <MapPin className="size-3 shrink-0" /> {loc.address}
                      </p>
                      <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                        <span>Last: {stats.lastDate}</span>
                        <span className="font-medium">Next: {stats.nextDate}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* My Jobs link card */}
          <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-primary/[0.02] cursor-pointer hover:shadow-sm transition-shadow" onClick={() => navigate("/customer-jobs")}>
            <CardContent className="p-5">
              <div className="flex items-center gap-4">
                <div className="size-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                  <Calendar className="size-6 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold">My Jobs &amp; Locations</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    View all your scheduled and completed jobs. Sort by location, date, zip code, or status.
                  </p>
                </div>
                <ChevronRight className="size-5 text-muted-foreground shrink-0" />
              </div>
            </CardContent>
          </Card>

        </TabsContent>

        {/* ── Tab: Job History ── */}
        <TabsContent value="history" className="mt-4 space-y-4">
          {/* Location picker */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <CardTitle className="text-sm flex items-center gap-2">
                    <History className="size-4 text-primary" /> Service History
                  </CardTitle>
                  <CardDescription>Full history of inspections, reports, invoices, and communications</CardDescription>
                </div>
                <Select value={historyLocation || "__all__"} onValueChange={v => setHistoryLocation(v === "__all__" ? "" : v)}>
                  <SelectTrigger className="w-52 h-8 text-xs">
                    <SelectValue placeholder="Filter by location..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">All Locations</SelectItem>
                    {myLocations.map(l => (
                      <SelectItem key={String(l._id)} value={String(l._id)}>{l.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            {selectedLocationData && (
              <CardContent className="p-0">
                <div className="px-5 py-3 border-b bg-muted/30 flex items-center gap-3">
                  <MapPin className="size-3.5 text-primary shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{selectedLocationData.name}</p>
                    <p className="text-xs text-muted-foreground">{selectedLocationData.address}</p>
                  </div>
                </div>
              </CardContent>
            )}
          </Card>

          {/* History search */}
          <Card>
            <CardContent className="pt-4">
              <JobSearchBar
                customers={[]}
                serviceTypes={[...new Set(historyJobs.map(j => serviceTypeLabel(j.serviceType)).filter(Boolean))].sort()}
                value={histSearch}
                onChange={setHistSearch}
                placeholder="Search history by service type, address, date…"
              />
            </CardContent>
          </Card>

          {/* Inspections */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <FileText className="size-4 text-primary" /> Inspection Records & Certificates
                {histSearchActive && (
                  <Badge variant="secondary" className="ml-auto text-[9px]">{filteredHistoryJobsFinal.length} result{filteredHistoryJobsFinal.length !== 1 ? "s" : ""}</Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {filteredHistoryJobsFinal.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">
                  {histSearchActive ? "No records match your search." : `No service records found${historyLocation ? " for this location" : ""}.`}
                </p>
              ) : (
                <div className="relative">
                  {/* Vertical timeline spine */}
                  <div className="absolute left-4 top-2 bottom-2 w-px bg-gradient-to-b from-primary via-primary/30 to-transparent" />
                  <div className="space-y-1">
                    {filteredHistoryJobsFinal.map((job, idx) => {
                      const year = job.scheduledDate?.slice(0, 4) ?? "";
                      const prevYear = filteredHistoryJobsFinal[idx - 1]?.scheduledDate?.slice(0, 4) ?? "";
                      return (
                        <div key={job._id}>
                          {/* Year separator */}
                          {year !== prevYear && (
                            <div className="relative flex items-center gap-3 py-3 pl-9">
                              <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60">{year}</span>
                              <div className="flex-1 h-px bg-border" />
                            </div>
                          )}
                          <div className="relative flex gap-4 pb-5 last:pb-0">
                            {/* Timeline dot */}
                            <div className="relative z-10 flex-shrink-0 flex items-start pt-3 w-9 justify-center">
                              <div className="size-3.5 rounded-full bg-emerald-500 border-2 border-background shadow-sm" />
                            </div>
                            {/* Card */}
                            <div className="flex-1 rounded-xl border p-4 hover:shadow-sm transition-shadow bg-card">
                              <div className="flex items-start justify-between gap-3 mb-2">
                                <div>
                                  <h3 className="text-sm font-bold">{job.locationName ?? job.customerName}</h3>
                                  <p className="text-xs text-muted-foreground capitalize">{(job.serviceType ?? "").replace(/_/g, " ")}</p>
                                </div>
                                <div className="flex flex-col items-end gap-1 shrink-0">
                                  <Badge variant="default" className="bg-emerald-600 text-xs gap-1">
                                    <CheckCircle2 className="size-3" /> Completed
                                  </Badge>
                                  <span className="text-[10px] text-muted-foreground">{job.scheduledDate ?? ""}</span>
                                </div>
                              </div>
                              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-[11px] text-muted-foreground mb-3">
                                <div><span className="font-semibold text-foreground block">Technician</span>{job.employeeName ?? "—"}</div>
                                <div><span className="font-semibold text-foreground block">Units Serviced</span>{job.quantity ?? "—"}</div>
                                <div><span className="font-semibold text-foreground block">Compliance</span>
                                  <span className="text-emerald-600 font-semibold">✓ In Compliance</span>
                                </div>
                              </div>
                              {job.notes && (
                                <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
                                  <p className="text-[10px] font-semibold text-blue-600 uppercase mb-1 flex items-center gap-1">
                                    <MessageSquare className="size-3" /> Field Notes
                                  </p>
                                  <p className="text-xs leading-relaxed">{job.notes}</p>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Communications about this location */}
          {historyLocation && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2">
                  <MessageSquare className="size-4 text-primary" /> Communications About This Location
                </CardTitle>
                <CardDescription>Messages and updates from Multicorp regarding {selectedLocationData?.name}</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground text-center py-4">No communications on record for this location.</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-2 gap-1.5 text-xs"
                  onClick={() => { setSubject(`Question about ${selectedLocationData?.name ?? "location"}`); setComposeOpen(true); }}
                >
                  <Mail className="size-3" /> Message Manager About This Location
                </Button>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* ── Tab: Invoices ── */}
        <TabsContent value="invoices" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Receipt className="size-4 text-primary" /> Your Invoices
                  </CardTitle>
                  <CardDescription>
                    {`${myInvoices.length} invoice${myInvoices.length !== 1 ? "s" : ""} · $${totalOutstanding.toLocaleString()} outstanding`}
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {myInvoices.length === 0 ? (
                <div className="text-center py-8">
                  <Receipt className="size-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">No invoices on file yet.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {myInvoices.map(inv => {
                    const isPaid = inv.status === "paid";
                    const isDraft = inv.status === "draft";
                    const statusColor = isPaid ? "bg-emerald-600" : isDraft ? "bg-gray-500" : inv.status === "overdue" ? "bg-red-600" : "bg-amber-600";
                    const statusLabel = isPaid ? "Paid" : isDraft ? "Processing" : inv.status === "overdue" ? "Overdue" : "Pending";
                    return (
                      <div key={inv.id} className="flex items-center gap-3 p-3 rounded-lg border hover:bg-muted/20 transition-colors">
                        <div className="size-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                          <FileText className="size-5 text-primary" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-bold">{inv.invoiceNumber}</p>
                            <Badge className={`text-[10px] text-white shrink-0 ${statusColor}`}>{statusLabel}</Badge>
                          </div>
                          <p className="text-xs text-muted-foreground truncate">{inv.techName ? `Tech: ${inv.techName}` : "Multicorp Fire Protection Services"}</p>
                          <div className="flex items-center justify-between mt-1">
                            <span className="text-[11px] text-muted-foreground">{new Date(inv.generatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
                            <span className="text-sm font-extrabold text-emerald-600">${inv.totalAmount.toLocaleString()}</span>
                          </div>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-1 text-xs h-8 shrink-0"
                          onClick={() => downloadInvoicePdf({ ...inv, customerName: inv.customerName, lineItems: inv.lineItems })}
                        >
                          <Download className="size-3" /> PDF
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
          {totalOutstanding > 0 && (
            <Card className="border-amber-200 dark:border-amber-800 bg-amber-50/40 dark:bg-amber-950/10">
              <CardContent className="p-4 flex items-center gap-4">
                <div className="size-10 rounded-lg bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center shrink-0">
                  <Receipt className="size-5 text-amber-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-amber-700 dark:text-amber-400">
                    Balance Due: ${totalOutstanding.toLocaleString()}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {unpaidInvoices.length} unpaid invoice{unpaidInvoices.length !== 1 ? "s" : ""}. Contact us to arrange payment.
                  </p>
                </div>
                <Button size="sm" className="gap-1.5 shrink-0" onClick={() => { setSubject("Payment Inquiry"); setComposeOpen(true); }}>
                  <Mail className="size-3.5" /> Contact Us
                </Button>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* ── Tab: Messages ── */}
        <TabsContent value="messages" className="mt-4">
          <div className="grid gap-4 lg:grid-cols-5">

            {/* Message list */}
            <div className={`lg:col-span-2 space-y-3 ${selectedMsg ? "hidden lg:block" : "block"}`}>
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold">
                  All Messages
                  {unread > 0 && (
                    <Badge className="ml-2 text-[9px] h-4 px-1 bg-primary">{unread} new</Badge>
                  )}
                </p>
                <Button size="sm" className="gap-1.5 h-8 text-xs" onClick={() => setComposeOpen(true)}>
                  <Plus className="size-3" /> New
                </Button>
              </div>
              <Card>
                <CardContent className="p-0">
                  {inbox.length === 0 && sent.length === 0 ? (
                    <div className="py-10 text-center">
                      <Mail className="size-8 text-muted-foreground mx-auto mb-2" />
                      <p className="text-sm text-muted-foreground">No messages yet.</p>
                      <Button variant="link" size="sm" className="text-xs mt-1" onClick={() => setComposeOpen(true)}>
                        Send us a message →
                      </Button>
                    </div>
                  ) : (
                    <div className="divide-y">
                      {[...inbox, ...sent.filter(s => !inbox.some(i => i.id === s.id))].map(msg => {
                        const isReceived = msg.toId === userId;
                        const isUnread   = isReceived && !msg.readByRecipient;
                        const counterpart = isReceived ? msg.fromName : `To: ${msg.toName}`;
                        const deletable   = canDeleteMsg(msg);
                        return (
                          <div
                            key={msg.id}
                            className={`flex items-start gap-3 p-3 cursor-pointer hover:bg-muted/20 transition-colors group
                              ${selectedMsg?.id === msg.id ? "bg-primary/5" : ""}
                              ${isUnread ? "bg-amber-50/40 dark:bg-amber-950/10" : ""}`}
                            onClick={() => openMessage(msg)}
                          >
                            <div className="size-8 rounded-full bg-primary/10 flex items-center justify-center text-[10px] font-bold text-primary shrink-0">
                              {counterpart.replace("To: ", "").split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase()}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-1">
                                <span className={`text-xs truncate ${isUnread ? "font-bold" : "font-medium"}`}>{counterpart}</span>
                                <span className="text-[10px] text-muted-foreground shrink-0">{timeAgo(msg.timestamp)}</span>
                              </div>
                              <p className={`text-xs truncate mt-0.5 ${isUnread ? "font-semibold" : "text-muted-foreground"}`}>{msg.subject}</p>
                              <div className="flex items-center gap-2 mt-0.5">
                                {!isReceived && (
                                  <span className="text-[9px] px-1 py-0.5 rounded bg-muted text-muted-foreground">Sent</span>
                                )}
                                {msg.attachments.length > 0 && (
                                  <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                                    <Paperclip className="size-2.5" />{msg.attachments.length}
                                  </span>
                                )}
                                {isUnread && <div className="size-2 rounded-full bg-primary ml-auto" />}
                              </div>
                            </div>
                            {deletable && (
                              <button
                                className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive p-1 rounded shrink-0"
                                title="Delete"
                                onClick={e => { e.stopPropagation(); handleDeleteMsg(msg); }}
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Detail */}
            <div className={`lg:col-span-3 ${selectedMsg ? "block" : "hidden lg:flex lg:items-start"}`}>
              {selectedMsg ? (
                <div className="w-full space-y-3">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="lg:hidden gap-1.5 text-xs -ml-1"
                    onClick={() => setSelectedMsg(null)}
                  >
                    <ArrowLeft className="size-3.5" /> Back to messages
                  </Button>

                  <Card>
                    <CardHeader className="pb-3 border-b">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <CardTitle className="text-base leading-snug break-words">{selectedMsg.subject}</CardTitle>
                          <p className="text-xs text-muted-foreground mt-1.5">
                            From <strong>{selectedMsg.fromName}</strong> · {timeAgo(selectedMsg.timestamp)}
                          </p>
                        </div>
                        <div className="flex gap-1 shrink-0">
                          <Button
                            variant="ghost" size="sm" className="h-8 gap-1.5 text-xs"
                            onClick={() => {
                              setToId(selectedMsg.fromId);
                              setSubject(`Re: ${selectedMsg.subject.startsWith("Re: ") ? selectedMsg.subject.slice(4) : selectedMsg.subject}`);
                              setBody(""); setComposeOpen(true);
                            }}
                          >
                            <Reply className="size-3.5" />
                            <span className="hidden sm:inline">Reply</span>
                          </Button>
                          {canDeleteMsg(selectedMsg) && (
                            <Button
                              variant="ghost" size="sm"
                              className="h-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                              onClick={() => handleDeleteMsg(selectedMsg)}
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          )}
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="p-4 sm:p-5 space-y-4">
                      <p className="text-sm leading-relaxed whitespace-pre-wrap">{selectedMsg.body}</p>
                      {selectedMsg.attachments.length > 0 && (
                        <div className="border-t pt-4 space-y-2">
                          <p className="text-xs font-semibold text-muted-foreground uppercase">Attachments ({selectedMsg.attachments.length})</p>
                          {selectedMsg.attachments.map((att, i) => (
                            <div key={i} className="flex items-center gap-2 p-2.5 rounded-lg border bg-muted/30">
                              <FileText className="size-3.5 text-red-500 shrink-0" />
                              <span className="text-xs flex-1 truncate">{att.name}</span>
                              <span className="text-[10px] text-muted-foreground shrink-0">{att.size}</span>
                              <Button
                                variant="outline"
                                size="sm"
                                className="text-[10px] h-6 px-2 gap-1 shrink-0"
                                onClick={() => openDoc(att.name)}
                              >
                                <FileText className="size-3" /> View
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              ) : (
                <Card className="hidden lg:flex w-full h-48 items-center justify-center">
                  <div className="text-center">
                    <Mail className="size-8 text-muted-foreground mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">Select a message to read it</p>
                  </div>
                </Card>
              )}
            </div>
          </div>
        </TabsContent>

        {/* ── Tab: My Requests ── */}
        <TabsContent value="requests" className="mt-4 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold">My Service Requests</h2>
              <p className="text-xs text-muted-foreground mt-0.5">Track the status of requests you've submitted</p>
            </div>
            <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => setRequestOpen(true)}>
              <Plus className="size-3.5" /> New Request
            </Button>
          </div>

          {convexRequests.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <ClipboardList className="size-10 text-muted-foreground mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">No requests submitted yet.</p>
                <Button variant="link" size="sm" className="text-xs mt-1" onClick={() => setRequestOpen(true)}>
                  Submit a service request →
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {convexRequests.map((req: any) => {
                const cfg = requestStatusConfig[req.status] ?? { label: req.status, color: "bg-gray-100 text-gray-600" };
                return (
                  <Card key={req._id} className="overflow-hidden">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-3 flex-wrap">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-semibold">{req.serviceType.replace(/_/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase())}</p>
                            <Badge variant="secondary" className={`text-[10px] ${cfg.color}`}>{cfg.label}</Badge>
                            {req.urgency === "urgent" && (
                              <Badge variant="secondary" className="text-[10px] bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300">Urgent</Badge>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-3 mt-1.5 text-xs text-muted-foreground">
                            {req.location && <span className="flex items-center gap-1"><MapPin className="size-3" />{req.location}</span>}
                            {req.preferredDate && <span className="flex items-center gap-1"><Calendar className="size-3" />Preferred: {req.preferredDate}</span>}
                            <span>Submitted {new Date(req._creationTime).toLocaleDateString()}</span>
                          </div>
                          {req.managerMessage && (
                            <div className="mt-3 rounded-lg bg-primary/5 border border-primary/20 px-3 py-2.5">
                              <p className="text-xs font-semibold text-primary mb-1 flex items-center gap-1.5">
                                <MessageSquare className="size-3" /> Message from Multicorp:
                              </p>
                              <p className="text-sm">{req.managerMessage}</p>
                            </div>
                          )}
                          {!req.managerMessage && req.status === "pending" && (
                            <p className="text-xs text-muted-foreground mt-2 italic">Awaiting review from our team…</p>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Service Request Dialog */}
      <Dialog open={requestOpen} onOpenChange={setRequestOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="size-5 text-primary" /> Request Service
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto space-y-4">
            <div>
              <Label className="text-xs">Location</Label>
              <Select value={reqLocation} onValueChange={setReqLocation}>
                <SelectTrigger><SelectValue placeholder="Select location..." /></SelectTrigger>
                <SelectContent>
                  {myLocations.map(loc => (
                    <SelectItem key={String(loc._id)} value={loc.name}>{loc.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Service Type *</Label>
                <Select value={reqServiceType} onValueChange={setReqServiceType}>
                  <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="extinguisher_inspection">Extinguisher Annual</SelectItem>
                    <SelectItem value="hood_suppression">Suppression Inspection</SelectItem>
                    <SelectItem value="sprinkler_test">Sprinkler Test</SelectItem>
                    <SelectItem value="exit_light_check">Exit Light Inspection</SelectItem>
                    <SelectItem value="full_inspection">Full Fire Safety</SelectItem>
                    <SelectItem value="emergency">Emergency Service</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Urgency</Label>
                <Select value={reqUrgency} onValueChange={setReqUrgency}>
                  <SelectTrigger><SelectValue placeholder="Priority" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="routine">Routine</SelectItem>
                    <SelectItem value="soon">Within 2 Weeks</SelectItem>
                    <SelectItem value="urgent">Urgent (24-48 hrs)</SelectItem>
                    <SelectItem value="emergency">Emergency (ASAP)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label className="text-xs">Preferred Date (optional)</Label>
              <Input type="date" value={reqDate} onChange={e => setReqDate(e.target.value)} />
            </div>
            <div>
              <Label className="text-xs">Notes</Label>
              <Textarea placeholder="Any additional details..." rows={3} value={reqNotes} onChange={e => setReqNotes(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t">
            <Button variant="outline" onClick={() => setRequestOpen(false)}>Cancel</Button>
            <Button
              disabled={!reqServiceType || reqSaving}
              onClick={handleServiceRequest}
              className="gap-1.5"
            >
              {reqSaving ? "Submitting…" : "Submit Request"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Compose Dialog */}
      <Dialog open={composeOpen} onOpenChange={open => { setComposeOpen(open); if (!open) setAttachments([]); }}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Send className="size-5 text-primary" /> New Message
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto space-y-4">
            <div>
              <Label className="text-xs">To</Label>
              <Select value={toId} onValueChange={setToId}>
                <SelectTrigger><SelectValue placeholder="Select recipient..." /></SelectTrigger>
                <SelectContent>
                  {empRecipients.map(r => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.name} · {r.role}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-[10px] text-muted-foreground mt-1">
                You can message the Manager or Supervisor directly.
              </p>
            </div>
            <div>
              <Label className="text-xs">Subject</Label>
              <Input placeholder="Message subject..." value={subject} onChange={e => setSubject(e.target.value)} />
            </div>
            <div>
              <Label className="text-xs">Message</Label>
              <Textarea placeholder="Write your message..." rows={4} value={body} onChange={e => setBody(e.target.value)} />
            </div>
            <div>
              <Label className="text-xs">Attachments</Label>
              <div className="flex gap-2 mt-1">
                <Button variant="outline" size="sm" className="gap-1.5 text-xs h-8" onClick={() => fileAttachRef.current?.click()}>
                  <Paperclip className="size-3" /> Choose Files
                </Button>
                <input ref={fileAttachRef} type="file" className="hidden" multiple onChange={handleFileSelect} />
              </div>
              {attachments.length > 0 && (
                <div className="mt-2 space-y-1.5">
                  {attachments.map((att, i) => (
                    <div key={i} className="flex items-center gap-2 p-2 rounded bg-muted/50">
                      <FileText className="size-3.5 text-red-500 shrink-0" />
                      <span className="text-xs flex-1 truncate">{att.name}</span>
                      <span className="text-[10px] text-muted-foreground">{att.size}</span>
                      <button onClick={() => setAttachments(prev => prev.filter((_, j) => j !== i))} className="text-muted-foreground hover:text-destructive">
                        <X className="size-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t">
            <Button variant="outline" onClick={() => { setComposeOpen(false); setAttachments([]); }}>Cancel</Button>
            <Button className="gap-1.5" disabled={!toId || !subject.trim() || !body.trim()} onClick={handleSend}>
              <Send className="size-3.5" /> Send Message
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Inline Doc Viewer */}
      <DocViewerDialog
        open={docViewOpen}
        fileName={viewingFile}
        onClose={() => setDocViewOpen(false)}
      />

      {/* AI Invoice Scanner */}
      <ScanInvoiceDialog open={scanOpen} onClose={() => setScanOpen(false)} />
    </div>
  );
}
