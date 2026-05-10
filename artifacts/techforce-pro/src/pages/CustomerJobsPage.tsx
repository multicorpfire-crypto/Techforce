import { useState, useMemo } from "react";
import {
  ArrowLeft,
  ArrowUpDown,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FilterX,
  MapPin,
  Search,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useNavigate } from "react-router-dom";

// ─── Static job data (combines upcoming + historical inspections) ─────────────

type JobEntry = {
  id: string;
  location: string;
  address: string;
  zipcode: string;
  type: string;
  date: string;             // ISO-ish: "May 1, 2026" or sortable
  dateIso: string;          // YYYY-MM-DD for sorting
  month: string;            // "May 2026"
  tech: string;
  status: "scheduled" | "pending" | "completed" | "failed";
  result?: "pass" | "fail";
  units?: number;
  deficiencies?: number;
  invoiceAmt?: string;
};

const ALL_JOBS: JobEntry[] = [
  // Upcoming
  { id: "U-001", location: "Hammond High School",        address: "8800 Guilford Rd, Columbia, MD",            zipcode: "21046", type: "Extinguisher Annual + Suppression",  date: "Jun 18, 2026", dateIso: "2026-06-18", month: "Jun 2026", tech: "Marcus Taylor",  status: "scheduled" },
  { id: "U-002", location: "Admin Building",              address: "10910 Clarksville Pike, Ellicott City, MD", zipcode: "21042", type: "Full Fire Safety Inspection",         date: "Jun 25, 2026", dateIso: "2026-06-25", month: "Jun 2026", tech: "Sarah Johnson",  status: "scheduled" },
  { id: "U-003", location: "Wilde Lake High School",      address: "5460 Trumpeter Rd, Columbia, MD",           zipcode: "21044", type: "Sprinkler System Test",               date: "Jul 10, 2026", dateIso: "2026-07-10", month: "Jul 2026", tech: "TBD",            status: "pending"   },
  // Historical
  { id: "H-001", location: "Talbott Springs Elementary",  address: "9550 Basket Ring Rd, Columbia, MD",         zipcode: "21045", type: "Extinguisher Annual",                 date: "Mar 22, 2026", dateIso: "2026-03-22", month: "Mar 2026", tech: "Kevin Park",    status: "completed", result: "pass", units: 24, deficiencies: 0, invoiceAmt: "$1,200" },
  { id: "H-002", location: "Harper's Choice Middle",      address: "5450 Beaverkill Rd, Columbia, MD",          zipcode: "21044", type: "Suppression + Extinguisher",          date: "May 1, 2026",  dateIso: "2026-05-01", month: "May 2026", tech: "Sarah Johnson", status: "completed", result: "pass", units: 18, deficiencies: 1, invoiceAmt: "$2,850" },
  { id: "H-003", location: "Wilde Lake High School",      address: "5460 Trumpeter Rd, Columbia, MD",           zipcode: "21044", type: "Full Fire Safety",                    date: "Apr 15, 2026", dateIso: "2026-04-15", month: "Apr 2026", tech: "Angela Davis",  status: "completed", result: "pass", units: 32, deficiencies: 2, invoiceAmt: "$3,400" },
  { id: "H-004", location: "Oakland Mills Middle",        address: "9540 Kilimanjaro Rd, Columbia, MD",         zipcode: "21045", type: "Extinguisher Annual",                 date: "Apr 16, 2026", dateIso: "2026-04-16", month: "Apr 2026", tech: "Marcus Taylor", status: "completed", result: "pass", units: 20, deficiencies: 0, invoiceAmt: "$1,800" },
  { id: "H-005", location: "Hammond High School",         address: "8800 Guilford Rd, Columbia, MD",            zipcode: "21046", type: "Suppression Inspection",               date: "Feb 10, 2026", dateIso: "2026-02-10", month: "Feb 2026", tech: "Angela Davis",  status: "failed",    result: "fail", units: 14, deficiencies: 3, invoiceAmt: "$2,100" },
];

type SortKey = "dateIso" | "location" | "zipcode" | "month" | "status";
type SortDir = "asc" | "desc";

const SORT_LABELS: Record<SortKey, string> = {
  dateIso:  "Due Date",
  location: "Location",
  zipcode:  "Zip Code",
  month:    "Month Due",
  status:   "Status",
};

function statusPriority(s: JobEntry["status"]) {
  return { pending: 0, scheduled: 1, completed: 2, failed: 3 }[s] ?? 99;
}

