import { useState, useEffect } from "react";
import { downloadDocument, downloadInvoicePdf } from "@/lib/docDownload";
import {
  FileText, DollarSign, CheckCircle2, Clock, AlertTriangle,
  Send, Download, Plus, Search, Eye, TrendingUp,
  CreditCard, Landmark, Banknote, Receipt, Trash2,
  FolderOpen, FileCheck, Image, ChevronDown, ChevronUp, X as XIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  getInvoices, createInvoice, updateInvoice, getCustomers, getEmployees,
  type ApiInvoice, type ApiCustomer, type ApiEmployee,
} from "@/lib/api";
import { saveCustomerDocument } from "@/lib/customerDocuments";
import { toast } from "sonner";

// ─── Types ────────────────────────────────────────────────────────────────────

type InvoiceStatus = "draft" | "sent" | "paid" | "overdue";
type PaymentMethod = "check" | "ach" | "credit_card" | "cash" | "zelle";

interface LineItem {
  id: string;
  service: string;
  description: string;
  qty: number;
  unitPrice: number;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const SERVICE_TYPES = [
  "Hood Suppression Inspection",
  "Extinguisher Annual",
  "Sprinkler Annual Test",
  "Exit Light Inspection",
  "Full Fire Safety Inspection",
  "Standpipe Test",
  "Fire Alarm Inspection",
  "Kitchen Hood Cleaning",
  "Emergency Service",
  "Parts & Materials",
  "Labor (hourly)",
];

const PAYMENT_METHODS: { value: PaymentMethod; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { value: "check", label: "Check", icon: Receipt },
  { value: "ach", label: "ACH / Bank Transfer", icon: Landmark },
  { value: "credit_card", label: "Credit Card", icon: CreditCard },
  { value: "cash", label: "Cash", icon: Banknote },
  { value: "zelle", label: "Zelle", icon: DollarSign },
];

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ComponentType<{ className?: string }> }> = {
  draft: { label: "Draft", color: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300", icon: FileText },
  sent: { label: "Sent", color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300", icon: Send },
  paid: { label: "Paid", color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300", icon: CheckCircle2 },
  overdue: { label: "Overdue", color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300", icon: AlertTriangle },
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmt(v: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(v);
}

function fmtDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function lineTotal(li: LineItem) {
  return li.qty * li.unitPrice;
}

// ─── Line Item Row ────────────────────────────────────────────────────────────

function LineItemRow({
  item, onChange, onRemove,
}: {
  item: LineItem;
  onChange: (id: string, key: keyof LineItem, val: string | number) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <tr className="border-b border-border/50 last:border-0">
      <td className="py-1.5 pr-2 min-w-[150px]">
        <Select value={item.service} onValueChange={v => onChange(item.id, "service", v)}>
          <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            {SERVICE_TYPES.map(s => <SelectItem key={s} value={s} className="text-xs">{s}</SelectItem>)}
          </SelectContent>
        </Select>
      </td>
      <td className="py-1.5 pr-2">
        <Input className="h-8 text-xs" value={item.description}
          onChange={e => onChange(item.id, "description", e.target.value)} placeholder="Description…" />
      </td>
      <td className="py-1.5 pr-2 w-16">
        <Input className="h-8 text-xs text-center" type="number" value={item.qty} min={1}
          onChange={e => onChange(item.id, "qty", Math.max(1, Number(e.target.value)))} />
      </td>
      <td className="py-1.5 pr-2 w-24">
        <Input className="h-8 text-xs text-right" type="number" value={item.unitPrice} min={0}
          onChange={e => onChange(item.id, "unitPrice", Number(e.target.value))} />
      </td>
      <td className="py-1.5 pr-2 text-right text-xs font-semibold w-20">{fmt(lineTotal(item))}</td>
      <td className="py-1.5 w-8 text-center">
        <button onClick={() => onRemove(item.id)} className="text-muted-foreground hover:text-destructive transition-colors">
          <Trash2 className="size-3.5" />
        </button>
      </td>
    </tr>
  );
}

// ─── Mark Paid Dialog ─────────────────────────────────────────────────────────

function MarkPaidDialog({
  inv, open, onClose, onConfirm,
}: {
  inv: ApiInvoice | null;
  open: boolean;
  onClose: () => void;
  onConfirm: (id: number, method: PaymentMethod) => Promise<void>;
}) {
  const [method, setMethod] = useState<PaymentMethod>("check");
  const [saving, setSaving] = useState(false);

  if (!inv) return null;
  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CheckCircle2 className="size-5 text-emerald-600" />
            Record Payment — {inv.invoiceNumber}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="bg-muted/40 rounded-lg p-3 flex justify-between items-center">
            <span className="text-sm text-muted-foreground">Amount</span>
            <span className="text-lg font-bold text-emerald-600">{fmt(inv.totalAmount)}</span>
          </div>
          <div>
            <Label className="text-xs font-semibold">Payment Method</Label>
            <Select value={method} onValueChange={v => setMethod(v as PaymentMethod)}>
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                {PAYMENT_METHODS.map(pm => (
                  <SelectItem key={pm.value} value={pm.value}>{pm.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 gap-1.5"
              disabled={saving}
              onClick={async () => {
                setSaving(true);
                await onConfirm(inv.id, method);
                setSaving(false);
                onClose();
              }}
            >
              <CheckCircle2 className="size-4" /> {saving ? "Saving…" : "Confirm Payment"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Create Invoice Dialog ────────────────────────────────────────────────────

function CreateInvoiceDialog({
  open, onClose, onSave, customers, employees,
}: {
  open: boolean;
  onClose: () => void;
  onSave: (inv: ApiInvoice) => void;
  customers: ApiCustomer[];
  employees: ApiEmployee[];
}) {
  const [customerId, setCustomerId] = useState("");
  const [techId, setTechId] = useState("__none__");
  const [notes, setNotes] = useState("");
  const [taxPct, setTaxPct] = useState(0);
  const [saving, setSaving] = useState(false);
  const [lineItems, setLineItems] = useState<LineItem[]>([
    { id: "li-new", service: SERVICE_TYPES[0], description: "", qty: 1, unitPrice: 0 },
  ]);

  function addLine() {
    setLineItems(prev => [...prev, { id: `li-${Date.now()}`, service: SERVICE_TYPES[0], description: "", qty: 1, unitPrice: 0 }]);
  }

  function changeLine(id: string, key: keyof LineItem, val: string | number) {
    setLineItems(prev => prev.map(l => l.id === id ? { ...l, [key]: val } : l));
  }

  function removeLine(id: string) {
    setLineItems(prev => prev.filter(l => l.id !== id));
  }

  const sub = lineItems.reduce((s, l) => s + lineTotal(l), 0);
  const tax = sub * (taxPct / 100);
  const total = sub + tax;

  async function handleSave() {
    if (!customerId || lineItems.length === 0) {
      toast.error("Select a customer and add at least one line item");
      return;
    }
    setSaving(true);
    try {
      const apiLineItems = lineItems.map(l => ({
        service: l.service,
        quantity: l.qty,
        rate: l.unitPrice,
        total: lineTotal(l),
      }));
      const inv = await createInvoice({
        customerId: Number(customerId),
        techId: techId === "__none__" ? null : Number(techId),
        lineItems: apiLineItems,
        notes: notes || undefined,
      });
      onSave(inv);
      onClose();
      setCustomerId(""); setTechId("__none__"); setNotes(""); setTaxPct(0);
      setLineItems([{ id: "li-new", service: SERVICE_TYPES[0], description: "", qty: 1, unitPrice: 0 }]);
      toast.success(`Invoice ${inv.invoiceNumber} created`);
    } catch {
      toast.error("Failed to create invoice");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-3xl w-full max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plus className="size-5 text-primary" /> New Invoice
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <div className="col-span-2 md:col-span-1">
              <Label className="text-xs font-semibold">Customer *</Label>
              <Select value={customerId} onValueChange={setCustomerId}>
                <SelectTrigger className="mt-1 text-xs"><SelectValue placeholder="Select customer…" /></SelectTrigger>
                <SelectContent>
                  {customers.map(c => <SelectItem key={c.id} value={String(c.id)} className="text-xs">{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs font-semibold">Technician</Label>
              <Select value={techId} onValueChange={setTechId}>
                <SelectTrigger className="mt-1 text-xs"><SelectValue placeholder="Assign technician…" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__" className="text-xs text-muted-foreground">Open / Unassigned</SelectItem>
                  {employees.filter(e => e.isActive).map(e => (
                    <SelectItem key={e.id} value={String(e.id)} className="text-xs">{e.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs font-semibold">Tax %</Label>
              <Input type="number" className="mt-1 text-xs h-9" value={taxPct} min={0} max={20}
                onChange={e => setTaxPct(Number(e.target.value))} />
            </div>
          </div>

          {/* Line items */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <Label className="text-xs font-semibold">Line Items</Label>
              <Button type="button" variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={addLine}>
                <Plus className="size-3" /> Add Line
              </Button>
            </div>
            <div className="rounded-lg border border-border overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-muted/40 border-b border-border">
                  <tr>
                    <th className="text-left px-3 py-2 font-medium text-muted-foreground">Service</th>
                    <th className="text-left px-2 py-2 font-medium text-muted-foreground">Description</th>
                    <th className="text-center px-2 py-2 font-medium text-muted-foreground w-16">Qty</th>
                    <th className="text-right px-2 py-2 font-medium text-muted-foreground w-24">Unit $</th>
                    <th className="text-right px-2 py-2 font-medium text-muted-foreground w-20">Total</th>
                    <th className="w-8" />
                  </tr>
                </thead>
                <tbody>
                  {lineItems.map(item => (
                    <LineItemRow key={item.id} item={item} onChange={changeLine} onRemove={removeLine} />
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 space-y-1 text-xs text-right border-t pt-3">
              <div className="text-muted-foreground">Subtotal: <span className="font-medium text-foreground ml-2">{fmt(sub)}</span></div>
              {taxPct > 0 && <div className="text-muted-foreground">Tax ({taxPct}%): <span className="font-medium text-foreground ml-2">{fmt(tax)}</span></div>}
              <div className="text-lg font-bold text-primary">Total: {fmt(total)}</div>
            </div>
          </div>

          <div>
            <Label className="text-xs font-semibold">Notes</Label>
            <Textarea rows={2} className="text-xs resize-none mt-1" value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Payment terms, special instructions…" />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={!customerId || lineItems.length === 0 || saving} onClick={handleSave}>
            {saving ? "Creating…" : "Save as Draft"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Invoice Documents Section ────────────────────────────────────────────────

const SIMULATED_DOCS: Array<{
  id: string; name: string; type: "certificate" | "report" | "photo" | "signature";
  size: string; date: string;
}> = [
  { id: "d1", name: "Inspection Certificate.pdf",    type: "certificate", size: "124 KB", date: "2026-05-01" },
  { id: "d2", name: "Service Report.pdf",            type: "report",      size: "87 KB",  date: "2026-05-01" },
  { id: "d3", name: "Customer Signature.pdf",        type: "signature",   size: "32 KB",  date: "2026-05-01" },
  { id: "d4", name: "Site Photos.zip",               type: "photo",       size: "2.1 MB", date: "2026-05-01" },
];

const DOC_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  certificate: FileCheck,
  report:      FileText,
  photo:       Image,
  signature:   FileText,
};

const DOC_COLOR: Record<string, string> = {
  certificate: "text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20",
  report:      "text-blue-600 bg-blue-50 dark:bg-blue-900/20",
  photo:       "text-amber-600 bg-amber-50 dark:bg-amber-900/20",
  signature:   "text-purple-600 bg-purple-50 dark:bg-purple-900/20",
};

function DocViewerDialog({
  doc, open, onClose,
}: {
  doc: typeof SIMULATED_DOCS[0] | null;
  open: boolean;
  onClose: () => void;
}) {
  if (!doc) return null;
  const Icon = DOC_ICON[doc.type] ?? FileText;
  const color = DOC_COLOR[doc.type] ?? "";

  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Icon className={`size-5 ${color.split(" ")[0]}`}/>
            {doc.name}
          </DialogTitle>
        </DialogHeader>
        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          <div className={`rounded-xl p-6 flex flex-col items-center gap-4 ${color.split(" ").slice(1).join(" ")} border border-border`}>
            <div className={`size-16 rounded-full flex items-center justify-center ${color.split(" ")[0]} bg-white/60 dark:bg-black/20`}>
              <Icon className="size-8"/>
            </div>
            <div className="text-center">
              <div className="font-semibold text-foreground">{doc.name}</div>
              <div className="text-xs text-muted-foreground mt-1">
                {doc.size} · {fmtDate(doc.date)}
              </div>
            </div>
            <div className="w-full rounded-lg bg-white/80 dark:bg-black/20 border border-border p-4 space-y-2">
              <div className="h-2.5 bg-muted/60 rounded-full w-full"/>
              <div className="h-2.5 bg-muted/60 rounded-full w-4/5"/>
              <div className="h-2.5 bg-muted/60 rounded-full w-full"/>
              <div className="h-2.5 bg-muted/60 rounded-full w-3/5"/>
              <div className="h-2.5 bg-muted/60 rounded-full w-full"/>
              <div className="h-2.5 bg-muted/60 rounded-full w-2/3"/>
            </div>
            <p className="text-xs text-muted-foreground text-center">
              Document preview — {doc.name}
              <br/>Generated by TechForce Pro · Multicorp Fire Protection Services
            </p>
          </div>
          <div className="flex gap-2 justify-end">
            <Button variant="outline" onClick={onClose} className="gap-1.5 text-sm">
              <XIcon className="size-3.5"/> Close
            </Button>
            <Button className="gap-1.5 text-sm" onClick={() => downloadDocument(doc.name, { date: fmtDate(doc.date), issuedBy: "Multicorp Fire Protection Services" })}>
              <Download className="size-3.5"/> Download
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function InvoiceDocumentsSection({ inv }: { inv: ApiInvoice }) {
  const [open,       setOpen]       = useState(false);
  const [viewingDoc, setViewingDoc] = useState<typeof SIMULATED_DOCS[0] | null>(null);
  const [viewerOpen, setViewerOpen] = useState(false);

  const docs = SIMULATED_DOCS.map(d => ({
    ...d,
    date: inv.generatedAt?.slice(0, 10) ?? d.date,
  }));

  return (
    <>
      <div className="rounded-lg border border-border overflow-hidden">
        <button
          onClick={() => setOpen(o => !o)}
          className="w-full flex items-center justify-between px-3 py-2.5 bg-muted/30 hover:bg-muted/50 transition-colors text-sm"
        >
          <div className="flex items-center gap-2 font-medium">
            <FolderOpen className="size-4 text-primary"/>
            Documents ({docs.length})
          </div>
          {open ? <ChevronUp className="size-4 text-muted-foreground"/> : <ChevronDown className="size-4 text-muted-foreground"/>}
        </button>
        {open && (
          <div className="divide-y divide-border/50">
            {docs.map(doc => {
              const Icon  = DOC_ICON[doc.type] ?? FileText;
              const color = DOC_COLOR[doc.type] ?? "";
              return (
                <div key={doc.id} className="flex items-center gap-3 px-3 py-2.5 hover:bg-muted/20 transition-colors">
                  <div className={`size-8 rounded-lg flex items-center justify-center shrink-0 ${color.split(" ").slice(1).join(" ")}`}>
                    <Icon className={`size-4 ${color.split(" ")[0]}`}/>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-foreground truncate">{doc.name}</div>
                    <div className="text-xs text-muted-foreground">{doc.size} · {fmtDate(doc.date)}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 gap-1 text-xs"
                      onClick={() => { setViewingDoc(doc); setViewerOpen(true); }}
                    >
                      <Eye className="size-3"/> View
                    </Button>
                    <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs" onClick={() => downloadDocument(doc.name, { date: fmtDate(doc.date), issuedBy: "Multicorp Fire Protection Services" })}>
                      <Download className="size-3"/> Save
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <DocViewerDialog
        doc={viewingDoc}
        open={viewerOpen}
        onClose={() => setViewerOpen(false)}
      />
    </>
  );
}

// ─── Invoice Detail Dialog ────────────────────────────────────────────────────

function InvoiceDetailDialog({
  inv, open, onClose, onMarkSent, onOpenPaid,
}: {
  inv: ApiInvoice | null;
  open: boolean;
  onClose: () => void;
  onMarkSent: (id: number) => Promise<void>;
  onOpenPaid: (inv: ApiInvoice) => void;
}) {
  const [sending, setSending] = useState(false);
  if (!inv) return null;
  const cfg = STATUS_CONFIG[inv.status] ?? STATUS_CONFIG.draft;
  const Icon = cfg.icon;

  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <FileText className="size-5 text-primary" />
            {inv.invoiceNumber}
            <Badge variant="secondary" className={`text-xs gap-1 ${cfg.color}`}>
              <Icon className="size-3" />{cfg.label}
            </Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-xs">
            {([
              ["Customer", inv.customerName],
              ["Invoice #", inv.invoiceNumber],
              ["Date", fmtDate(inv.generatedAt)],
              ["Amount", fmt(inv.totalAmount)],
              ["Status", cfg.label],
              ["Technician", inv.techName ?? "Open / Unassigned"],
            ] as [string, string][]).map(([k, v]) => (
              <div key={k} className="bg-muted/40 rounded-lg p-2.5">
                <div className="text-muted-foreground mb-0.5">{k}</div>
                <div className="font-semibold">{v}</div>
              </div>
            ))}
          </div>

          {/* Line items */}
          {inv.lineItems.length > 0 && (
            <div className="rounded-lg border border-border overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted/30 border-b border-border">
                  <tr>
                    <th className="text-left px-3 py-2 text-xs font-medium text-muted-foreground">Service</th>
                    <th className="text-center px-3 py-2 text-xs font-medium text-muted-foreground">Qty</th>
                    <th className="text-right px-3 py-2 text-xs font-medium text-muted-foreground">Rate</th>
                    <th className="text-right px-3 py-2 text-xs font-medium text-muted-foreground">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {inv.lineItems.map((l, i) => (
                    <tr key={i} className="hover:bg-muted/20">
                      <td className="px-3 py-2.5 font-medium text-sm">{l.service}</td>
                      <td className="px-3 py-2.5 text-center text-xs">{l.quantity}</td>
                      <td className="px-3 py-2.5 text-right text-xs">{fmt(l.rate)}</td>
                      <td className="px-3 py-2.5 text-right font-bold text-sm">{fmt(l.total)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-muted/20 border-t border-border">
                  <tr>
                    <td colSpan={3} className="px-3 py-2.5 text-right font-bold text-sm">Total</td>
                    <td className="px-3 py-2.5 text-right font-extrabold text-base text-primary">{fmt(inv.totalAmount)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}

          {/* Documents Section */}
          <InvoiceDocumentsSection inv={inv} />
        </div>

        <div className="flex flex-wrap justify-end gap-2 pt-3 border-t">
          {inv.status === "draft" && (
            <Button
              size="sm"
              className="gap-1.5"
              disabled={sending}
              onClick={async () => {
                setSending(true);
                await onMarkSent(inv.id);
                setSending(false);
                onClose();
              }}
            >
              <Send className="size-3.5" /> {sending ? "Sending…" : "Mark as Sent"}
            </Button>
          )}
          {(inv.status === "sent" || inv.status === "overdue") && (
            <Button
              size="sm"
              className="bg-emerald-600 hover:bg-emerald-700 gap-1.5"
              onClick={() => { onOpenPaid(inv); onClose(); }}
            >
              <CheckCircle2 className="size-3.5" /> Record Payment
            </Button>
          )}
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => downloadInvoicePdf(inv)}>
            <Download className="size-3.5" /> Download PDF
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export function InvoicesPage() {
  const [invoices, setInvoices] = useState<ApiInvoice[]>([]);
  const [customers, setCustomers] = useState<ApiCustomer[]>([]);
  const [employees, setEmployees] = useState<ApiEmployee[]>([]);
  const [loading, setLoading] = useState(true);

  const [tab, setTab] = useState("all");
  const [search, setSearch] = useState("");
  const [detailInv, setDetailInv] = useState<ApiInvoice | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [paidInv, setPaidInv] = useState<ApiInvoice | null>(null);
  const [paidOpen, setPaidOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  useEffect(() => {
    Promise.all([
      getInvoices().then(setInvoices),
      getCustomers().then(setCustomers),
      getEmployees().then(setEmployees),
    ]).finally(() => setLoading(false));
  }, []);

  async function handleMarkSent(id: number) {
    try {
      const updated = await updateInvoice(id, { status: "sent" });
      setInvoices(prev => prev.map(i => i.id === id ? updated : i));
      // Deliver the invoice to the customer portal
      saveCustomerDocument({
        customerId: updated.customerId,
        customerName: updated.customerName,
        invoiceId: updated.id,
        invoiceNumber: updated.invoiceNumber,
        name: `Invoice ${updated.invoiceNumber}.pdf`,
        type: "invoice",
        description: `Total: $${updated.totalAmount.toLocaleString()}`,
        sentBy: "Multicorp Manager",
        sentByRole: "Manager",
        amount: updated.totalAmount,
        invoiceStatus: "sent",
      });
      toast.success("Invoice sent to customer portal");
    } catch {
      toast.error("Failed to update invoice");
    }
  }

  async function handleMarkPaid(id: number, _method: PaymentMethod) {
    try {
      const updated = await updateInvoice(id, { status: "paid" });
      setInvoices(prev => prev.map(i => i.id === id ? updated : i));
      toast.success("Payment recorded");
    } catch {
      toast.error("Failed to record payment");
    }
  }

  async function handleMarkOverdue(id: number) {
    try {
      const updated = await updateInvoice(id, { status: "overdue" });
      setInvoices(prev => prev.map(i => i.id === id ? updated : i));
      toast.success("Invoice marked as overdue");
    } catch {
      toast.error("Failed to update invoice");
    }
  }

  function openDetail(inv: ApiInvoice) {
    setDetailInv(inv);
    setDetailOpen(true);
  }

  const statusOrder = ["overdue", "sent", "draft", "paid"];
  const sortedInvoices = [...invoices].sort((a, b) => {
    const ao = statusOrder.indexOf(a.status);
    const bo = statusOrder.indexOf(b.status);
    return (ao === -1 ? 99 : ao) - (bo === -1 ? 99 : bo);
  });

  const byTab = sortedInvoices.filter(i => {
    if (tab !== "all" && i.status !== tab) return false;
    const q = search.toLowerCase();
    return !q || i.customerName.toLowerCase().includes(q) || i.invoiceNumber.toLowerCase().includes(q);
  });

  const totalPaid = invoices.filter(i => i.status === "paid").reduce((s, i) => s + i.totalAmount, 0);
  const totalOutstanding = invoices.filter(i => i.status === "sent" || i.status === "overdue").reduce((s, i) => s + i.totalAmount, 0);
  const overdueCount = invoices.filter(i => i.status === "overdue").length;

  const tabCounts = {
    all: invoices.length,
    draft: invoices.filter(i => i.status === "draft").length,
    sent: invoices.filter(i => i.status === "sent").length,
    overdue: invoices.filter(i => i.status === "overdue").length,
    paid: invoices.filter(i => i.status === "paid").length,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
            <FileText className="size-6 text-primary shrink-0" /> Invoices
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {invoices.length} invoices · {fmt(totalPaid)} collected · {fmt(totalOutstanding)} outstanding
          </p>
        </div>
        <Button size="sm" className="gap-1.5 self-start sm:self-auto" onClick={() => setCreateOpen(true)}>
          <Plus className="size-3.5" /> New Invoice
        </Button>
      </div>

      {/* KPI cards */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Total Invoiced", value: fmt(invoices.reduce((s, i) => s + i.totalAmount, 0)), icon: TrendingUp, color: "text-primary", bg: "bg-primary/10" },
          { label: "Collected", value: fmt(totalPaid), icon: CheckCircle2, color: "text-emerald-600", bg: "bg-emerald-100 dark:bg-emerald-900/30" },
          { label: "Outstanding", value: fmt(totalOutstanding), icon: Clock, color: "text-blue-600", bg: "bg-blue-100 dark:bg-blue-900/30" },
          { label: "Overdue", value: String(overdueCount), icon: AlertTriangle, color: "text-red-600", bg: "bg-red-100 dark:bg-red-900/30" },
        ].map(stat => (
          <Card key={stat.label}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{stat.label}</span>
                <div className={`rounded-lg p-2 ${stat.bg}`}>
                  <stat.icon className={`size-4 ${stat.color}`} />
                </div>
              </div>
              <div className="text-xl font-extrabold">{loading ? "—" : stat.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <Tabs value={tab} onValueChange={setTab} className="w-full sm:w-auto">
          <TabsList>
            <TabsTrigger value="all" className="text-xs">All ({tabCounts.all})</TabsTrigger>
            <TabsTrigger value="overdue" className="text-xs text-red-600">Overdue ({tabCounts.overdue})</TabsTrigger>
            <TabsTrigger value="sent" className="text-xs">Sent ({tabCounts.sent})</TabsTrigger>
            <TabsTrigger value="draft" className="text-xs">Draft ({tabCounts.draft})</TabsTrigger>
            <TabsTrigger value="paid" className="text-xs">Paid ({tabCounts.paid})</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input placeholder="Search invoices…" className="pl-8 h-9 text-xs" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
      </div>

      {/* Invoice list */}
      <div className="space-y-2">
        {loading && <p className="text-sm text-muted-foreground">Loading invoices…</p>}
        {byTab.map(inv => {
          const cfg = STATUS_CONFIG[inv.status] ?? STATUS_CONFIG.draft;
          const Icon = cfg.icon;
          return (
            <div
              key={inv.id}
              className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 rounded-xl border bg-card hover:shadow-sm transition-shadow cursor-pointer"
              onClick={() => openDetail(inv)}
            >
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <div className="size-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
                  <FileText className="size-5 text-muted-foreground" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm">{inv.invoiceNumber}</span>
                    <Badge variant="secondary" className={`text-[10px] gap-0.5 ${cfg.color}`}>
                      <Icon className="size-2.5" />{cfg.label}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground truncate">{inv.customerName}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {fmtDate(inv.generatedAt)} · {inv.techName ?? <span className="italic">Open</span>}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 sm:gap-4 shrink-0">
                <div className="text-right">
                  <div className="font-extrabold text-base">{fmt(inv.totalAmount)}</div>
                  <div className="text-[10px] text-muted-foreground">{inv.lineItems.length} line item{inv.lineItems.length !== 1 ? "s" : ""}</div>
                </div>

                <div className="flex items-center gap-1.5" onClick={e => e.stopPropagation()}>
                  <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => openDetail(inv)}>
                    <Eye className="size-3.5" />
                  </Button>
                  {inv.status === "draft" && (
                    <Button size="sm" variant="outline" className="h-7 text-xs gap-1"
                      onClick={async () => { await handleMarkSent(inv.id); }}>
                      <Send className="size-3" /> Send
                    </Button>
                  )}
                  {(inv.status === "sent" || inv.status === "overdue") && (
                    <Button size="sm" className="h-7 text-xs gap-1 bg-emerald-600 hover:bg-emerald-700"
                      onClick={() => { setPaidInv(inv); setPaidOpen(true); }}>
                      <CheckCircle2 className="size-3" /> Paid
                    </Button>
                  )}
                  {inv.status === "sent" && (
                    <Button size="sm" variant="outline" className="h-7 text-xs gap-1 text-red-600 border-red-200 hover:bg-red-50"
                      onClick={async () => { await handleMarkOverdue(inv.id); }}>
                      <AlertTriangle className="size-3" /> Overdue
                    </Button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        {!loading && byTab.length === 0 && (
          <div className="text-center py-12 text-muted-foreground text-sm">
            No invoices{tab !== "all" ? ` with status "${tab}"` : ""}.
          </div>
        )}
      </div>

      {/* Dialogs */}
      <InvoiceDetailDialog
        inv={detailInv} open={detailOpen}
        onClose={() => setDetailOpen(false)}
        onMarkSent={handleMarkSent}
        onOpenPaid={inv => { setPaidInv(inv); setPaidOpen(true); }}
      />
      <MarkPaidDialog
        inv={paidInv} open={paidOpen}
        onClose={() => setPaidOpen(false)}
        onConfirm={handleMarkPaid}
      />
      <CreateInvoiceDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onSave={inv => setInvoices(prev => [inv, ...prev])}
        customers={customers}
        employees={employees}
      />
    </div>
  );
}
