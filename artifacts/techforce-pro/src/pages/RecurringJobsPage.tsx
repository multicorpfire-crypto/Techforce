import { useEffect, useState } from "react";
import {
  ArrowUpDown,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  MapPin,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Star,
  StarOff,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  getJobs,
  getCustomers,
  serviceTypeLabel,
  type ApiJob,
  type ApiCustomer,
} from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

// ─── Types ────────────────────────────────────────────────────────────────────

type SortKey = "customer" | "location" | "dueMonth" | "zip" | "serviceType";

interface RecurringEntry {
  job: ApiJob;
  customer: ApiCustomer | undefined;
  dueMonth: string; // "YYYY-MM"
  zip: string;
}

// ─── Recurring IDs localStorage ───────────────────────────────────────────────

const RECURRING_KEY = "tfpro_recurring_ids";

function loadRecurringIds(): Set<number> {
  try {
    const arr = JSON.parse(localStorage.getItem(RECURRING_KEY) ?? "[]") as number[];
    return new Set(arr);
  } catch { return new Set(); }
}

function saveRecurringIds(ids: Set<number>) {
  localStorage.setItem(RECURRING_KEY, JSON.stringify([...ids]));
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

function getDueMonth(job: ApiJob): string {
  if (job.scheduledDate) {
    const d = new Date(job.scheduledDate);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function fmtMonth(ym: string): string {
  const [y, m] = ym.split("-");
  return `${MONTHS[Number(m) - 1]} ${y}`;
}

function extractZip(address: string): string {
  const match = address.match(/\b\d{5}\b/);
  return match ? match[0] : "—";
}

function statusColor(status: string) {
  if (status === "completed") return "bg-emerald-600";
  if (status === "in_progress" || status === "in-progress") return "bg-blue-600";
  if (status === "return" || status === "will_return") return "bg-orange-500";
  if (status === "reschedule") return "bg-red-500";
  if (status === "emergency") return "bg-red-700";
  return "bg-muted-foreground";
}

function statusLabel(status: string) {
  if (status === "completed") return "Completed";
  if (status === "in_progress" || status === "in-progress") return "In Progress";
  if (status === "return" || status === "will_return") return "Return Visit";
  if (status === "reschedule") return "Needs Reschedule";
  if (status === "emergency") return "Emergency";
  return "Scheduled";
}

// ─── Component ────────────────────────────────────────────────────────────────

export function RecurringJobsPage() {
  const { user } = useAuth();
  const isManager = user?.role === "manager";

  const [jobs,      setJobs]      = useState<ApiJob[]>([]);
  const [customers, setCustomers] = useState<ApiCustomer[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [sortKey,   setSortKey]   = useState<SortKey>("dueMonth");
  const [sortDir,   setSortDir]   = useState<"asc" | "desc">("asc");
  const [search,    setSearch]    = useState("");
  const [filterMonth,    setFilterMonth]    = useState<string>("");
  const [filterCustomer, setFilterCustomer] = useState<string>("");

  // Recurring IDs managed by manager
  const [recurringIds, setRecurringIds] = useState<Set<number>>(loadRecurringIds);

  // "Add job" dialog
  const [addOpen, setAddOpen] = useState(false);
  const [addSearch, setAddSearch] = useState("");

  useEffect(() => {
    Promise.all([getJobs(), getCustomers()])
      .then(([j, c]) => {
        setJobs(j);
        setCustomers(c);
        // Seed all existing jobs as recurring on first load if none set
        const ids = loadRecurringIds();
        if (ids.size === 0 && j.length > 0) {
          const all = new Set(j.map(job => job.id));
          setRecurringIds(all);
          saveRecurringIds(all);
        } else {
          setRecurringIds(ids);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  function toggleRecurring(jobId: number) {
    setRecurringIds(prev => {
      const next = new Set(prev);
      if (next.has(jobId)) next.delete(jobId);
      else next.add(jobId);
      saveRecurringIds(next);
      return next;
    });
  }

  // Only show jobs marked as recurring
  const recurringJobs = jobs.filter(j => recurringIds.has(j.id));

  // Build recurring entries
  const entries: RecurringEntry[] = recurringJobs.map(job => ({
    job,
    customer: customers.find(c => c.id === job.customerId),
    dueMonth: getDueMonth(job),
    zip: extractZip(job.customerAddress),
  }));

  // Unique months & customers for filter
  const allMonths    = [...new Set(entries.map(e => e.dueMonth))].sort();
  const allCustomers = [...new Set(entries.map(e => e.job.customerName))].sort();

  // Filter
  const filtered = entries.filter(e => {
    const term = search.toLowerCase();
    const matchSearch = !term || [e.job.customerName, e.job.customerAddress, e.job.serviceType, e.zip].some(v => v?.toLowerCase().includes(term));
    const matchMonth    = !filterMonth    || e.dueMonth        === filterMonth;
    const matchCustomer = !filterCustomer || e.job.customerName === filterCustomer;
    return matchSearch && matchMonth && matchCustomer;
  });

  // Sort
  const sorted = [...filtered].sort((a, b) => {
    let av = "";
    let bv = "";
    if (sortKey === "customer")    { av = a.job.customerName;    bv = b.job.customerName; }
    if (sortKey === "location")    { av = a.job.customerAddress; bv = b.job.customerAddress; }
    if (sortKey === "dueMonth")    { av = a.dueMonth;            bv = b.dueMonth; }
    if (sortKey === "zip")         { av = a.zip;                 bv = b.zip; }
    if (sortKey === "serviceType") { av = a.job.serviceType;     bv = b.job.serviceType; }
    const cmp = av.localeCompare(bv);
    return sortDir === "asc" ? cmp : -cmp;
  });

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortKey(key); setSortDir("asc"); }
  }

  function SortBtn({ k, label }: { k: SortKey; label: string }) {
    const active = sortKey === k;
    return (
      <Button
        variant={active ? "default" : "outline"}
        size="sm"
        className="h-8 gap-1.5 text-xs"
        onClick={() => toggleSort(k)}
      >
        {label}
        <ArrowUpDown className="size-3" />
        {active && <span className="text-[9px]">{sortDir === "asc" ? "↑" : "↓"}</span>}
      </Button>
    );
  }

  const completedCount = sorted.filter(e => e.job.status === "completed").length;
  const scheduledCount = sorted.filter(e => e.job.status === "pending" || e.job.status === "scheduled").length;

  // Jobs NOT in recurring list (for "Add" dialog)
  const nonRecurringJobs = jobs.filter(j => !recurringIds.has(j.id));
  const addFiltered = nonRecurringJobs.filter(j => {
    const term = addSearch.toLowerCase();
    return !term || [j.customerName, j.customerAddress, j.serviceType].some(v => v?.toLowerCase().includes(term));
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
            <RotateCcw className="size-6 text-primary shrink-0" /> Recurring Jobs
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Scheduled & recurring service jobs — sort, filter, and track
          </p>
        </div>
        {isManager && (
          <Button size="sm" className="gap-1.5 self-start sm:self-auto" onClick={() => setAddOpen(true)}>
            <Plus className="size-3.5" /> Add Job to Recurring
          </Button>
        )}
      </div>

      {/* Stats */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <Card><CardContent className="p-4">
          <div className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">Recurring Jobs</div>
          <div className="text-2xl font-extrabold">{recurringJobs.length}</div>
          <div className="text-[10px] text-muted-foreground">{filtered.length} shown</div>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <div className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">Completed</div>
          <div className="text-2xl font-extrabold text-emerald-600">{completedCount}</div>
          <div className="text-[10px] text-muted-foreground">this view</div>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <div className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">Scheduled</div>
          <div className="text-2xl font-extrabold text-blue-600">{scheduledCount}</div>
          <div className="text-[10px] text-muted-foreground">upcoming</div>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <div className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">Customers</div>
          <div className="text-2xl font-extrabold">{allCustomers.length}</div>
          <div className="text-[10px] text-muted-foreground">service accounts</div>
        </CardContent></Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col gap-3">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
              <Input
                className="pl-9 h-9 text-sm"
                placeholder="Search by customer, address, service type, zip…"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap gap-2 items-center">
              {/* Month filter */}
              <Select value={filterMonth} onValueChange={setFilterMonth}>
                <SelectTrigger className="h-8 w-44 text-xs">
                  <SelectValue placeholder="All months" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Months</SelectItem>
                  {allMonths.map(m => (
                    <SelectItem key={m} value={m}>{fmtMonth(m)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Customer filter */}
              <Select value={filterCustomer} onValueChange={setFilterCustomer}>
                <SelectTrigger className="h-8 w-52 text-xs">
                  <SelectValue placeholder="All customers" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Customers</SelectItem>
                  {allCustomers.map(c => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {(filterMonth || filterCustomer || search) && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 text-xs gap-1.5 text-muted-foreground"
                  onClick={() => { setFilterMonth(""); setFilterCustomer(""); setSearch(""); }}
                >
                  <RefreshCw className="size-3" /> Clear
                </Button>
              )}

              <div className="ml-auto flex flex-wrap gap-1.5">
                <span className="text-xs text-muted-foreground self-center">Sort:</span>
                <SortBtn k="customer"    label="Customer" />
                <SortBtn k="location"    label="Location" />
                <SortBtn k="dueMonth"    label="Month" />
                <SortBtn k="zip"         label="Zip" />
                <SortBtn k="serviceType" label="Service" />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Job List */}
      {loading ? (
        <div className="text-center py-12 text-muted-foreground text-sm">Loading recurring jobs…</div>
      ) : sorted.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <RotateCcw className="size-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">
              {recurringJobs.length === 0 ? "No recurring jobs yet. Add jobs using the button above." : "No jobs match your filters."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {/* Column headers for desktop */}
          <div className="hidden md:grid md:grid-cols-12 gap-3 px-4 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            <div className="col-span-3">Customer</div>
            <div className="col-span-3">Address / Zip</div>
            <div className="col-span-2">Service Type</div>
            <div className="col-span-2">Due Month</div>
            <div className="col-span-1">Status</div>
            {isManager && <div className="col-span-1 text-right">Revenue</div>}
          </div>

          {sorted.map(({ job, dueMonth, zip }) => (
            <Card key={job.id} className="hover:shadow-sm transition-shadow">
              <CardContent className="p-4">
                {/* Mobile layout */}
                <div className="md:hidden space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold">{job.customerName}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{serviceTypeLabel(job.serviceType)}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Badge className={`text-[9px] ${statusColor(job.status)} text-white border-0`}>
                        {statusLabel(job.status)}
                      </Badge>
                      {isManager && (
                        <button
                          onClick={() => toggleRecurring(job.id)}
                          className="text-muted-foreground hover:text-amber-500 transition-colors"
                          title="Remove from recurring"
                        >
                          <StarOff className="size-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-3 text-[11px] text-muted-foreground">
                    <span className="flex items-center gap-1"><MapPin className="size-3" /> {job.customerAddress}</span>
                    <span className="flex items-center gap-1"><Calendar className="size-3" /> {fmtMonth(dueMonth)}</span>
                    {job.employeeName && (
                      <span className="flex items-center gap-1"><CheckCircle2 className="size-3" /> {job.employeeName}</span>
                    )}
                  </div>
                  {isManager && job.revenue > 0 && (
                    <p className="text-xs font-semibold text-emerald-600">${job.revenue.toLocaleString()}</p>
                  )}
                </div>

                {/* Desktop layout */}
                <div className="hidden md:grid md:grid-cols-12 gap-3 items-center">
                  <div className="col-span-3">
                    <p className="text-sm font-semibold">{job.customerName}</p>
                    {job.employeeName && (
                      <p className="text-[11px] text-muted-foreground mt-0.5">Tech: {job.employeeName}</p>
                    )}
                  </div>
                  <div className="col-span-3 min-w-0">
                    <p className="text-xs text-muted-foreground truncate flex items-center gap-1">
                      <MapPin className="size-3 shrink-0" /> {job.customerAddress}
                    </p>
                    <p className="text-[10px] font-medium text-foreground mt-0.5">ZIP: {zip}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-xs">{serviceTypeLabel(job.serviceType)}</p>
                  </div>
                  <div className="col-span-2">
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Calendar className="size-3" />
                      <span>{fmtMonth(dueMonth)}</span>
                    </div>
                    {job.scheduledDate && (
                      <p className="text-[10px] text-muted-foreground mt-0.5">
                        {new Date(job.scheduledDate).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                      </p>
                    )}
                  </div>
                  <div className="col-span-1">
                    <Badge className={`text-[9px] ${statusColor(job.status)} text-white border-0`}>
                      {statusLabel(job.status)}
                    </Badge>
                  </div>
                  {isManager && (
                    <div className="col-span-1 text-right flex items-center justify-end gap-2">
                      {job.revenue > 0 ? (
                        <span className="text-xs font-semibold text-emerald-600">${job.revenue.toLocaleString()}</span>
                      ) : (
                        <span className="text-[10px] text-muted-foreground">—</span>
                      )}
                      <button
                        onClick={() => toggleRecurring(job.id)}
                        className="text-amber-500 hover:text-muted-foreground transition-colors"
                        title="Remove from recurring"
                      >
                        <StarOff className="size-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* ── Add Job to Recurring Dialog ──────────────────────────────────── */}
      {isManager && (
        <Dialog open={addOpen} onOpenChange={o => !o && setAddOpen(false)}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Star className="size-4 text-amber-500" /> Add Jobs to Recurring
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div className="relative">
                <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
                <Input
                  className="pl-9 text-sm"
                  placeholder="Search jobs to add…"
                  value={addSearch}
                  onChange={e => setAddSearch(e.target.value)}
                />
              </div>
              <div className="space-y-1.5 max-h-72 overflow-y-auto">
                {addFiltered.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    {nonRecurringJobs.length === 0 ? "All jobs are already in the recurring list." : "No jobs match your search."}
                  </p>
                ) : (
                  addFiltered.map(job => (
                    <div key={job.id} className="flex items-center gap-3 p-2.5 rounded-lg border hover:bg-accent/30 transition-colors">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{job.customerName}</p>
                        <p className="text-[11px] text-muted-foreground">{serviceTypeLabel(job.serviceType)} · {job.scheduledDate ?? "No date"}</p>
                      </div>
                      <Button
                        size="sm"
                        className="h-7 text-xs gap-1 shrink-0"
                        onClick={() => toggleRecurring(job.id)}
                      >
                        <Plus className="size-3" /> Add
                      </Button>
                    </div>
                  ))
                )}
              </div>
              <Button variant="outline" className="w-full" onClick={() => setAddOpen(false)}>Done</Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