const STATUS_BADGE: Record<JobEntry["status"], { label: string; className: string }> = {
  scheduled: { label: "Scheduled",  className: "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300" },
  pending:   { label: "Pending",    className: "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300" },
  completed: { label: "Completed",  className: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300" },
  failed:    { label: "Needs Work", className: "bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-300" },
};

export function CustomerJobsPage() {
  const navigate = useNavigate();

  const [search, setSearch]       = useState("");
  const [filterStatus, setFilter] = useState<"all" | "done" | "pending">("all");
  const [sortKey, setSortKey]     = useState<SortKey>("dateIso");
  const [sortDir, setSortDir]     = useState<SortDir>("asc");

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortKey(key); setSortDir("asc"); }
  }

  const filtered = useMemo(() => {
    let jobs = [...ALL_JOBS];

    // Text search
    if (search.trim()) {
      const q = search.toLowerCase();
      jobs = jobs.filter(j =>
        j.location.toLowerCase().includes(q) ||
        j.type.toLowerCase().includes(q) ||
        j.zipcode.includes(q) ||
        j.tech.toLowerCase().includes(q) ||
        j.address.toLowerCase().includes(q)
      );
    }

    // Status filter
    if (filterStatus === "done") {
      jobs = jobs.filter(j => j.status === "completed" || j.status === "failed");
    } else if (filterStatus === "pending") {
      jobs = jobs.filter(j => j.status === "scheduled" || j.status === "pending");
    }

    // Sort
    jobs.sort((a, b) => {
      let cmp = 0;
      if (sortKey === "dateIso") cmp = a.dateIso.localeCompare(b.dateIso);
      else if (sortKey === "location") cmp = a.location.localeCompare(b.location);
      else if (sortKey === "zipcode") cmp = a.zipcode.localeCompare(b.zipcode);
      else if (sortKey === "month") cmp = a.dateIso.slice(0, 7).localeCompare(b.dateIso.slice(0, 7));
      else if (sortKey === "status") cmp = statusPriority(a.status) - statusPriority(b.status);
      return sortDir === "asc" ? cmp : -cmp;
    });

    return jobs;
  }, [search, filterStatus, sortKey, sortDir]);

  const done    = ALL_JOBS.filter(j => j.status === "completed" || j.status === "failed").length;
  const pending = ALL_JOBS.filter(j => j.status === "scheduled" || j.status === "pending").length;

  function SortBtn({ col }: { col: SortKey }) {
    const active = sortKey === col;
    return (
      <button
        className={`flex items-center gap-1 text-xs font-semibold transition-colors ${active ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}
        onClick={() => toggleSort(col)}
      >
        {SORT_LABELS[col]}
        {active
          ? sortDir === "asc" ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />
          : <ArrowUpDown className="size-3 opacity-50" />}
      </button>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/customer-portal")}>
            <ArrowLeft className="size-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              <Building2 className="size-6 text-primary" />
              My Jobs & Locations
            </h1>
            <p className="text-muted-foreground text-sm mt-0.5">Howard County Public Schools</p>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-3 gap-3">
        <Card><CardContent className="p-4">
          <div className="text-[10px] font-semibold uppercase text-muted-foreground mb-1">Total Jobs</div>
          <div className="text-2xl font-extrabold">{ALL_JOBS.length}</div>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <div className="text-[10px] font-semibold uppercase text-muted-foreground mb-1">Completed</div>
          <div className="text-2xl font-extrabold text-emerald-600">{done}</div>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <div className="text-[10px] font-semibold uppercase text-muted-foreground mb-1">Upcoming</div>
          <div className="text-2xl font-extrabold text-primary">{pending}</div>
        </CardContent></Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Calendar className="size-4 text-primary" /> All Jobs
          </CardTitle>
          <CardDescription>{filtered.length} of {ALL_JOBS.length} jobs shown</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" />
              <Input
                placeholder="Search location, type, tech, zip…"
                className="pl-8 h-9 text-sm"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
            <Select value={filterStatus} onValueChange={v => setFilter(v as typeof filterStatus)}>
              <SelectTrigger className="w-44 h-9 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="pending">Upcoming / Not Done</SelectItem>
                <SelectItem value="done">Completed / Done</SelectItem>
              </SelectContent>
            </Select>
            {(search || filterStatus !== "all") && (
              <Button variant="ghost" size="sm" className="gap-1.5 h-9 shrink-0" onClick={() => { setSearch(""); setFilter("all"); }}>
                <FilterX className="size-3.5" /> Clear
              </Button>
            )}
          </div>

          {/* Sort pills */}
          <div className="flex flex-wrap gap-2 items-center">
            <span className="text-xs text-muted-foreground font-medium">Sort:</span>
            {(Object.keys(SORT_LABELS) as SortKey[]).map(key => (
              <button
                key={key}
                onClick={() => toggleSort(key)}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs border transition-colors ${sortKey === key ? "bg-primary text-primary-foreground border-primary" : "bg-muted/40 text-muted-foreground hover:bg-muted border-border"}`}
              >
                {SORT_LABELS[key]}
                {sortKey === key && (sortDir === "asc" ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />)}
              </button>
            ))}
          </div>

          {/* Table */}
          <div className="rounded-lg border overflow-hidden">
            {/* Desktop header */}
            <div className="hidden md:grid grid-cols-[1fr_1fr_auto_auto_auto] gap-px bg-muted/40 border-b">
              <div className="px-4 py-2.5 bg-background">
                <SortBtn col="location" />
              </div>
              <div className="px-4 py-2.5 bg-background">
                <span className="text-xs font-semibold text-muted-foreground">Type / Tech</span>
              </div>
              <div className="px-4 py-2.5 bg-background">
                <SortBtn col="dateIso" />
              </div>
              <div className="px-4 py-2.5 bg-background">
                <SortBtn col="zipcode" />
              </div>
              <div className="px-4 py-2.5 bg-background">
                <SortBtn col="status" />
              </div>
            </div>

            <div className="divide-y">
              {filtered.length === 0 && (
                <div className="text-center py-12 text-muted-foreground text-sm">
                  No jobs match your filters.
                </div>
              )}
              {filtered.map(job => {
                const badge = STATUS_BADGE[job.status];
                const isDone = job.status === "completed" || job.status === "failed";
                return (
                  <div key={job.id} className="p-4 hover:bg-muted/20 transition-colors">
                    {/* Mobile layout */}
                    <div className="md:hidden space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-semibold text-sm">{job.location}</div>
                        <Badge variant="outline" className={`text-[10px] ${badge.className} shrink-0`}>{badge.label}</Badge>
                      </div>
                      <div className="text-xs text-muted-foreground flex items-center gap-1">
                        <MapPin className="size-3 shrink-0" /> {job.address}
                      </div>
                      <div className="text-xs text-muted-foreground">{job.type}</div>
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span className="flex items-center gap-1"><Clock className="size-3" /> {job.date}</span>
                        <span>ZIP {job.zipcode}</span>
                      </div>
                      {isDone && job.result && (
                        <div className="flex items-center gap-3 text-xs">
                          <span className={job.result === "pass" ? "text-emerald-600 font-semibold" : "text-red-600 font-semibold"}>
                            {job.result === "pass" ? "✓ Pass" : "✗ Fail"}
                          </span>
                          {job.deficiencies !== undefined && <span className="text-muted-foreground">{job.deficiencies} deficiencies</span>}
                          {job.invoiceAmt && <span className="font-medium">{job.invoiceAmt}</span>}
                        </div>
                      )}
                    </div>

                    {/* Desktop layout */}
                    <div className="hidden md:grid grid-cols-[1fr_1fr_auto_auto_auto] gap-4 items-start">
                      <div>
                        <div className="font-semibold text-sm">{job.location}</div>
                        <div className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                          <MapPin className="size-3 shrink-0" /> {job.address}
                        </div>
                      </div>
                      <div>
                        <div className="text-sm">{job.type}</div>
                        <div className="text-xs text-muted-foreground mt-0.5">Tech: {job.tech}</div>
                        {isDone && job.result && (
                          <div className="flex items-center gap-2 mt-1 text-xs">
                            <span className={job.result === "pass" ? "text-emerald-600 font-semibold" : "text-red-600 font-semibold"}>
                              {job.result === "pass" ? "✓ Pass" : "✗ Fail"}
                            </span>
                            {job.deficiencies !== undefined && <span className="text-muted-foreground">{job.deficiencies} deficiencies</span>}
                            {job.invoiceAmt && <span className="font-medium ml-1">{job.invoiceAmt}</span>}
                          </div>
                        )}
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-medium whitespace-nowrap">{job.date}</div>
                        <div className="text-xs text-muted-foreground">{job.month}</div>
                      </div>
                      <div className="text-right">
                        <span className="text-xs font-mono text-muted-foreground">{job.zipcode}</span>
                      </div>
                      <div className="text-right">
                        <Badge variant="outline" className={`text-[10px] whitespace-nowrap ${badge.className}`}>{badge.label}</Badge>
                        {isDone && (
                          <div className="mt-1 flex justify-end">
                            <CheckCircle2 className="size-3.5 text-emerald-500" />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
