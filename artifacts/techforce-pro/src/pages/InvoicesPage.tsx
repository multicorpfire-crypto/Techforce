import { useState } from "react";
import {
  FileText,
  DollarSign,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Send,
  Download,
  Plus,
  Search,
  Filter,
  Eye,
  TrendingUp,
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { customers, employees } from "@/lib/mockData";

type InvoiceStatus = "draft" | "sent" | "paid" | "overdue";

interface Invoice {
  id: string;
  customerId: string;
  customerName: string;
  jobIds: string[];
  description: string;
  amount: number;
  status: InvoiceStatus;
  issued: string;
  due: string;
  paidDate?: string;
  techName: string;
  notes: string;
}

const INVOICES: Invoice[] = [
  { id: "INV-2460", customerId: "C-7", customerName: "BCOGov — Glen Arm", jobIds: ["J-1005", "J-1006"], description: "Sprinkler & Extinguisher Annual — Main Campus + Satellite", amount: 3250, status: "draft", issued: "2026-06-10", due: "2026-08-09", techName: "Sarah Johnson", notes: "" },
  { id: "INV-2459", customerId: "C-2", customerName: "Lincoln Elementary", jobIds: ["J-1004"], description: "Sprinkler Test + Extinguisher Annual — 3 Buildings", amount: 2100, status: "sent", issued: "2026-06-05", due: "2026-08-04", techName: "Derek Williams", notes: "Net 60 terms per contract" },
  { id: "INV-2458", customerId: "C-6", customerName: "Olive Garden", jobIds: ["J-1001"], description: "Hood Suppression + Extinguisher — Columbia & Towson", amount: 1850, status: "sent", issued: "2026-06-02", due: "2026-07-02", techName: "Sarah Johnson", notes: "" },
  { id: "INV-2457", customerId: "C-3", customerName: "Metro Office Park", jobIds: ["J-1003"], description: "Sprinkler Annual Inspection — Building A, B, C", amount: 4200, status: "overdue", issued: "2026-05-01", due: "2026-06-30", techName: "Derek Williams", notes: "Second notice sent 6/8" },
  { id: "INV-2456", customerId: "C-5", customerName: "Harbor Condos", jobIds: ["J-1007"], description: "Extinguisher Annual — Tower A & B", amount: 1380, status: "overdue", issued: "2026-04-15", due: "2026-06-14", techName: "Kevin Park", notes: "Contract expiring — follow up on renewal" },
  { id: "INV-2455", customerId: "C-1", customerName: "ABC Restaurant", jobIds: ["J-1002"], description: "Suppression Inspection — 3 Locations", amount: 2850, status: "paid", issued: "2026-05-20", due: "2026-07-19", paidDate: "2026-06-08", techName: "Angela Davis", notes: "" },
  { id: "INV-2454", customerId: "C-4", customerName: "Sunrise Group Home", jobIds: ["J-1008"], description: "Full Fire Safety Inspection — Main + West Wing", amount: 1200, status: "paid", issued: "2026-05-10", due: "2026-07-09", paidDate: "2026-06-01", techName: "Marcus Taylor", notes: "" },
  { id: "INV-2453", customerId: "C-8", customerName: "Chipotle", jobIds: ["J-1009"], description: "Hood Suppression — Ellicott City & Columbia", amount: 1650, status: "paid", issued: "2026-04-28", due: "2026-06-27", paidDate: "2026-05-25", techName: "Sarah Johnson", notes: "" },
  { id: "INV-2452", customerId: "C-9", customerName: "Towson Town Center", jobIds: ["J-1010"], description: "Extinguisher + Exit Light Annual — Main Mall", amount: 2400, status: "paid", issued: "2026-04-10", due: "2026-06-09", paidDate: "2026-05-30", techName: "Kevin Park", notes: "" },
  { id: "INV-2451", customerId: "C-10", customerName: "Patapsco High School", jobIds: ["J-1011"], description: "Sprinkler Test + Extinguisher — Main & Gym", amount: 1950, status: "paid", issued: "2026-03-25", due: "2026-05-24", paidDate: "2026-05-10", techName: "Derek Williams", notes: "" },
];

const STATUS_CONFIG: Record<InvoiceStatus, { label: string; color: string; icon: React.ComponentType<{ className?: string }> }> = {
  draft: { label: "Draft", color: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300", icon: FileText },
  sent: { label: "Sent", color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300", icon: Send },
  paid: { label: "Paid", color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300", icon: CheckCircle2 },
  overdue: { label: "Overdue", color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300", icon: AlertTriangle },
};

function formatCurrency(v: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(v);
}

function daysOverdue(due: string) {
  const d = new Date(due);
  const now = new Date();
  return Math.floor((now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
}

export function InvoicesPage() {
  const [invoices, setInvoices] = useState<Invoice[]>(INVOICES);
  const [statusFilter, setStatusFilter] = useState<InvoiceStatus | "all">("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Invoice | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  const filtered = invoices.filter(inv => {
    if (statusFilter !== "all" && inv.status !== statusFilter) return false;
    if (search && !inv.customerName.toLowerCase().includes(search.toLowerCase()) && !inv.id.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  function markAs(id: string, status: InvoiceStatus) {
    setInvoices(prev => prev.map(inv => {
      if (inv.id !== id) return inv;
      return { ...inv, status, paidDate: status === "paid" ? new Date().toISOString().slice(0, 10) : inv.paidDate };
    }));
  }

  const totals = {
    total: invoices.reduce((s, i) => s + i.amount, 0),
    outstanding: invoices.filter(i => i.status === "sent" || i.status === "overdue").reduce((s, i) => s + i.amount, 0),
    overdue: invoices.filter(i => i.status === "overdue").reduce((s, i) => s + i.amount, 0),
    paid: invoices.filter(i => i.status === "paid").reduce((s, i) => s + i.amount, 0),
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
            {invoices.length} invoices · {formatCurrency(totals.outstanding)} outstanding
          </p>
        </div>
        <Button size="sm" className="gap-1.5 self-start sm:self-auto" onClick={() => setCreateOpen(true)}>
          <Plus className="size-3.5" /> New Invoice
        </Button>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Total Invoiced", value: totals.total, icon: TrendingUp, color: "text-foreground", bg: "bg-muted/50" },
          { label: "Outstanding", value: totals.outstanding, icon: Clock, color: "text-blue-600", bg: "bg-blue-50 dark:bg-blue-900/20" },
          { label: "Overdue", value: totals.overdue, icon: AlertTriangle, color: "text-red-500", bg: "bg-red-50 dark:bg-red-900/20" },
          { label: "Collected", value: totals.paid, icon: CheckCircle2, color: "text-emerald-600", bg: "bg-emerald-50 dark:bg-emerald-900/20" },
        ].map(kpi => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label}>
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center gap-3">
                  <div className={`size-10 rounded-lg ${kpi.bg} flex items-center justify-center`}>
                    <Icon className={`size-5 ${kpi.color}`} />
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground">{kpi.label}</div>
                    <div className={`text-xl font-bold ${kpi.color}`}>{formatCurrency(kpi.value)}</div>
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
          <Input placeholder="Search customer or invoice #…" className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Tabs value={statusFilter} onValueChange={v => setStatusFilter(v as InvoiceStatus | "all")}>
          <TabsList>
            <TabsTrigger value="all">All ({invoices.length})</TabsTrigger>
            <TabsTrigger value="draft">Draft ({invoices.filter(i => i.status === "draft").length})</TabsTrigger>
            <TabsTrigger value="sent">Sent ({invoices.filter(i => i.status === "sent").length})</TabsTrigger>
            <TabsTrigger value="overdue">Overdue ({invoices.filter(i => i.status === "overdue").length})</TabsTrigger>
            <TabsTrigger value="paid">Paid ({invoices.filter(i => i.status === "paid").length})</TabsTrigger>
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
                const cfg = STATUS_CONFIG[inv.status];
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
                      <span className="font-semibold">{formatCurrency(inv.amount)}</span>
                    </td>
                    <td className="px-3 py-3 hidden md:table-cell">
                      <div className="text-xs text-muted-foreground">{inv.due}</div>
                      {over > 0 && <div className="text-[10px] text-red-500 font-medium">{over}d overdue</div>}
                      {inv.paidDate && <div className="text-[10px] text-emerald-600">Paid {inv.paidDate}</div>}
                    </td>
                    <td className="px-3 py-3">
                      <Badge variant="secondary" className={`text-[10px] gap-1 ${cfg.color}`}>
                        <Icon className="size-3" />
                        {cfg.label}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => { setSelected(inv); setDetailOpen(true); }}>
                          <Eye className="size-3.5" />
                        </Button>
                        {inv.status === "draft" && (
                          <Button size="sm" variant="outline" className="h-7 px-2 text-xs gap-1" onClick={() => markAs(inv.id, "sent")}>
                            <Send className="size-3" /> Send
                          </Button>
                        )}
                        {(inv.status === "sent" || inv.status === "overdue") && (
                          <Button size="sm" className="h-7 px-2 text-xs gap-1 bg-emerald-600 hover:bg-emerald-700" onClick={() => markAs(inv.id, "paid")}>
                            <CheckCircle2 className="size-3" /> Paid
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
                  <td colSpan={7} className="px-4 py-12 text-center text-muted-foreground text-sm">No invoices match your filter.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Invoice Detail Dialog */}
      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        {selected && (
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <FileText className="size-5 text-primary" />
                {selected.id}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="rounded-xl border border-border p-4 space-y-3 text-sm">
                {[
                  ["Customer", selected.customerName],
                  ["Description", selected.description],
                  ["Amount", formatCurrency(selected.amount)],
                  ["Issued", selected.issued],
                  ["Due", selected.due],
                  ["Status", STATUS_CONFIG[selected.status].label],
                  ["Tech", selected.techName],
                  ...(selected.paidDate ? [["Paid On", selected.paidDate]] : []),
                  ...(selected.notes ? [["Notes", selected.notes]] : []),
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between items-start gap-4">
                    <span className="text-muted-foreground shrink-0">{k}</span>
                    <span className="font-medium text-right">{v}</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-end gap-2">
                {selected.status === "draft" && (
                  <Button onClick={() => { markAs(selected.id, "sent"); setDetailOpen(false); }} className="gap-1.5">
                    <Send className="size-4" /> Send Invoice
                  </Button>
                )}
                {(selected.status === "sent" || selected.status === "overdue") && (
                  <Button className="gap-1.5 bg-emerald-600 hover:bg-emerald-700" onClick={() => { markAs(selected.id, "paid"); setDetailOpen(false); }}>
                    <CheckCircle2 className="size-4" /> Mark as Paid
                  </Button>
                )}
                <Button variant="outline" onClick={() => setDetailOpen(false)}>Close</Button>
              </div>
            </div>
          </DialogContent>
        )}
      </Dialog>

      {/* Create Invoice Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="size-5 text-primary" /> New Invoice
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-xs">Customer</Label>
              <Select>
                <SelectTrigger><SelectValue placeholder="Select customer…" /></SelectTrigger>
                <SelectContent>
                  {customers.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Technician</Label>
              <Select>
                <SelectTrigger><SelectValue placeholder="Select tech…" /></SelectTrigger>
                <SelectContent>
                  {employees.map(e => <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Description</Label>
              <Input placeholder="Services performed…" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Amount ($)</Label>
                <Input type="number" placeholder="0" />
              </div>
              <div>
                <Label className="text-xs">Due Date</Label>
                <Input type="date" />
              </div>
            </div>
            <div>
              <Label className="text-xs">Notes</Label>
              <Textarea placeholder="Payment terms, special instructions…" rows={2} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button onClick={() => setCreateOpen(false)}>Save as Draft</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
