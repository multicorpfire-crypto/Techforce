import { useState } from "react";
import {
  FileText, DollarSign, CheckCircle2, Clock, AlertTriangle,
  Send, Download, Plus, Search, Eye, TrendingUp, Bell,
  CreditCard, Landmark, Banknote, Receipt, Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { customers, employees } from "@/lib/mockData";

// ─── Types ────────────────────────────────────────────────────────────────────

type InvoiceStatus = "draft" | "sent" | "paid" | "overdue";
type PaymentMethod = "check" | "ach" | "credit_card" | "cash" | "zelle";

interface InvoiceLineItem {
  id: string;
  service: string;
  description: string;
  qty: number;
  unitPrice: number;
}

interface Invoice {
  id: string;
  customerId: string;
  customerName: string;
  jobIds: string[];
  lineItems: InvoiceLineItem[];
  description: string;
  amount: number;
  status: InvoiceStatus;
  issued: string;
  due: string;
  paidDate?: string;
  paymentMethod?: PaymentMethod;
  techName: string;
  notes: string;
  reminderSent?: boolean;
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
  { value: "check",       label: "Check",       icon: Receipt },
  { value: "ach",         label: "ACH / Bank Transfer", icon: Landmark },
  { value: "credit_card", label: "Credit Card", icon: CreditCard },
  { value: "cash",        label: "Cash",        icon: Banknote },
  { value: "zelle",       label: "Zelle",       icon: DollarSign },
];

const STATUS_CONFIG: Record<InvoiceStatus, { label: string; color: string; icon: React.ComponentType<{ className?: string }> }> = {
  draft:   { label: "Draft",   color: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",           icon: FileText },
  sent:    { label: "Sent",    color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",         icon: Send },
  paid:    { label: "Paid",    color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300", icon: CheckCircle2 },
  overdue: { label: "Overdue", color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",             icon: AlertTriangle },
};

const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  check:       "Check",
  ach:         "ACH Transfer",
  credit_card: "Credit Card",
  cash:        "Cash",
  zelle:       "Zelle",
};

function makeLineItems(desc: string, amount: number): InvoiceLineItem[] {
  return [{ id: "li-auto", service: "Services Rendered", description: desc, qty: 1, unitPrice: amount }];
}

const INIT_INVOICES: Invoice[] = [
  {
    id: "INV-2460", customerId: "C-7", customerName: "BCOGov — Glen Arm", jobIds: ["J-1005", "J-1006"],
    description: "Sprinkler & Extinguisher Annual — Main Campus + Satellite", amount: 3250,
    status: "draft", issued: "2026-06-10", due: "2026-08-09", techName: "Sarah Johnson", notes: "",
    lineItems: [
      { id: "li1", service: "Sprinkler Annual Test", description: "Main Campus sprinkler system", qty: 1, unitPrice: 1800 },
      { id: "li2", service: "Extinguisher Annual", description: "25 units — main + satellite", qty: 25, unitPrice: 58 },
    ],
  },
  {
    id: "INV-2459", customerId: "C-2", customerName: "Lincoln Elementary", jobIds: ["J-1004"],
    description: "Sprinkler Test + Extinguisher Annual — 3 Buildings", amount: 2100,
    status: "sent", issued: "2026-06-05", due: "2026-08-04", techName: "Derek Williams",
    notes: "Net 60 terms per contract",
    lineItems: makeLineItems("Sprinkler Test + Extinguisher Annual — 3 Buildings", 2100),
  },
  {
    id: "INV-2458", customerId: "C-6", customerName: "Olive Garden", jobIds: ["J-1001"],
    description: "Hood Suppression + Extinguisher — Columbia & Towson", amount: 1850,
    status: "sent", issued: "2026-06-02", due: "2026-07-02", techName: "Sarah Johnson", notes: "",
    lineItems: [
      { id: "li5", service: "Hood Suppression Inspection", description: "Columbia kitchen", qty: 1, unitPrice: 450 },
      { id: "li6", service: "Hood Suppression Inspection", description: "Towson kitchen",   qty: 1, unitPrice: 450 },
      { id: "li7", service: "Extinguisher Annual",         description: "20 units total",   qty: 20, unitPrice: 47 },
      { id: "li8", service: "Parts & Materials",           description: "Replacement pins",  qty: 1, unitPrice: 10 },
    ],
  },
  {
    id: "INV-2457", customerId: "C-3", customerName: "Metro Office Park", jobIds: ["J-1003"],
    description: "Sprinkler Annual Inspection — Building A, B, C", amount: 4200,
    status: "overdue", issued: "2026-05-01", due: "2026-06-30", techName: "Derek Williams",
    notes: "Second notice sent 6/8", reminderSent: true,
    lineItems: makeLineItems("Sprinkler Annual Inspection — Building A, B, C", 4200),
  },
  {
    id: "INV-2456", customerId: "C-5", customerName: "Harbor Condos", jobIds: ["J-1007"],
    description: "Extinguisher Annual — Tower A & B", amount: 1380,
    status: "overdue", issued: "2026-04-15", due: "2026-06-14", techName: "Kevin Park",
    notes: "Contract expiring — follow up on renewal",
    lineItems: makeLineItems("Extinguisher Annual — Tower A & B", 1380),
  },
  {
    id: "INV-2455", customerId: "C-1", customerName: "ABC Restaurant", jobIds: ["J-1002"],
    description: "Suppression Inspection — 3 Locations", amount: 2850,
    status: "paid", issued: "2026-05-20", due: "2026-07-19", paidDate: "2026-06-08",
    paymentMethod: "check", techName: "Angela Davis", notes: "",
    lineItems: [
      { id: "li9",  service: "Hood Suppression Inspection", description: "3 restaurant locations", qty: 3, unitPrice: 750 },
      { id: "li10", service: "Extinguisher Annual",         description: "15 units",               qty: 15, unitPrice: 60 },
    ],
  },
  {
    id: "INV-2454", customerId: "C-4", customerName: "Sunrise Group Home", jobIds: ["J-1008"],
    description: "Full Fire Safety Inspection — Main + West Wing", amount: 1200,
    status: "paid", issued: "2026-05-10", due: "2026-07-09", paidDate: "2026-06-01",
    paymentMethod: "ach", techName: "Marcus Taylor", notes: "",
    lineItems: makeLineItems("Full Fire Safety Inspection — Main + West Wing", 1200),
  },
  {
    id: "INV-2453", customerId: "C-8", customerName: "Chipotle", jobIds: ["J-1009"],
    description: "Hood Suppression — Ellicott City & Columbia", amount: 1650,
    status: "paid", issued: "2026-04-28", due: "2026-06-27", paidDate: "2026-05-25",
    paymentMethod: "credit_card", techName: "Sarah Johnson", notes: "",
    lineItems: makeLineItems("Hood Suppression — Ellicott City & Columbia", 1650),
  },
  {
    id: "INV-2452", customerId: "C-9", customerName: "Towson Town Center", jobIds: ["J-1010"],
    description: "Extinguisher + Exit Light Annual — Main Mall", amount: 2400,
    status: "paid", issued: "2026-04-10", due: "2026-06-09", paidDate: "2026-05-30",
    paymentMethod: "zelle", techName: "Kevin Park", notes: "",
    lineItems: makeLineItems("Extinguisher + Exit Light Annual — Main Mall", 2400),
  },
  {
    id: "INV-2451", customerId: "C-10", customerName: "Patapsco High School", jobIds: ["J-1011"],
    description: "Sprinkler Test + Extinguisher — Main & Gym", amount: 1950,
    status: "paid", issued: "2026-03-25", due: "2026-05-24", paidDate: "2026-05-10",
    paymentMethod: "check", techName: "Derek Williams", notes: "",
    lineItems: makeLineItems("Sprinkler Test + Extinguisher — Main & Gym", 1950),
  },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmt(v: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(v);
}

function daysOverdue(due: string) {
  const d = new Date(due);
  const now = new Date();
  return Math.floor((now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
}

function invoiceSubtotal(inv: Invoice) {
  if (inv.lineItems.length === 0) return inv.amount;
  return inv.lineItems.reduce((s, l) => s + l.qty * l.unitPrice, 0);
}

// ─── Line Item Row ────────────────────────────────────────────────────────────

function LineItemRow({
  item, onChange, onRemove,
}: {
  item: InvoiceLineItem;
  onChange: (id: string, key: keyof InvoiceLineItem, val: string | number) => void;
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
      <td className="py-1.5 pr-2 text-right text-xs font-semibold w-20">
        {fmt(item.qty * item.unitPrice)}
      </td>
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
  inv: Invoice | null;
  open: boolean;
  onClose: () => void;
  onConfirm: (id: string, method: PaymentMethod, paidDate: string) => void;
}) {
  const [method, setMethod] = useState<PaymentMethod>("check");
  const [paidDate, setPaidDate] = useState(new Date().toISOString().slice(0, 10));

  if (!inv) return null;
  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CheckCircle2 className="size-5 text-emerald-600" />
            Record Payment — {inv.id}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="bg-muted/40 rounded-lg p-3 flex justify-between items-center">
            <span className="text-sm text-muted-foreground">Amount</span>
            <span className="text-lg font-bold text-emerald-600">{fmt(inv.amount)}</span>
          </div>
          <div>
            <Label className="text-xs font-semibold">Payment Method</Label>
            <Select value={method} onValueChange={v => setMethod(v as PaymentMethod)}>
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PAYMENT_METHODS.map(pm => (
                  <SelectItem key={pm.value} value={pm.value}>{pm.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs font-semibold">Date Received</Label>
            <Input type="date" className="mt-1" value={paidDate} onChange={e => setPaidDate(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button className="bg-emerald-600 hover:bg-emerald-700 gap-1.5"
              onClick={() => { onConfirm(inv.id, method, paidDate); onClose(); }}>
              <CheckCircle2 className="size-4" /> Confirm Payment
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Create Invoice Dialog ────────────────────────────────────────────────────

function CreateInvoiceDialog({
  open, onClose, onSave,
}: {
  open: boolean;
  onClose: () => void;
  onSave: (inv: Invoice) => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const in60  = new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10);

  const [customerId, setCustomerId]   = useState("");
  const [customerName, setCustomerName] = useState("");
  const [techName, setTechName]       = useState("");
  const [due, setDue]                 = useState(in60);
  const [notes, setNotes]             = useState("");
  const [taxPct, setTaxPct]           = useState(0);
  const [lineItems, setLineItems]     = useState<InvoiceLineItem[]>([
    { id: "li-new", service: SERVICE_TYPES[0], description: "", qty: 1, unitPrice: 0 },
  ]);

  function selectCustomer(id: string) {
    const c = customers.find(x => x.id === id);
    if (c) { setCustomerId(id); setCustomerName(c.name); }
  }

  function addLine() {
    setLineItems(prev => [...prev, { id: `li-${Date.now()}`, service: SERVICE_TYPES[0], description: "", qty: 1, unitPrice: 0 }]);
  }

  function changeLine(id: string, key: keyof InvoiceLineItem, val: string | number) {
    setLineItems(prev => prev.map(l => l.id === id ? { ...l, [key]: val } : l));
  }

  function removeLine(id: string) {
    setLineItems(prev => prev.filter(l => l.id !== id));
  }

  const sub   = lineItems.reduce((s, l) => s + l.qty * l.unitPrice, 0);
  const tax   = sub * (taxPct / 100);
  const total = sub + tax;

  function handleSave() {
    const desc = lineItems.map(l => l.service).join(", ");
    const inv: Invoice = {
      id:           `INV-${2461 + Math.floor(Math.random() * 100)}`,
      customerId,
      customerName,
      jobIds:       [],
      lineItems,
      description:  desc,
      amount:       Math.round(total),
      status:       "draft",
      issued:       today,
      due,
      techName,
      notes,
    };
    onSave(inv);
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-3xl w-full">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plus className="size-5 text-primary" /> New Invoice
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 max-h-[65vh] overflow-y-auto pr-1">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <div className="col-span-2 md:col-span-1">
              <Label className="text-xs font-semibold">Customer *</Label>
              <Select value={customerId} onValueChange={selectCustomer}>
                <SelectTrigger className="mt-1 text-xs"><SelectValue placeholder="Select customer…" /></SelectTrigger>
                <SelectContent>
                  {customers.map(c => <SelectItem key={c.id} value={c.id} className="text-xs">{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs font-semibold">Technician</Label>
              <Select value={techName} onValueChange={setTechName}>
                <SelectTrigger className="mt-1 text-xs"><SelectValue placeholder="Select tech…" /></SelectTrigger>
                <SelectContent>
                  {employees.map(e => <SelectItem key={e.id} value={e.name} className="text-xs">{e.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs font-semibold">Due Date</Label>
              <Input type="date" className="mt-1 text-xs h-9" value={due} onChange={e => setDue(e.target.value)} />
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
          <Button disabled={!customerId || lineItems.length === 0} onClick={handleSave}>
            Save as Draft
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Invoice Detail Dialog ────────────────────────────────────────────────────

function InvoiceDetailDialog({
  inv, open, onClose, onMarkSent, onOpenPaid, onReminder,
}: {
  inv: Invoice | null;
  open: boolean;
  onClose: () => void;
  onMarkSent: (id: string) => void;
  onOpenPaid: (inv: Invoice) => void;
  onReminder: (id: string) => void;
}) {
  if (!inv) return null;
  const cfg  = STATUS_CONFIG[inv.status];
  const Icon = cfg.icon;
  const sub  = invoiceSubtotal(inv);

  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <FileText className="size-5 text-primary" />
            {inv.id}
            <Badge variant="secondary" className={`text-xs gap-1 ${cfg.color}`}>
              <Icon className="size-3" />{cfg.label}
            </Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            {([
              ["Customer", inv.customerName],
              ["Tech",     inv.techName],
              ["Issued",   inv.issued],
              ["Due",      inv.due],
              ...(inv.paidDate     ? [["Paid On", inv.paidDate]] as [string, string][] : []),
              ...(inv.paymentMethod ? [["Method", PAYMENT_METHOD_LABELS[inv.paymentMethod]]] as [string, string][] : []),
            ] as [string, string][]).map(([k, v]) => (
              <div key={k} className="bg-muted/40 rounded-lg p-2.5">
                <div className="text-muted-foreground mb-0.5">{k}</div>
                <div className="font-semibold">{v}</div>
              </div>
            ))}
          </div>

          {/* Line items */}
          <div className="rounded-lg border border-border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/30 border-b border-border">
                <tr>
                  <th className="text-left px-3 py-2 text-xs font-medium text-muted-foreground">Service</th>
                  <th className="text-left px-3 py-2 text-xs font-medium text-muted-foreground hidden sm:table-cell">Description</th>
                  <th className="text-center px-3 py-2 text-xs font-medium text-muted-foreground">Qty</th>
                  <th className="text-right px-3 py-2 text-xs font-medium text-muted-foreground">Unit</th>
                  <th className="text-right px-3 py-2 text-xs font-medium text-muted-foreground">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {inv.lineItems.map(l => (
                  <tr key={l.id} className="hover:bg-muted/20">
                    <td className="px-3 py-2.5 font-medium text-sm">{l.service}</td>
                    <td className="px-3 py-2.5 text-xs text-muted-foreground hidden sm:table-cell">{l.description}</td>
                    <td className="px-3 py-2.5 text-sm text-center">{l.qty}</td>
                    <td className="px-3 py-2.5 text-sm text-right">{fmt(l.unitPrice)}</td>
                    <td className="px-3 py-2.5 text-sm font-semibold text-right">{fmt(l.qty * l.unitPrice)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-border bg-muted/20">
                <tr>
                  <td colSpan={3} />
                  <td className="px-3 py-3 text-sm font-bold text-right">Total</td>
                  <td className="px-3 py-3 text-base font-bold text-primary text-right">{fmt(sub)}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          {inv.notes && (
            <div className="text-xs bg-muted/30 rounded-lg p-3">
              <span className="font-semibold">Notes: </span>{inv.notes}
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2 pt-1 border-t">
            {inv.status === "draft" && (
              <Button className="gap-1.5" onClick={() => { onMarkSent(inv.id); onClose(); }}>
                <Send className="size-4" /> Send Invoice
              </Button>
            )}
            {(inv.status === "sent" || inv.status === "overdue") && (
              <>
                {inv.status === "overdue" && !inv.reminderSent && (
                  <Button variant="outline" className="gap-1.5 text-amber-600 border-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/20"
                    onClick={() => { onReminder(inv.id); onClose(); }}>
                    <Bell className="size-4" /> Send Reminder
                  </Button>
                )}
                <Button className="gap-1.5 bg-emerald-600 hover:bg-emerald-700"
                  onClick={() => { onClose(); onOpenPaid(inv); }}>
                  <CheckCircle2 className="size-4" /> Record Payment
                </Button>
              </>
            )}
            {inv.status === "paid" && (
              <Button variant="outline" className="gap-1.5 text-muted-foreground" disabled>
                <Download className="size-4" /> Download PDF
              </Button>
            )}
            <Button variant="outline" onClick={onClose}>Close</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export function InvoicesPage() {
  const [invoices, setInvoices]       = useState<Invoice[]>(INIT_INVOICES);
  const [statusFilter, setStatusFilter] = useState<InvoiceStatus | "all">("all");
  const [search, setSearch]           = useState("");
  const [selected, setSelected]       = useState<Invoice | null>(null);
  const [detailOpen, setDetailOpen]   = useState(false);
  const [createOpen, setCreateOpen]   = useState(false);
  const [paidInv, setPaidInv]         = useState<Invoice | null>(null);
  const [paidOpen, setPaidOpen]       = useState(false);

  const filtered = invoices.filter(inv => {
    if (statusFilter !== "all" && inv.status !== statusFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      if (!inv.customerName.toLowerCase().includes(q) && !inv.id.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  function markAs(id: string, status: InvoiceStatus) {
    setInvoices(prev => prev.map(inv =>
      inv.id !== id ? inv : { ...inv, status, paidDate: status === "paid" ? new Date().toISOString().slice(0, 10) : inv.paidDate }
    ));
  }

  function recordPayment(id: string, method: PaymentMethod, paidDate: string) {
    setInvoices(prev => prev.map(inv =>
      inv.id !== id ? inv : { ...inv, status: "paid" as InvoiceStatus, paidDate, paymentMethod: method }
    ));
  }

  function sendReminder(id: string) {
    setInvoices(prev => prev.map(inv => inv.id !== id ? inv : { ...inv, reminderSent: true }));
  }

  function addInvoice(inv: Invoice) {
    setInvoices(prev => [inv, ...prev]);
  }

  const totals = {
    total:       invoices.reduce((s, i) => s + i.amount, 0),
    outstanding: invoices.filter(i => i.status === "sent" || i.status === "overdue").reduce((s, i) => s + i.amount, 0),
    overdue:     invoices.filter(i => i.status === "overdue").reduce((s, i) => s + i.amount, 0),
    paid:        invoices.filter(i => i.status === "paid").reduce((s, i) => s + i.amount, 0),
  };

  const counts: Record<InvoiceStatus | "all", number> = {
    all:     invoices.length,
    draft:   invoices.filter(i => i.status === "draft").length,
    sent:    invoices.filter(i => i.status === "sent").length,
    paid:    invoices.filter(i => i.status === "paid").length,
    overdue: invoices.filter(i => i.status === "overdue").length,
  };

  return (
    <div className="space-y-6 max-w-7xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
            <FileText className="size-6 text-primary shrink-0" />
            Invoices
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {invoices.length} invoices · {fmt(totals.outstanding)} outstanding
          </p>
        </div>
        <Button size="sm" className="gap-1.5 self-start sm:self-auto" onClick={() => setCreateOpen(true)}>
          <Plus className="size-3.5" /> New Invoice
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Total Invoiced",  value: totals.total,       icon: TrendingUp,   color: "text-foreground",  bg: "bg-muted/50" },
          { label: "Outstanding",     value: totals.outstanding,  icon: Clock,        color: "text-blue-600",    bg: "bg-blue-50 dark:bg-blue-900/20" },
          { label: "Overdue",         value: totals.overdue,      icon: AlertTriangle,color: "text-red-500",     bg: "bg-red-50 dark:bg-red-900/20" },
          { label: "Collected",       value: totals.paid,         icon: CheckCircle2, color: "text-emerald-600", bg: "bg-emerald-50 dark:bg-emerald-900/20" },
        ].map(kpi => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label}>
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center gap-3">
                  <div className={`size-10 rounded-lg ${kpi.bg} flex items-center justify-center shrink-0`}>
                    <Icon className={`size-5 ${kpi.color}`} />
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground">{kpi.label}</div>
                    <div className={`text-xl font-bold ${kpi.color}`}>{fmt(kpi.value)}</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input placeholder="Search customer or invoice #…" className="pl-9"
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Tabs value={statusFilter} onValueChange={v => setStatusFilter(v as InvoiceStatus | "all")}>
          <TabsList>
            <TabsTrigger value="all"     className="text-xs">All ({counts.all})</TabsTrigger>
            <TabsTrigger value="draft"   className="text-xs">Draft ({counts.draft})</TabsTrigger>
            <TabsTrigger value="sent"    className="text-xs">Sent ({counts.sent})</TabsTrigger>
            <TabsTrigger value="overdue" className="text-xs">Overdue ({counts.overdue})</TabsTrigger>
            <TabsTrigger value="paid"    className="text-xs">Paid ({counts.paid})</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Invoice list */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">Invoice</th>
                <th className="text-left px-3 py-3 text-xs font-medium text-muted-foreground">Customer</th>
                <th className="text-left px-3 py-3 text-xs font-medium text-muted-foreground hidden sm:table-cell">Description</th>
                <th className="text-right px-3 py-3 text-xs font-medium text-muted-foreground">Amount</th>
                <th className="text-left px-3 py-3 text-xs font-medium text-muted-foreground hidden md:table-cell">Due</th>
                <th className="text-left px-3 py-3 text-xs font-medium text-muted-foreground">Status</th>
                <th className="text-right px-4 py-3 text-xs font-medium text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {filtered.map(inv => {
                const cfg  = STATUS_CONFIG[inv.status];
                const Icon = cfg.icon;
                const over = inv.status === "overdue" ? daysOverdue(inv.due) : 0;
                return (
                  <tr key={inv.id} className="hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-mono font-semibold text-sm text-foreground">{inv.id}</div>
                      <div className="text-[10px] text-muted-foreground mt-0.5">{inv.techName}</div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-medium text-sm">{inv.customerName}</div>
                    </td>
                    <td className="px-3 py-3 hidden sm:table-cell">
                      <div className="text-xs text-muted-foreground max-w-52 truncate">{inv.description}</div>
                    </td>
                    <td className="px-3 py-3 text-right">
                      <span className="font-semibold">{fmt(inv.amount)}</span>
                    </td>
                    <td className="px-3 py-3 hidden md:table-cell">
                      <div className="text-xs text-muted-foreground">{inv.due}</div>
                      {over > 0 && <div className="text-[10px] text-red-500 font-medium">{over}d overdue</div>}
                      {inv.paidDate && (
                        <div className="text-[10px] text-emerald-600">
                          Paid {inv.paidDate}{inv.paymentMethod ? ` · ${PAYMENT_METHOD_LABELS[inv.paymentMethod]}` : ""}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <Badge variant="secondary" className={`text-[10px] gap-1 ${cfg.color}`}>
                        <Icon className="size-3" />{cfg.label}
                      </Badge>
                      {inv.reminderSent && inv.status === "overdue" && (
                        <div className="text-[9px] text-amber-500 mt-0.5 flex items-center gap-0.5">
                          <Bell className="size-2.5" /> Reminded
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button size="sm" variant="ghost" className="h-7 px-2 text-xs"
                          onClick={() => { setSelected(inv); setDetailOpen(true); }}>
                          <Eye className="size-3.5" />
                        </Button>
                        {inv.status === "draft" && (
                          <Button size="sm" variant="outline" className="h-7 px-2 text-xs gap-1"
                            onClick={() => markAs(inv.id, "sent")}>
                            <Send className="size-3" /> Send
                          </Button>
                        )}
                        {(inv.status === "sent" || inv.status === "overdue") && (
                          <Button size="sm" className="h-7 px-2 text-xs gap-1 bg-emerald-600 hover:bg-emerald-700"
                            onClick={() => { setPaidInv(inv); setPaidOpen(true); }}>
                            <CheckCircle2 className="size-3" /> Paid
                          </Button>
                        )}
                        {inv.status === "overdue" && !inv.reminderSent && (
                          <Button size="sm" variant="outline" className="h-7 px-2 text-xs gap-1 text-amber-600 border-amber-300"
                            onClick={() => sendReminder(inv.id)}>
                            <Bell className="size-3" /> Remind
                          </Button>
                        )}
                        {inv.status === "paid" && (
                          <Button size="sm" variant="outline" className="h-7 px-2 text-xs gap-1 text-muted-foreground" disabled>
                            <Download className="size-3" /> PDF
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-muted-foreground text-sm">
                    No invoices match your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <CreateInvoiceDialog  open={createOpen}  onClose={() => setCreateOpen(false)}  onSave={addInvoice} />
      <InvoiceDetailDialog
        inv={selected} open={detailOpen} onClose={() => { setDetailOpen(false); setSelected(null); }}
        onMarkSent={id => markAs(id, "sent")}
        onOpenPaid={inv => { setPaidInv(inv); setPaidOpen(true); }}
        onReminder={sendReminder}
      />
      <MarkPaidDialog
        inv={paidInv} open={paidOpen} onClose={() => { setPaidOpen(false); setPaidInv(null); }}
        onConfirm={recordPayment}
      />
    </div>
  );
}
