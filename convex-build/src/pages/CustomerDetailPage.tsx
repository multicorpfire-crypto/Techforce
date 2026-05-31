import {
  ArrowLeft, Building2, Calendar, CheckCircle2, Clock,
  DollarSign, FileText, Link as LinkIcon, MapPin, Phone,
  Plus, RefreshCw, RotateCcw, User, AlertCircle, Wrench,
  ChevronDown, ChevronUp, CalendarClock, Star,
} from "lucide-react";
import { useState, useMemo } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useAuth } from "@/contexts/AuthContext";
import { AddJobDialog } from "@/components/AddJobDialog";

// ─── Helpers ─────────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<string, {
  label: string;
  bg: string;
  text: string;
  icon: React.ComponentType<{ className?: string }>;
}> = {
  pending:     { label: "Pending",     bg: "bg-amber-100 dark:bg-amber-950/40",    text: "text-amber-700 dark:text-amber-400",    icon: Clock },
  scheduled:   { label: "Scheduled",   bg: "bg-blue-100 dark:bg-blue-950/40",     text: "text-blue-700 dark:text-blue-400",     icon: Calendar },
  in_progress: { label: "In Progress", bg: "bg-indigo-100 dark:bg-indigo-950/40", text: "text-indigo-700 dark:text-indigo-400", icon: RefreshCw },
  completed:   { label: "Completed",   bg: "bg-emerald-100 dark:bg-emerald-950/40",text:"text-emerald-700 dark:text-emerald-400",icon: CheckCircle2 },
  return:      { label: "Return",      bg: "bg-red-100 dark:bg-red-950/40",        text: "text-red-700 dark:text-red-400",        icon: RotateCcw },
  reschedule:  { label: "Reschedule",  bg: "bg-purple-100 dark:bg-purple-950/40", text: "text-purple-700 dark:text-purple-400", icon: CalendarClock },
  will_return: { label: "Will Return", bg: "bg-orange-100 dark:bg-orange-950/40", text: "text-orange-700 dark:text-orange-400", icon: RotateCcw },
  emergency:   { label: "Emergency",   bg: "bg-red-200 dark:bg-red-950/60",        text: "text-red-800 dark:text-red-300",        icon: AlertCircle },
};

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? { label: status, bg: "bg-gray-100 dark:bg-gray-800", text: "text-gray-600 dark:text-gray-400", icon: Clock };
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${cfg.bg} ${cfg.text}`}>
      <Icon className="size-3" />{cfg.label}
    </span>
  );
}

function formatDateShort(d?: string) {
  if (!d) return "—";
  try {
    return new Date(d + "T00:00:00").toLocaleDateString("en-US", {
      month: "short", day: "numeric", year: "numeric",
    });
  } catch { return d; }
}

function formatDateGroup(d: string) {
  if (d === "Unscheduled") return { label: "Unscheduled", past: false, isToday: false };
  try {
    const date = new Date(d + "T00:00:00");
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const diffDays = Math.round((date.getTime() - today.getTime()) / 86400000);
    let label = date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
    if (diffDays === 0) label = `Today — ${label}`;
    else if (diffDays === 1) label = `Tomorrow — ${label}`;
    else if (diffDays < 0) label = `${label} (Past)`;
    else if (diffDays <= 7) label = `This Week — ${label}`;
    return { label, past: diffDays < 0, isToday: diffDays === 0 };
  } catch {
    return { label: d, past: false, isToday: false };
  }
}

// ─── Job Card ─────────────────────────────────────────────────────────────────

function JobCard({ job, isManager }: { job: any; isManager: boolean }) {
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(false);
  // Job-specific address — independent of the customer's main address
  const jobAddress = job.locationName || job.customerAddress || "Address not specified";

  return (
    <div
      className="border dark:border-gray-700 rounded-xl bg-white dark:bg-gray-900 hover:border-red-300 dark:hover:border-red-700 transition-colors cursor-pointer"
      onClick={() => navigate(`/jobs/${job._id}`)}
    >
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className="font-semibold text-sm text-gray-900 dark:text-white">
                {job.serviceType?.replace(/_/g, " ") ?? "Service"}
              </span>
              <StatusBadge status={job.status} />
              {job.priority === "high" && (
                <span className="text-[10px] font-bold text-red-600 dark:text-red-400 uppercase">
                  High Priority
                </span>
              )}
            </div>
            {/* Job address — comes from the job record itself, not customer main address */}
            <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              <MapPin className="size-3 shrink-0 text-gray-400" />
              <span className="truncate">{jobAddress}</span>
            </div>
            <div className="flex items-center gap-3 mt-2 flex-wrap text-xs text-gray-500 dark:text-gray-400">
              {job.employeeName && (
                <span className="flex items-center gap-1">
                  <User className="size-3" />{job.employeeName}
                </span>
              )}
              {job.scheduledDate && (
                <span className="flex items-center gap-1">
                  <Calendar className="size-3" />
                  {formatDateShort(job.scheduledDate)}
                  {job.scheduledTime ? ` · ${job.scheduledTime}` : ""}
                </span>
              )}
            </div>
            {job.notes && (
              <p className="text-xs text-amber-700 dark:text-amber-400 mt-2 bg-amber-50 dark:bg-amber-950/20 rounded px-2 py-1 border border-amber-100 dark:border-amber-900">
                {job.notes}
              </p>
            )}
          </div>
          <div className="shrink-0 text-right">
            {isManager && job.revenue != null && (
              <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                ${Number(job.revenue).toLocaleString()}
              </p>
            )}
            <button
              onClick={e => { e.stopPropagation(); setExpanded(x => !x); }}
              className="mt-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
            >
              {expanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
            </button>
          </div>
        </div>
      </div>

      {expanded && (
        <div
          className="border-t dark:border-gray-700 px-4 py-3 bg-gray-50 dark:bg-gray-800/50 rounded-b-xl text-xs space-y-2"
          onClick={e => e.stopPropagation()}
        >
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[
              ["Job ID",     job._id?.slice(-8)],
              ["Quantity",   job.quantity],
              ["Cert",       job.certificationRequired],
              ["Recurring",  job.recurringFrequency ?? "One-time"],
              ["Status",     job.status],
            ].filter(([, v]) => v).map(([label, value]) => (
              <div key={String(label)}>
                <p className="text-gray-400 dark:text-gray-500 mb-0.5">{label}</p>
                <p className="font-medium text-gray-700 dark:text-gray-300">{String(value)}</p>
              </div>
            ))}
          </div>
          <button
            onClick={() => navigate(`/jobs/${job._id}`)}
            className="text-xs text-red-600 dark:text-red-400 hover:underline flex items-center gap-1"
          >
            <LinkIcon className="size-3" /> Open full job detail
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function CustomerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const isManager = ["manager", "admin"].includes(user?.role ?? "");

  const customer  = useQuery(api.customers.get, id ? { id: id as Id<"customers"> } : "skip");
  const locations = (useQuery(api.customers.listLocations, id ? { customerId: id as Id<"customers"> } : "skip") ?? []) as any[];
  const jobs      = (useQuery(api.jobs.search, id ? { customerId: id as Id<"customers"> } : "skip") ?? []) as any[];

  const [selectedLocation, setSelectedLocation] = useState<string>("all");
  const [groupBy, setGroupBy] = useState<"date" | "serviceType">("date");
  const [addJobOpen, setAddJobOpen] = useState(false);

  const filteredJobs = useMemo(() => {
    if (selectedLocation === "all") return jobs;
    return jobs.filter((j: any) => j.locationId === selectedLocation);
  }, [jobs, selectedLocation]);

  const groupedJobs = useMemo(() => {
    if (groupBy === "date") {
      const groups = new Map<string, any[]>();
      filteredJobs.forEach((j: any) => {
        const key = j.scheduledDate ?? "Unscheduled";
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key)!.push(j);
      });
      return Array.from(groups.entries())
        .sort(([a], [b]) => {
          if (a === "Unscheduled") return 1;
          if (b === "Unscheduled") return -1;
          return b.localeCompare(a);
        })
        .map(([date, jobList]) => ({
          key: date,
          ...formatDateGroup(date),
          jobs: jobList,
        }));
    } else {
      const groups = new Map<string, any[]>();
      filteredJobs.forEach((j: any) => {
        const key = j.serviceType ?? "Other";
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key)!.push(j);
      });
      return Array.from(groups.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([type, jobList]) => ({
          key: type,
          label: type.replace(/_/g, " "),
          past: false,
          isToday: false,
          jobs: jobList,
        }));
    }
  }, [filteredJobs, groupBy]);

  // KPI totals
  const totalRevenue   = jobs.reduce((s: number, j: any) => s + (Number(j.revenue) || 0), 0);
  const completedCount = jobs.filter((j: any) => j.status === "completed").length;
  const pendingCount   = jobs.filter((j: any) => ["pending", "scheduled"].includes(j.status)).length;

  if (customer === undefined) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-400 dark:text-gray-600 text-sm gap-2">
        <div className="animate-spin size-4 border-2 border-gray-300 border-t-red-600 rounded-full" />
        Loading customer…
      </div>
    );
  }
  if (customer === null) {
    return (
      <div className="text-center py-12">
        <Building2 className="size-10 text-gray-300 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-gray-900 dark:text-white">Customer not found</h2>
        <Link to="/customers" className="text-red-600 underline text-sm mt-2 inline-block">
          ← Back to Customers
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link
          to="/customers"
          className="text-xs text-gray-500 dark:text-gray-400 hover:text-red-600 flex items-center gap-1 mb-3"
        >
          <ArrowLeft className="size-3" /> Back to Customers
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold flex items-center gap-2 text-gray-900 dark:text-white">
              <Building2 className="size-6 text-red-600 shrink-0" />
              {customer.name}
            </h1>
            <div className="flex items-center gap-2 mt-1 flex-wrap text-xs text-gray-500 dark:text-gray-400">
              {customer.facilityType && (
                <span className="px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 font-medium">
                  {customer.facilityType}
                </span>
              )}
              <span className={`px-2 py-0.5 rounded-full font-medium ${
                customer.isActive !== false
                  ? "bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400"
                  : "bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400"
              }`}>
                {customer.isActive !== false ? "Active" : "Inactive"}
              </span>
            </div>
            <div className="flex items-center gap-4 mt-2 text-xs text-gray-500 dark:text-gray-400 flex-wrap">
              {customer.contactName && (
                <span className="flex items-center gap-1"><User className="size-3" />{customer.contactName}</span>
              )}
              {customer.contactPhone && (
                <span className="flex items-center gap-1"><Phone className="size-3" />{customer.contactPhone}</span>
              )}
              {customer.address && (
                <span className="flex items-center gap-1"><MapPin className="size-3" />{customer.address}</span>
              )}
            </div>
          </div>
          {isManager && (
            <button
              onClick={() => setAddJobOpen(true)}
              className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors self-start"
            >
              <Plus className="size-4" /> New Job
            </button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className={`grid gap-3 ${isManager ? "grid-cols-2 lg:grid-cols-4" : "grid-cols-2 lg:grid-cols-3"}`}>
        {isManager && (
          <div className="bg-white dark:bg-gray-900 rounded-xl border dark:border-gray-700 p-4 text-center">
            <DollarSign className="size-4 text-emerald-600 mx-auto mb-1" />
            <div className="text-xl font-extrabold text-emerald-600">${totalRevenue.toLocaleString()}</div>
            <div className="text-xs text-gray-500 dark:text-gray-400">Total Revenue</div>
          </div>
        )}
        <div className="bg-white dark:bg-gray-900 rounded-xl border dark:border-gray-700 p-4 text-center">
          <Wrench className="size-4 text-red-600 mx-auto mb-1" />
          <div className="text-xl font-extrabold text-gray-900 dark:text-white">{jobs.length}</div>
          <div className="text-xs text-gray-500 dark:text-gray-400">Total Jobs</div>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border dark:border-gray-700 p-4 text-center">
          <CheckCircle2 className="size-4 text-blue-600 mx-auto mb-1" />
          <div className="text-xl font-extrabold text-gray-900 dark:text-white">
            {completedCount}
            <span className="text-gray-400 dark:text-gray-500 font-normal text-sm"> / {pendingCount} pending</span>
          </div>
          <div className="text-xs text-gray-500 dark:text-gray-400">Completed</div>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border dark:border-gray-700 p-4 text-center">
          <MapPin className="size-4 text-amber-600 mx-auto mb-1" />
          <div className="text-xl font-extrabold text-gray-900 dark:text-white">{locations.length}</div>
          <div className="text-xs text-gray-500 dark:text-gray-400">Locations</div>
        </div>
      </div>

      {/* Service Locations — customer's registered locations (separate from job addresses) */}
      {locations.length > 0 && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border dark:border-gray-700 p-4">
          <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-1.5 mb-3">
            <MapPin className="size-4 text-red-500" /> Service Locations
            <span className="text-xs text-gray-400 dark:text-gray-500 font-normal ml-1">— filter jobs by location</span>
          </h2>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setSelectedLocation("all")}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                selectedLocation === "all"
                  ? "bg-red-600 text-white border-red-600"
                  : "border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800"
              }`}
            >
              All ({jobs.length})
            </button>
            {locations.map((loc: any) => {
              const count = jobs.filter((j: any) => j.locationId === loc._id).length;
              return (
                <button
                  key={loc._id}
                  onClick={() => setSelectedLocation(loc._id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                    selectedLocation === loc._id
                      ? "bg-red-600 text-white border-red-600"
                      : "border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800"
                  }`}
                >
                  <span className="flex items-center gap-1">
                    {loc.isPrimary && <Star className="size-2.5 fill-current" />}
                    {loc.name} ({count})
                  </span>
                </button>
              );
            })}
          </div>
          {selectedLocation !== "all" && (() => {
            const loc = locations.find((l: any) => l._id === selectedLocation);
            return loc ? (
              <div className="mt-3 text-xs text-gray-500 dark:text-gray-400 flex items-center gap-3 flex-wrap">
                {loc.address && <span className="flex items-center gap-1"><MapPin className="size-3 text-gray-400" />{loc.address}</span>}
                {loc.contactName && <span className="flex items-center gap-1"><User className="size-3" />{loc.contactName}</span>}
                {loc.contactPhone && <span className="flex items-center gap-1"><Phone className="size-3" />{loc.contactPhone}</span>}
              </div>
            ) : null;
          })()}
        </div>
      )}

      {/* Jobs */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-gray-900 dark:text-white">
            Jobs ({filteredJobs.length}{selectedLocation !== "all" ? " at this location" : ""})
          </h2>
          <div className="flex gap-1 bg-gray-100 dark:bg-gray-800 rounded-lg p-0.5">
            {(["date", "serviceType"] as const).map(g => (
              <button
                key={g}
                onClick={() => setGroupBy(g)}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-all ${
                  groupBy === g
                    ? "bg-white dark:bg-gray-900 shadow-sm text-gray-900 dark:text-white"
                    : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                }`}
              >
                {g === "date" ? "By Date" : "By Service"}
              </button>
            ))}
          </div>
        </div>

        {filteredJobs.length === 0 ? (
          <div className="bg-white dark:bg-gray-900 border dark:border-gray-700 rounded-xl p-10 text-center text-gray-400 dark:text-gray-600">
            <Wrench className="size-10 mx-auto mb-2 opacity-30" />
            <p className="font-medium text-sm text-gray-500 dark:text-gray-400">No jobs found</p>
            {selectedLocation !== "all" && (
              <button
                onClick={() => setSelectedLocation("all")}
                className="text-xs text-red-600 dark:text-red-400 hover:underline mt-1"
              >
                Show all locations
              </button>
            )}
            {isManager && (
              <button
                onClick={() => setAddJobOpen(true)}
                className="mt-3 text-xs text-red-600 dark:text-red-400 hover:underline flex items-center gap-1 mx-auto"
              >
                <Plus className="size-3" /> Schedule first job
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {groupedJobs.map(group => (
              <div key={group.key}>
                <div className="flex items-center gap-2 mb-3">
                  <div className={`h-5 w-1 rounded-full ${group.past ? "bg-gray-300 dark:bg-gray-600" : group.isToday ? "bg-emerald-500" : "bg-red-500"}`} />
                  <h3 className={`text-sm font-bold ${group.past ? "text-gray-400 dark:text-gray-600" : "text-gray-900 dark:text-white"}`}>
                    {group.label}
                  </h3>
                  <span className="text-xs text-gray-400 dark:text-gray-600 bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded-full">
                    {group.jobs.length}
                  </span>
                  {isManager && (
                    <span className="ml-auto text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      ${group.jobs.reduce((s: number, j: any) => s + (Number(j.revenue) || 0), 0).toLocaleString()}
                    </span>
                  )}
                </div>
                <div className="space-y-3 ml-3">
                  {group.jobs.map((job: any) => (
                    <JobCard key={job._id} job={job} isManager={isManager} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Customer Notes */}
      {(customer as any).notes && (
        <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900 rounded-xl p-4">
          <h2 className="text-xs font-semibold text-amber-800 dark:text-amber-300 mb-1 flex items-center gap-1">
            <FileText className="size-3.5" /> Notes
          </h2>
          <p className="text-sm text-amber-700 dark:text-amber-400">{(customer as any).notes}</p>
        </div>
      )}

      {/* Add Job Dialog — pre-filled with this customer; address is blank so user picks from saved locations */}
      <AddJobDialog
        open={addJobOpen}
        onClose={() => setAddJobOpen(false)}
        initialCustomerId={id}
        onSaved={() => {}}
      />
    </div>
  );
}
