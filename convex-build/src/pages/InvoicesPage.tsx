import React, { useState, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useMutation, useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { ConvexInvoice, ConvexCustomer, ConvexEmployee } from "@/lib/convex-types";
import {
  FileText, Plus, X, ChevronDown, ChevronUp, Bot, Scan,
  Send, CheckCircle2, RefreshCw, DollarSign, Edit3, Loader2,
  ImageIcon, AlertCircle, Briefcase, Download, Bookmark, Star, Search,
} from "lucide-react";
import { toast } from "sonner";
import { formatCurrency, statusColor } from "@/lib/utils";
import { downloadInvoicePdf } from "@/lib/docDownload";
import ReactMarkdown from "react-markdown";
import { Sheet, SheetContent } from "@/components/ui/sheet";

type Tab = "list" | "scan" | "ai";
type ScannedInvoice = {
  invoiceNumber?: string | null; vendorName?: string | null;
  customerName?: string | null; customerAddress?: string | null;
  invoiceDate?: string | null; dueDate?: string | null;
  lineItems?: Array<{ description: string; quantity: number; unitPrice: number; total: number }>;
  subtotal?: number | null; taxAmount?: number | null; totalAmount?: number;
  notes?: string | null; serviceType?: string | null;
  parseError?: boolean; raw?: string;
};

const WELCOME_MSG = { role: "assistant" as const, content: "Hi! I'm your billing assistant. I can help you:\n\n- **Generate invoices** for completed jobs\n- **Track outstanding** invoices and balances\n- **Mark invoices** as sent or paid\n- **Summarize** your billing status\n\nWhat would you like to do?" };

export function InvoicesPage() {
  const [tab, setTab] = useState<Tab>("list");
  // Lifted here so chat persists when switching tabs
  const [aiMessages, setAiMessages] = useState<Array<{role:"user"|"assistant";content:string}>>([WELCOME_MSG]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <FileText className="size-6 text-red-600" /> Invoices
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Billing, AI scanner & invoice management</p>
        </div>
        <div className="flex gap-2">
          <TabBtn active={tab === "list"} onClick={() => setTab("list")} icon={<FileText className="size-4" />} label="Invoice List" />
          <TabBtn active={tab === "scan"} onClick={() => setTab("scan")} icon={<Scan className="size-4" />} label="AI Scanner" />
          <TabBtn active={tab === "ai"}   onClick={() => setTab("ai")}   icon={<Bot className="size-4" />}  label="AI Billing" />
        </div>
      </div>
      {tab === "list" && <InvoiceListTab />}
      {tab === "scan" && <ScanInvoiceTab />}
      {tab === "ai"   && <AIBillingTab messages={aiMessages} setMessages={setAiMessages} onClear={() => setAiMessages([WELCOME_MSG])} />}
    </div>
  );
}

function TabBtn({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button onClick={onClick} className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors
      ${active ? "bg-red-600 text-white" : "border hover:bg-gray-50 dark:hover:bg-gray-800 dark:bg-gray-800 text-gray-600 dark:text-gray-400"}`}>
      {icon} {label}
    </button>
  );
}

// ── Invoice Editor Modal (create + edit) ─────────────────────────────────────
type LineItem = { service: string; quantity: number; rate: number; total: number };

type InvoicePrefill = {
  customerId?: string; customerName?: string;
  jobId?: string; techId?: string;
  lines?: LineItem[]; notes?: string;
};

function InvoiceEditorModal({
  invoice, customers, employees, onClose, prefill, open = true,
}: {
  invoice: ConvexInvoice | null;
  customers: ConvexCustomer[];
  employees: ConvexEmployee[];
  onClose: () => void;
  prefill?: InvoicePrefill;
  open?: boolean;
}) {
  const { user: _invoiceUser } = useAuth();
  const _orgId = _invoiceUser?.organizationId as any;
  const createInvoice = useMutation(api.invoices.create);
  const updateInvoice = useMutation(api.invoices.update);
  const isEdit = invoice !== null;

  const [customerId, setCustomerId] = useState(isEdit ? String(invoice.customerId) : (prefill?.customerId ?? ""));
  const [techId,     setTechId]     = useState(isEdit ? String(invoice.techId ?? "") : (prefill?.techId ?? ""));
  const [notes,      setNotes]      = useState<string>(isEdit ? ((invoice as any).notes ?? "") : (prefill?.notes ?? ""));
  const [status,     setStatus]     = useState(isEdit ? invoice.status : "draft");
  const [poNumber,   setPoNumber]   = useState<string>(isEdit ? ((invoice as any).poNumber ?? "") : "");
  const [lines, setLines] = useState<LineItem[]>(() => {
    if (isEdit && invoice.lineItems?.length) {
      return invoice.lineItems.map((li: { service: string; quantity: number; rate: number; total: number }) => ({ service: li.service, quantity: li.quantity, rate: li.rate, total: li.total }));
    }
    if (prefill?.lines?.length) return prefill.lines;
    return [{ service: "", quantity: 1, rate: 0, total: 0 }];
  });
  const [saving, setSaving] = useState(false);

  const runningTotal = parseFloat(lines.reduce((s, l) => s + l.quantity * l.rate, 0).toFixed(2));

  function updateLine(idx: number, field: keyof LineItem, value: string | number) {
    setLines(prev => prev.map((l, i) => {
      if (i !== idx) return l;
      const next = { ...l, [field]: value };
      next.total = parseFloat((next.quantity * next.rate).toFixed(2));
      return next;
    }));
  }

  async function handleSave() {
    if (!isEdit && !customerId) { toast.error("Customer is required"); return; }
    const validLines = lines.filter(l => l.service.trim());
    if (!validLines.length) { toast.error("Add at least one line item"); return; }
    const totalAmount = parseFloat(validLines.reduce((s, l) => s + l.quantity * l.rate, 0).toFixed(2));
    setSaving(true);
    try {
      if (isEdit) {
        await updateInvoice({
          id: invoice._id,
          lineItems:   validLines,
          totalAmount,
          techId:      techId    ? techId    as Id<"employees"> : undefined,
          notes:       notes     || undefined,
          status,
          poNumber:    poNumber  || undefined,
        });
        toast.success("Invoice updated");
      } else {
        await createInvoice({
          customerId:     customerId as Id<"customers">,
          jobId:          prefill?.jobId ? prefill.jobId as Id<"jobs"> : undefined,
          lineItems:      validLines,
          totalAmount,
          techId:         techId    ? techId    as Id<"employees"> : undefined,
          notes:          notes     || undefined,
          status,
          poNumber:       poNumber  || undefined,
          organizationId: _orgId,
        });
        toast.success("Invoice created");
      }
      onClose();
    } catch (e) { toast.error(String(e)); }
    finally { setSaving(false); }
  }

  return (
    <Sheet open={open} onOpenChange={o => !o && onClose()}>
      <SheetContent side="right" className="w-full sm:max-w-2xl flex flex-col p-0 gap-0 overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b shrink-0">
          <div>
            <h2 className="font-bold text-lg flex items-center gap-2">
              <FileText className="size-5 text-red-600" />
              {isEdit ? invoice.invoiceNumber : "New Invoice"}
            </h2>
            {isEdit && (
              <p className="text-xs text-gray-400 mt-0.5">
                {invoice.customerName}
                {invoice.techName ? ` · ${invoice.techName}` : ""}
                {" · created "}{new Date(invoice._creationTime).toLocaleDateString()}
              </p>
            )}
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 dark:bg-gray-800">
            <X className="size-5 text-gray-400" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-5 space-y-4 flex-1">

          {/* Customer / Tech / Status row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {isEdit ? (
              <div>
                <label className="text-xs font-semibold text-gray-600 dark:text-gray-400 block mb-1">Customer</label>
                <div className="border rounded-lg px-3 py-2 text-sm bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 font-medium">{invoice.customerName}</div>
              </div>
            ) : prefill?.customerId ? (
              <div>
                <label className="text-xs font-semibold text-gray-600 dark:text-gray-400 block mb-1">Customer</label>
                <div className="border rounded-lg px-3 py-2 text-sm bg-amber-50 border-amber-200 text-gray-800 dark:text-gray-200 font-medium flex items-center justify-between">
                  <span>{prefill.customerName ?? customers.find(c => c._id === customerId)?.name ?? "Customer"}</span>
                  <span className="text-[10px] text-amber-600 font-normal bg-amber-100 px-1.5 py-0.5 rounded">from job</span>
                </div>
              </div>
            ) : (
              <div>
                <label className="text-xs font-semibold text-gray-600 dark:text-gray-400 block mb-1">Customer *</label>
                <select value={customerId} onChange={e => setCustomerId(e.target.value)}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500">
                  <option value="">Select customer…</option>
                  {customers.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}
                </select>
              </div>
            )}
            <div>
              <label className="text-xs font-semibold text-gray-600 dark:text-gray-400 block mb-1">Technician</label>
              <select value={techId} onChange={e => setTechId(e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500">
                <option value="">None</option>
                {employees.map(e => <option key={e._id} value={e._id}>{e.name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-600 dark:text-gray-400 block mb-1">Status</label>
              <select value={status} onChange={e => setStatus(e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500">
                <option value="draft">Draft</option>
                <option value="sent">Sent</option>
                <option value="paid">Paid</option>
              </select>
            </div>
          </div>

          {/* PO number */}
          <div>
            <label className="text-xs font-semibold text-gray-600 dark:text-gray-400 block mb-1">
              PO Number <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <input value={poNumber} onChange={e => setPoNumber(e.target.value)}
              placeholder="Customer purchase order reference"
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500" />
          </div>

          {/* Line items */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-gray-600 dark:text-gray-400">Line Items</label>
              <button onClick={() => setLines(p => [...p, { service: "", quantity: 1, rate: 0, total: 0 }])}
                className="flex items-center gap-1 text-xs text-red-600 font-medium border border-red-200 bg-red-50 px-2.5 py-1 rounded-lg hover:bg-red-100">
                <Plus className="size-3" /> Add Line
              </button>
            </div>

            {/* Column headers */}
            <div className="grid gap-2 px-1 text-[10px] text-gray-400 uppercase font-semibold"
                 style={{ gridTemplateColumns: "1fr 60px 88px 72px 28px" }}>
              <span>Description</span>
              <span className="text-center">Qty</span>
              <span className="text-right">Rate ($)</span>
              <span className="text-right">Total</span>
              <span />
            </div>

            {lines.map((line, idx) => (
              <div key={idx} className="grid gap-2 items-center"
                   style={{ gridTemplateColumns: "1fr 60px 88px 72px 28px" }}>
                <input
                  value={line.service}
                  onChange={e => updateLine(idx, "service", e.target.value)}
                  placeholder="Service / description"
                  className="border rounded-lg px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                />
                <input
                  type="number" min="0.01" step="any" value={line.quantity}
                  onChange={e => updateLine(idx, "quantity", Number(e.target.value))}
                  className="border rounded-lg px-2 py-1.5 text-sm text-center focus:outline-none focus:ring-2 focus:ring-red-500"
                />
                <input
                  type="number" min="0" step="any" value={line.rate}
                  onChange={e => updateLine(idx, "rate", Number(e.target.value))}
                  className="border rounded-lg px-2 py-1.5 text-sm text-right focus:outline-none focus:ring-2 focus:ring-red-500"
                />
                <span className="text-sm font-semibold text-right text-gray-700 dark:text-gray-300 pr-1">
                  {formatCurrency(line.quantity * line.rate)}
                </span>
                <button onClick={() => setLines(p => p.filter((_, i) => i !== idx))}
                  disabled={lines.length === 1}
                  className="p-1 rounded hover:bg-red-50 text-gray-300 hover:text-red-500 disabled:opacity-20 transition-colors">
                  <X className="size-3.5" />
                </button>
              </div>
            ))}

            {/* Total */}
            <div className="flex justify-end items-center gap-3 pt-2 border-t mt-1">
              <span className="text-sm text-gray-500 dark:text-gray-400">Invoice Total</span>
              <span className="text-2xl font-bold text-gray-900 dark:text-white">{formatCurrency(runningTotal)}</span>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="text-xs font-semibold text-gray-600 dark:text-gray-400 block mb-1">Notes</label>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={3}
              placeholder="Payment terms, special instructions, work summary…"
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 resize-none" />
          </div>
        </div>

        {/* Footer */}
        <div className="flex gap-2 p-5 border-t shrink-0">
          <button onClick={onClose} className="flex-1 border rounded-lg py-2.5 text-sm hover:bg-gray-50 dark:hover:bg-gray-800 dark:bg-gray-800">
            Cancel
          </button>
          {isEdit && (
            <button
              onClick={() => downloadInvoicePdf({
                invoiceNumber: invoice.invoiceNumber,
                customerName:  invoice.customerName,
                customerAddress: (invoice as any).customerAddress,
                techName:      invoice.techName,
                status:        invoice.status,
                totalAmount:   invoice.totalAmount,
                lineItems:     invoice.lineItems,
                notes:         (invoice as any).notes,
                poNumber:      (invoice as any).poNumber,
              })}
              className="flex items-center gap-1.5 border rounded-lg py-2.5 px-4 text-sm hover:bg-gray-50 dark:hover:bg-gray-800 dark:bg-gray-800 text-gray-600 dark:text-gray-400 font-medium"
            >
              <Download className="size-3.5" /> PDF
            </button>
          )}
          <button onClick={handleSave} disabled={saving}
            className="flex-[2] bg-red-600 text-white rounded-lg py-2.5 text-sm font-bold hover:bg-red-700 disabled:opacity-50">
            {saving ? (isEdit ? "Saving…" : "Creating…") : (isEdit ? "Save Changes" : "Create Invoice")}
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ── Job Preview Modal ─────────────────────────────────────────────────────────
function JobPreviewModal({
  job, onClose, onCreateInvoice,
}: {
  job: any;
  onClose: () => void;
  onCreateInvoice: () => void;
}) {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-lg shadow-2xl max-h-[90vh] flex flex-col"
           onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b shrink-0">
          <div className="min-w-0">
            <h2 className="font-bold text-lg truncate">{job.customerName}</h2>
            <p className="text-xs text-gray-400 mt-0.5">
              {job.serviceType?.replace(/_/g, " ")}
              {job.scheduledDate ? ` · ${job.scheduledDate}` : ""}
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 dark:bg-gray-800 shrink-0 ml-3">
            <X className="size-5 text-gray-400" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-5 space-y-4 flex-1">

          {/* Completion badge */}
          <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3">
            <CheckCircle2 className="size-5 text-emerald-600 shrink-0" />
            <div>
              <p className="font-semibold text-emerald-800 text-sm">Job Completed</p>
              <p className="text-xs text-emerald-600">Ready to invoice</p>
            </div>
          </div>

          {/* Details grid */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-gray-50 dark:bg-gray-800 rounded-xl border p-3 space-y-0.5">
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Service</p>
              <p className="text-sm font-semibold text-gray-800 dark:text-gray-200 capitalize">{job.serviceType?.replace(/_/g, " ") ?? "—"}</p>
            </div>
            <div className="bg-gray-50 dark:bg-gray-800 rounded-xl border p-3 space-y-0.5">
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Date</p>
              <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">{job.scheduledDate ?? "—"}</p>
            </div>
            <div className="bg-gray-50 dark:bg-gray-800 rounded-xl border p-3 space-y-0.5">
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Technician</p>
              <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">{job.employeeName ?? "—"}</p>
            </div>
            <div className="bg-gray-50 dark:bg-gray-800 rounded-xl border p-3 space-y-0.5">
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Revenue</p>
              <p className="text-sm font-bold text-gray-900 dark:text-white">{formatCurrency(job.revenue ?? 0)}</p>
            </div>
          </div>

          {/* Location */}
          {(job.customerAddress || job.locationName) && (
            <div className="bg-gray-50 dark:bg-gray-800 rounded-xl border p-3 space-y-1">
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Location</p>
              {job.locationName && <p className="text-sm font-medium text-gray-800 dark:text-gray-200">{job.locationName}</p>}
              {job.customerAddress && <p className="text-xs text-gray-500 dark:text-gray-400">{job.customerAddress}</p>}
            </div>
          )}

          {/* Field notes */}
          {job.notes && (
            <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 space-y-1">
              <p className="text-[10px] font-semibold text-blue-400 uppercase tracking-wide">Field Notes</p>
              <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap leading-relaxed">{job.notes}</p>
            </div>
          )}

          {!job.notes && (
            <p className="text-xs text-gray-400 italic text-center py-2">No field notes were left for this job.</p>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-2 p-5 border-t shrink-0">
          <button onClick={onClose} className="flex-1 border rounded-lg py-2.5 text-sm hover:bg-gray-50 dark:hover:bg-gray-800 dark:bg-gray-800">
            Close
          </button>
          <button
            onClick={() => { onClose(); onCreateInvoice(); }}
            className="flex-[2] bg-amber-600 text-white rounded-lg py-2.5 text-sm font-bold hover:bg-amber-700 flex items-center justify-center gap-2">
            <FileText className="size-4" /> Create Invoice for This Job
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Tab 1: Invoice List ────────────────────────────────────────────────────
function InvoiceListTab() {
  const { user } = useAuth();
  const orgId = user?.organizationId as any;
  const invoices  = (useQuery(api.invoices.list, { organizationId: orgId }) ?? []) as ConvexInvoice[];
  const customers = (useQuery(api.customers.list, { organizationId: orgId }) ?? []) as ConvexCustomer[];
  const employees = (useQuery(api.employees.list, { organizationId: orgId }) ?? []) as ConvexEmployee[];
  const jobs      = (useQuery(api.jobs.list, { organizationId: orgId })  ?? []) as any[];
  const updateInvoice = useMutation(api.invoices.update);
  const createInvoice = useMutation(api.invoices.create);
  const deleteInvoice = useMutation(api.invoices.remove);
  const [editing,      setEditing]      = useState<ConvexInvoice | "new" | null>(null);
  const [viewingJob,   setViewingJob]   = useState<any>(null);
  const [invoicingJob, setInvoicingJob] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState<"all"|"draft"|"sent"|"paid">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkSaving, setBulkSaving] = useState(false);

  const filtered = (filter === "all" ? invoices : invoices.filter(i => i.status === filter))
    .filter(inv => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.trim().toLowerCase();
      return (
        (inv.invoiceNumber ?? "").toLowerCase().includes(q) ||
        (inv.customerName ?? "").toLowerCase().includes(q) ||
        ((inv as any).techName ?? "").toLowerCase().includes(q) ||
        String(inv.totalAmount).includes(q) ||
        ((inv as any).locationName ?? "").toLowerCase().includes(q) ||
        (inv.status ?? "").toLowerCase().includes(q)
      );
    });

  const toggleSelect = (id: string) => setSelectedIds(prev => {
    const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next;
  });
  const toggleAll = () => {
    if (selectedIds.size > 0 && selectedIds.size >= filtered.length) setSelectedIds(new Set());
    else setSelectedIds(new Set(filtered.map(i => i._id)));
  };
  async function bulkDelete() {
    if (!confirm(`Delete ${selectedIds.size} invoice${selectedIds.size !== 1 ? "s" : ""}? This cannot be undone.`)) return;
    setBulkSaving(true);
    try {
      await Promise.all([...selectedIds].map(id => deleteInvoice({ id: id as Id<"invoices"> })));
      toast.success(`Deleted ${selectedIds.size} invoice${selectedIds.size !== 1 ? "s" : ""}`);
      setSelectedIds(new Set());
    } catch (e) { toast.error(String(e)); } finally { setBulkSaving(false); }
  }
  async function bulkUpdateStatus(status: string) {
    setBulkSaving(true);
    try {
      await Promise.all([...selectedIds].map(id => updateInvoice({ id: id as Id<"invoices">, status })));
      toast.success(`${selectedIds.size} invoice${selectedIds.size !== 1 ? "s" : ""} marked ${status}`);
      setSelectedIds(new Set());
    } catch (e) { toast.error(String(e)); }
    finally { setBulkSaving(false); }
  }
  const totals = {
    draft: invoices.filter(i => i.status === "draft").reduce((s,i) => s + i.totalAmount, 0),
    sent:  invoices.filter(i => i.status === "sent").reduce((s,i) => s + i.totalAmount, 0),
    paid:  invoices.filter(i => i.status === "paid").reduce((s,i) => s + i.totalAmount, 0),
  };

  async function updateStatus(id: Id<"invoices">, status: string) {
    try { await updateInvoice({ id, status }); toast.success(`Invoice marked ${status}`); }
    catch (e) { toast.error(String(e)); }
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        {([["Draft", totals.draft, "bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700"],["Sent", totals.sent, "bg-blue-50 border-blue-200"],["Paid", totals.paid, "bg-emerald-50 border-emerald-200"]] as const).map(([label, amount, cls]) => (
          <div key={label} className={`rounded-xl border p-4 ${cls}`}>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">{label}</p>
            <p className="text-xl font-bold">{formatCurrency(amount as number)}</p>
          </div>
        ))}
      </div>

      {/* ── Completed jobs awaiting invoice ───────────────────────────── */}
      {(() => {
        const invoiceJobIds = new Set(invoices.filter(i => i.jobId).map(i => String(i.jobId)));
        const uninvoiced = jobs.filter((j: any) => j.status === "completed" && !invoiceJobIds.has(String(j._id)));
        if (!uninvoiced.length) return null;
        return (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Briefcase className="size-4 text-amber-600" />
              <h3 className="font-semibold text-amber-800 text-sm">
                Completed Jobs Awaiting Invoice ({uninvoiced.length})
              </h3>
            </div>
            <div className="grid gap-2">
              {uninvoiced.map((job: any) => (
                <div key={job._id}
                  className="flex items-center justify-between bg-white dark:bg-gray-800 rounded-lg border border-amber-100 dark:border-amber-900/40 px-3 py-2 gap-2 flex-wrap cursor-pointer hover:bg-amber-50/60 dark:hover:bg-amber-950/30 transition-colors"
                  onClick={() => setViewingJob(job)}>
                  <div className="text-sm min-w-0">
                    <span className="font-medium">{job.customerName ?? "Customer"}</span>
                    <span className="text-gray-400 mx-1.5">·</span>
                    <span className="text-gray-600 dark:text-gray-400 capitalize">{job.serviceType?.replace(/_/g, " ")}</span>
                    {job.locationName && <span className="text-gray-400 text-xs ml-2 hidden sm:inline">{job.locationName}</span>}
                    {job.scheduledDate && <span className="text-gray-400 text-xs ml-2">{job.scheduledDate}</span>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0" onClick={e => e.stopPropagation()}>
                    <span className="font-semibold text-sm">{formatCurrency(job.revenue ?? 0)}</span>
                    <button
                      onClick={() => setInvoicingJob(job)}
                      className="text-xs px-3 py-1.5 rounded-lg bg-amber-600 text-white hover:bg-amber-700 font-medium flex items-center gap-1"
                    >
                      <Plus className="size-3" /> Invoice
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex rounded-lg border overflow-hidden text-sm">
          {(["all","draft","sent","paid"] as const).map(f => (
            <button key={f} onClick={() => setFilter(f)}
              className={`px-3 py-1.5 capitalize font-medium ${filter === f ? "bg-red-600 text-white" : "hover:bg-gray-50 dark:hover:bg-gray-800 dark:bg-gray-800"}`}>
              {f}
            </button>
          ))}
        </div>
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-gray-400 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search invoices…"
            className="pl-8 pr-3 py-1.5 text-sm border rounded-lg w-52 focus:outline-none focus:ring-2 focus:ring-red-500 dark:bg-gray-800 dark:border-gray-700 dark:text-gray-200 dark:placeholder-gray-500"
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
              <X className="size-3.5" />
            </button>
          )}
        </div>
        <div className="ml-auto">
          <button onClick={() => setEditing("new")}
            className="flex items-center gap-2 bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-red-700">
            <Plus className="size-4" /> New Invoice
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-xl border dark:border-gray-700 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-800 text-xs text-gray-500 dark:text-gray-400 uppercase"><tr>
              <th className="px-4 py-3 w-10">
                <input type="checkbox" className="rounded"
                  checked={selectedIds.size > 0 && selectedIds.size >= filtered.length}
                  onChange={toggleAll}
                  ref={el => { if (el) el.indeterminate = selectedIds.size > 0 && selectedIds.size < filtered.length; }}
                />
              </th>
              <th className="px-4 py-3 text-left">Invoice #</th>
              <th className="px-4 py-3 text-left">Customer</th>
              <th className="px-4 py-3 text-left hidden md:table-cell">Technician</th>
              <th className="px-4 py-3 text-right">Amount</th>
              <th className="px-4 py-3 text-center">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr></thead>
            <tbody className="divide-y">
              {filtered.length === 0 && (
                <tr><td colSpan={7} className="text-center py-12 text-gray-400">No invoices</td></tr>
              )}
              {filtered.map(inv => (
                <tr key={inv._id}
                    className={`hover:bg-red-50/40 cursor-pointer transition-colors ${selectedIds.has(inv._id) ? "bg-blue-50/60" : ""}`}
                    onClick={() => setEditing(inv)}>
                  <td className="px-4 py-3 w-10" onClick={e => { e.stopPropagation(); toggleSelect(inv._id); }}>
                    <input type="checkbox" className="rounded" checked={selectedIds.has(inv._id)} onChange={() => toggleSelect(inv._id)} />
                  </td>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-red-700">{inv.invoiceNumber}</td>
                  <td className="px-4 py-3 font-medium">{inv.customerName}</td>
                  <td className="px-4 py-3 text-gray-500 dark:text-gray-400 hidden md:table-cell">{inv.techName ?? "—"}</td>
                  <td className="px-4 py-3 text-right font-semibold">{formatCurrency(inv.totalAmount)}</td>
                  <td className="px-4 py-3 text-center">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColor(inv.status)}`}>
                      {inv.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right" onClick={e => e.stopPropagation()}>
                    <div className="flex justify-end items-center gap-1">
                      {inv.status === "draft" && (
                        <button onClick={() => updateStatus(inv._id, "sent")}
                          className="text-xs px-2 py-1 rounded bg-blue-100 text-blue-700 hover:bg-blue-200 flex items-center gap-1"
                          title="Makes it visible in the customer portal">
                          <Send className="size-3" /> Send
                        </button>
                      )}
                      {inv.status === "sent" && (
                        <button onClick={() => updateStatus(inv._id, "paid")}
                          className="text-xs px-2 py-1 rounded bg-emerald-100 text-emerald-700 hover:bg-emerald-200 flex items-center gap-1">
                          <CheckCircle2 className="size-3" /> Paid
                        </button>
                      )}
                      <button
                        onClick={() => downloadInvoicePdf({
                          invoiceNumber:   inv.invoiceNumber,
                          customerName:    inv.customerName,
                          customerAddress: (inv as any).customerAddress,
                          techName:        inv.techName,
                          status:          inv.status,
                          totalAmount:     inv.totalAmount,
                          lineItems:       inv.lineItems,
                          notes:           (inv as any).notes,
                          poNumber:        (inv as any).poNumber,
                          scheduledDate:   (inv as any).scheduledDate,
                        })}
                        className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 dark:bg-gray-800 rounded-lg" title="Download PDF">
                        <Download className="size-3.5 text-gray-500 dark:text-gray-400" />
                      </button>
                      <button onClick={() => setEditing(inv)}
                        className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 dark:bg-gray-800 rounded-lg text-gray-400 hover:text-gray-700 dark:text-gray-300" title="Edit invoice">
                        <Edit3 className="size-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bulk action toolbar */}
      {selectedIds.size > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 bg-gray-900 text-white px-4 py-3 rounded-2xl shadow-2xl ring-1 ring-white/10">
          <span className="text-sm font-semibold pr-2 border-r border-white/20">
            {selectedIds.size} selected
          </span>
          <button onClick={() => bulkUpdateStatus("sent")} disabled={bulkSaving}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-500 hover:bg-blue-600 text-sm font-medium disabled:opacity-50">
            <Send className="size-3.5" /> Mark Sent
          </button>
          <button onClick={() => bulkUpdateStatus("paid")} disabled={bulkSaving}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-sm font-medium disabled:opacity-50">
            <CheckCircle2 className="size-3.5" /> Mark Paid
          </button>
          <button onClick={bulkDelete} disabled={bulkSaving}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-700 hover:bg-red-800 text-sm font-medium disabled:opacity-50">
            🗑 Delete
          </button>
          <button onClick={() => setSelectedIds(new Set())}
            className="p-1.5 rounded-lg hover:bg-white/10 ml-1">
            <X className="size-4" />
          </button>
        </div>
      )}

      {/* Job preview modal */}
      {viewingJob && (
        <JobPreviewModal
          job={viewingJob}
          onClose={() => setViewingJob(null)}
          onCreateInvoice={() => setInvoicingJob(viewingJob)}
        />
      )}

      {/* Invoice editor opened from a job (+ Invoice button) */}
      {invoicingJob && (
        <InvoiceEditorModal
          invoice={null}
          customers={customers}
          employees={employees}
          onClose={() => setInvoicingJob(null)}
          prefill={{
            customerId:   String(invoicingJob.customerId),
            customerName: invoicingJob.customerName,
            jobId:        String(invoicingJob._id),
            techId:       invoicingJob.employeeId ? String(invoicingJob.employeeId) : undefined,
            lines: [{
              service:  (invoicingJob.serviceType ?? "Service").replace(/_/g, " "),
              quantity: 1,
              rate:     invoicingJob.revenue ?? 0,
              total:    invoicingJob.revenue ?? 0,
            }],
            notes: invoicingJob.notes || undefined,
          }}
        />
      )}

      {/* Invoice editor opened from table row or New Invoice button */}
      <InvoiceEditorModal
        open={editing !== null}
        key={editing === null ? "closed" : editing === "new" ? "new" : editing._id}
        invoice={editing !== null && editing !== "new" ? editing : null}
        customers={customers}
        employees={employees}
        onClose={() => setEditing(null)}
      />
    </div>
  );
}

// ─── Tab 2: AI Scanner ──────────────────────────────────────────────────────
function ScanInvoiceTab() {
  const { user } = useAuth();
  const orgId = user?.organizationId as any;
  const customers         = (useQuery(api.customers.list, { organizationId: orgId }) ?? []) as ConvexCustomer[];
  const employees         = (useQuery(api.employees.list, { organizationId: orgId }) ?? []) as ConvexEmployee[];
  const scanInvoice       = useAction(api.ai.scanInvoice);
  const createInvoice     = useMutation(api.invoices.create);
  const saveDefaultItems  = useMutation(api.invoices.saveDefaultLineItems);
  const fileRef  = useRef<HTMLInputElement>(null);
  const [scanning,  setScanning]  = useState(false);
  const [preview,   setPreview]   = useState<string | null>(null);
  const [parsed,    setParsed]    = useState<ScannedInvoice | null>(null);
  const [saving,    setSaving]    = useState(false);
  const [tmplSaved, setTmplSaved] = useState(false);
  const [editedCustomerId, setEditedCustomerId] = useState("");
  const [editedTechId,     setEditedTechId]     = useState("");
  const [editedNotes,      setEditedNotes]      = useState("");
  const [editedTotal,      setEditedTotal]      = useState(0);
  const [editedItems,      setEditedItems]      = useState<Array<{description:string;quantity:number;unitPrice:number;total:number}>>([]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { setPreview(reader.result as string); setParsed(null); };
    reader.readAsDataURL(file);
  }

  async function handleScan() {
    if (!preview) { toast.error("Please select an invoice image first"); return; }
    setScanning(true);
    try {
      const result = await scanInvoice({ imageDataUrl: preview }) as ScannedInvoice;
      if (result.parseError) { toast.error("Could not parse invoice — try a clearer image"); return; }
      setParsed(result);
      const items = result.lineItems?.map(li => ({ description: li.description, quantity: li.quantity ?? 1, unitPrice: li.unitPrice ?? 0, total: li.total ?? 0 }))
        ?? [{ description: result.serviceType ?? "Service", quantity: 1, unitPrice: result.totalAmount ?? 0, total: result.totalAmount ?? 0 }];
      setEditedItems(items);
      setEditedTotal(result.totalAmount ?? 0);
      setEditedNotes(result.notes ?? "");
      if (result.customerName) {
        const match = (customers as ConvexCustomer[]).find(c => c.name.toLowerCase().includes(result.customerName!.toLowerCase().substring(0, 6)));
        if (match) setEditedCustomerId(match._id);
      }
      toast.success("Invoice analyzed — review and edit below");
    } catch (e) { toast.error(String(e)); } finally { setScanning(false); }
  }

  function recalc() {
    const t = editedItems.reduce((s, li) => s + li.quantity * li.unitPrice, 0);
    setEditedTotal(parseFloat(t.toFixed(2)));
    setEditedItems(p => p.map(li => ({ ...li, total: parseFloat((li.quantity * li.unitPrice).toFixed(2)) })));
  }

  async function handleSave() {
    if (!editedCustomerId) { toast.error("Please select a customer"); return; }
    if (!editedItems.length) { toast.error("At least one line item required"); return; }
    setSaving(true);
    try {
      await createInvoice({ customerId: editedCustomerId as Id<"customers">, lineItems: editedItems.map(li => ({ service: li.description, quantity: li.quantity, rate: li.unitPrice, total: li.total })), totalAmount: editedTotal, techId: editedTechId ? editedTechId as Id<"employees"> : undefined, notes: editedNotes || undefined, organizationId: orgId });
      toast.success("Invoice saved from scan!"); setParsed(null); setPreview(null);
      if (fileRef.current) fileRef.current.value = "";
    } catch (e) { toast.error(String(e)); } finally { setSaving(false); }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <div className="space-y-4">
        <div className="bg-white dark:bg-gray-900 border dark:border-gray-700 rounded-xl p-5">
          <h2 className="font-semibold mb-3 flex items-center gap-2"><Scan className="size-4 text-red-600" /> Upload Invoice Image</h2>
          <div onClick={() => fileRef.current?.click()}
            className="border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-xl p-8 flex flex-col items-center gap-3 cursor-pointer hover:border-red-300 hover:bg-red-50/30 transition-colors">
            {preview ? <img src={preview} alt="Invoice" className="max-h-64 rounded-lg object-contain" />
              : <><ImageIcon className="size-12 text-gray-300" /><p className="text-sm text-gray-500 dark:text-gray-400 text-center">Click to upload invoice<br /><span className="text-xs text-gray-400">JPG, PNG, WebP</span></p></>}
          </div>
          <input ref={fileRef} type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
          <div className="flex gap-2 mt-3">
            {preview && <button onClick={() => { setPreview(null); setParsed(null); if (fileRef.current) fileRef.current.value = ""; }} className="flex-1 border rounded-lg py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-800 dark:bg-gray-800">Clear</button>}
            <button onClick={handleScan} disabled={!preview || scanning}
              className="flex-1 bg-red-600 text-white rounded-lg py-2.5 text-sm font-semibold hover:bg-red-700 disabled:opacity-50 flex items-center justify-center gap-2">
              {scanning ? <><Loader2 className="size-4 animate-spin" /> Analyzing…</> : <><Bot className="size-4" /> Analyze Invoice</>}
            </button>
          </div>
        </div>
        {parsed && (
          <div className="space-y-2">
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-xs">
              <p className="font-semibold text-blue-800 mb-2 flex items-center gap-1"><CheckCircle2 className="size-3.5" /> AI Extracted:</p>
              <div className="grid grid-cols-2 gap-1 text-blue-700">
                {parsed.invoiceNumber && <><span className="font-medium">Invoice #:</span><span>{parsed.invoiceNumber}</span></>}
                {parsed.vendorName    && <><span className="font-medium">Vendor:</span><span>{parsed.vendorName}</span></>}
                {parsed.customerName  && <><span className="font-medium">Customer:</span><span>{parsed.customerName}</span></>}
                {parsed.invoiceDate   && <><span className="font-medium">Date:</span><span>{parsed.invoiceDate}</span></>}
                {parsed.totalAmount != null && <><span className="font-medium">Total:</span><span className="font-bold">{formatCurrency(parsed.totalAmount)}</span></>}
              </div>
            </div>
            <button
              onClick={async () => {
                const items = editedItems.map(li => ({ description: li.description }));
                if (!items.length) { toast.error("No line items to save"); return; }
                try {
                  await saveDefaultItems({ items });
                  setTmplSaved(true);
                  toast.success("Line items saved as invoice template — all future invoices will load these by default");
                } catch (e) { toast.error(String(e)); }
              }}
              className={`w-full flex items-center justify-center gap-2 text-sm py-2 rounded-xl border font-medium transition-colors
                ${tmplSaved ? "bg-green-50 border-green-300 text-green-700" : "bg-amber-50 border-amber-300 text-amber-700 hover:bg-amber-100"}`}
            >
              {tmplSaved
                ? <><CheckCircle2 className="size-4" /> Template Saved!</>
                : <><Bookmark className="size-4" /> Save Line Items as Invoice Template</>}
            </button>
          </div>
        )}
      </div>

      <div className="bg-white dark:bg-gray-900 border dark:border-gray-700 rounded-xl p-5 space-y-4">
        <h2 className="font-semibold flex items-center gap-2"><Edit3 className="size-4 text-red-600" /> Review & Edit</h2>
        {!parsed ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-gray-400">
            <Scan className="size-10 text-gray-200" />
            <p className="text-sm">Upload and analyze an invoice to see extracted data here</p>
          </div>
        ) : (
          <>
            <div><label className="text-xs font-semibold text-gray-600 dark:text-gray-400 block mb-1">Customer *</label>
            <select value={editedCustomerId} onChange={e => setEditedCustomerId(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500">
              <option value="">Select customer…</option>{customers.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select></div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-gray-600 dark:text-gray-400">Line Items</label>
                <button onClick={() => setEditedItems(p => [...p, { description:"", quantity:1, unitPrice:0, total:0 }])} className="text-xs text-red-600 hover:text-red-700 font-medium flex items-center gap-0.5"><Plus className="size-3" /> Add</button>
              </div>
              <div className="space-y-1.5">
                {editedItems.map((li, i) => (
                  <div key={i} className="grid grid-cols-12 gap-1 items-center">
                    <input value={li.description} onChange={e => { const n=[...editedItems]; n[i]={...n[i],description:e.target.value}; setEditedItems(n); }} placeholder="Description" className="col-span-5 border rounded px-2 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-red-400" />
                    <input type="number" value={li.quantity} onChange={e => { const n=[...editedItems]; n[i]={...n[i],quantity:Number(e.target.value)}; setEditedItems(n); recalc(); }} className="col-span-2 border rounded px-2 py-1.5 text-xs" placeholder="Qty" />
                    <input type="number" value={li.unitPrice} onChange={e => { const n=[...editedItems]; n[i]={...n[i],unitPrice:Number(e.target.value)}; setEditedItems(n); recalc(); }} className="col-span-3 border rounded px-2 py-1.5 text-xs" placeholder="Rate" />
                    <span className="col-span-1 text-xs font-medium text-right">${(li.quantity*li.unitPrice).toFixed(0)}</span>
                    <button onClick={() => setEditedItems(p => p.filter((_,j)=>j!==i))} className="col-span-1 text-gray-300 hover:text-red-500 flex justify-center"><X className="size-3.5" /></button>
                  </div>
                ))}
              </div>
            </div>
            <div><label className="text-xs font-semibold text-gray-600 dark:text-gray-400 block mb-1">Technician</label>
            <select value={editedTechId} onChange={e => setEditedTechId(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500">
              <option value="">None</option>{employees.map(e => <option key={e._id} value={e._id}>{e.name}</option>)}
            </select></div>
            <div><label className="text-xs font-semibold text-gray-600 dark:text-gray-400 block mb-1">Notes</label>
            <textarea value={editedNotes} onChange={e => setEditedNotes(e.target.value)} rows={2} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 resize-none" /></div>
            <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-3 flex items-center justify-between">
              <span className="text-sm text-gray-600 dark:text-gray-400">Total Amount</span>
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold">{formatCurrency(editedTotal)}</span>
                <button onClick={recalc} title="Recalculate" className="text-gray-400 hover:text-gray-600 dark:text-gray-400"><RefreshCw className="size-3.5" /></button>
              </div>
            </div>
            <button onClick={handleSave} disabled={saving}
              className="w-full bg-red-600 text-white rounded-xl py-3 font-semibold hover:bg-red-700 disabled:opacity-50 flex items-center justify-center gap-2">
              {saving ? <><Loader2 className="size-4 animate-spin" /> Saving…</> : <><DollarSign className="size-4" /> Create Invoice</>}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Tab 3: AI Billing Assistant ────────────────────────────────────────────
function AIBillingTab({
  messages,
  setMessages,
  onClear,
}: {
  messages: Array<{role:"user"|"assistant";content:string}>;
  setMessages: React.Dispatch<React.SetStateAction<Array<{role:"user"|"assistant";content:string}>>>;
  onClear: () => void;
}) {
  const { user } = useAuth();
  const orgId = user?.organizationId as any;
  const invoiceChat = useAction(api.ai.invoiceChat);
  const [input,   setInput]   = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const QUICK = [
    "List all draft invoices",
    "Show completed jobs needing invoices",
    "Summarize outstanding balance",
    "Generate invoice for a completed job",
  ];

  async function send(text: string) {
    if (!text.trim() || loading) return;
    const msg = text.trim();
    // Build history from all messages except the welcome message (assistant-only, index 0)
    const history = messages
      .slice(messages[0]?.role === "assistant" && messages.length === 1 ? 1 : 0)
      .filter(m => m.role === "user" || m.role === "assistant")
      .map(m => ({ role: m.role, content: m.content }));
    setMessages(p => [...p, { role: "user", content: msg }]);
    setInput(""); setLoading(true);
    try {
      const reply = await invoiceChat({ message: msg, history, organizationId: orgId });
      setMessages(p => [...p, { role: "assistant", content: reply }]);
    } catch (e) {
      setMessages(p => [...p, { role: "assistant", content: `Error: ${String(e)}` }]);
    } finally {
      setLoading(false);
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
      <div className="lg:col-span-3 bg-white dark:bg-gray-900 border dark:border-gray-700 rounded-xl flex flex-col" style={{ height: 600 }}>
        <div className="p-4 border-b flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center"><Bot className="size-4 text-red-600" /></div>
          <div className="flex-1"><p className="font-semibold text-sm">AI Billing Assistant</p><p className="text-xs text-gray-400">Powered by GPT-4o · Remembers this session</p></div>
          {messages.length > 1 && (
            <button onClick={onClear} title="Clear chat"
              className="flex items-center gap-1 text-xs text-gray-400 hover:text-red-600 border border-gray-200 hover:border-red-200 px-2.5 py-1.5 rounded-lg transition-colors">
              <RefreshCw className="size-3" /> Clear
            </button>
          )}
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[85%] px-4 py-2.5 rounded-2xl text-sm ${m.role === "user" ? "bg-red-600 text-white rounded-br-sm" : "bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-200 rounded-bl-sm"}`}>
                {m.role === "assistant"
                  ? <div className="prose prose-sm max-w-none prose-p:my-1 prose-ul:my-1 prose-li:my-0"><ReactMarkdown>{m.content}</ReactMarkdown></div>
                  : m.content}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="bg-gray-100 dark:bg-gray-800 px-4 py-2.5 rounded-2xl rounded-bl-sm text-sm text-gray-500 dark:text-gray-400 flex items-center gap-2">
                <Loader2 className="size-3.5 animate-spin" /> Thinking…
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
        <div className="p-3 border-t flex gap-2">
          <input value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === "Enter" && !e.shiftKey && send(input)}
            placeholder="Ask about invoices, billing, outstanding amounts…"
            className="flex-1 border rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500" />
          <button onClick={() => send(input)} disabled={!input.trim() || loading}
            className="bg-red-600 text-white px-4 py-2 rounded-xl text-sm hover:bg-red-700 disabled:opacity-50">
            <Send className="size-4" />
          </button>
        </div>
      </div>

      <div className="space-y-4">
        <div className="bg-white dark:bg-gray-900 border dark:border-gray-700 rounded-xl p-4">
          <h3 className="font-semibold text-sm mb-3">Quick Actions</h3>
          <div className="space-y-2">
            {QUICK.map(a => (
              <button key={a} onClick={() => send(a)} disabled={loading}
                className="w-full text-left text-xs px-3 py-2.5 rounded-lg border hover:bg-red-50 hover:border-red-200 hover:text-red-700 transition-colors disabled:opacity-50">{a}</button>
            ))}
          </div>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-700">
          <p className="font-semibold flex items-center gap-1 mb-1"><AlertCircle className="size-3.5" /> Tip</p>
          <p>The AI can create and update real invoices. Review all actions before confirming.</p>
        </div>
      </div>
    </div>
  );
}
