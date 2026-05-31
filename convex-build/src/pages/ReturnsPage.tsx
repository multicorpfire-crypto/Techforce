import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  RotateCcw, CheckCircle2, MapPin, Calendar, User,
  AlertTriangle, ChevronRight, RefreshCw, Clock,
} from "lucide-react";

const STATUS_LABELS: Record<string, string> = {
  return: "Return Visit",
  will_return: "Will Return",
};

export function ReturnsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isManager = user?.role === "manager";
  const canEdit   = user?.role === "manager" || user?.role === "supervisor";

  const orgId     = user?.organizationId as Id<"organizations"> | undefined;
  const returns   = (useQuery(api.jobs.listReturns, { organizationId: orgId }) ?? []) as any[];
  const employees = (useQuery(api.employees.list, { organizationId: orgId }) ?? []) as any[];
  const updateJob = useMutation(api.jobs.update);

  const myEmployee = employees.find((e: any) =>
    e.name?.toLowerCase() === user?.name?.toLowerCase()
  );
  const visibleReturns = (isManager || user?.role === "supervisor")
    ? returns
    : returns.filter((j: any) => j.employeeId === myEmployee?._id);

  const [completing, setCompleting] = useState<string | null>(null);

  async function markCompleted(jobId: string) {
    setCompleting(jobId);
    try {
      await updateJob({ id: jobId as Id<"jobs">, status: "completed" });
      toast.success("Job marked completed — removed from returns queue");
    } catch (e) { toast.error(String(e)); } finally { setCompleting(null); }
  }

  async function changeStatus(jobId: string, status: string) {
    try {
      await updateJob({ id: jobId as Id<"jobs">, status });
      toast.success(`Status updated to ${status.replace(/_/g, " ")}`);
    } catch (e) { toast.error(String(e)); }
  }

  const returnCount     = visibleReturns.filter((j: any) => j.status === "return").length;
  const willReturnCount = visibleReturns.filter((j: any) => j.status === "will_return").length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <RotateCcw className="size-6 text-red-600" /> Returns Queue
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Jobs requiring a return visit — stays here until marked completed
          </p>
        </div>
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="bg-white dark:bg-gray-900 border dark:border-gray-700 rounded-xl p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">Total Returns</p>
          <p className="text-2xl font-bold text-red-600">{visibleReturns.length}</p>
        </div>
        <div className="bg-white dark:bg-gray-900 border dark:border-gray-700 rounded-xl p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">Return Visit</p>
          <p className="text-2xl font-bold text-red-700">{returnCount}</p>
        </div>
        <div className="bg-white dark:bg-gray-900 border dark:border-gray-700 rounded-xl p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">Will Return</p>
          <p className="text-2xl font-bold text-orange-600">{willReturnCount}</p>
        </div>
      </div>

      {/* Banner */}
      <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-3 flex items-center gap-2 text-sm text-amber-800 dark:text-amber-300">
        <AlertTriangle className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
        Jobs remain in this queue until a technician or manager marks them <strong className="ml-1">Completed</strong>. Follow-up required flags must be resolved before completing.
      </div>

      {/* Jobs list */}
      {visibleReturns.length === 0 ? (
        <div className="bg-white dark:bg-gray-900 border dark:border-gray-700 rounded-xl py-20 flex flex-col items-center gap-3 text-gray-400 dark:text-gray-500">
          <CheckCircle2 className="size-12 text-gray-200 dark:text-gray-700" />
          <p className="font-medium">No return jobs — queue is clear!</p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleReturns.map((job: any) => (
            <ReturnJobCard
              key={job._id}
              job={job}
              canEdit={canEdit}
              isManager={isManager}
              completing={completing === job._id}
              onComplete={() => markCompleted(job._id)}
              onChangeStatus={(s) => changeStatus(job._id, s)}
              onClick={() => navigate(`/jobs/${job._id}`, { state: { from: "/returns" } })}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ReturnJobCard({
  job, canEdit, isManager, completing, onComplete, onChangeStatus, onClick,
}: {
  job: any; canEdit: boolean; isManager: boolean;
  completing: boolean; onComplete: () => void;
  onChangeStatus: (s: string) => void; onClick: () => void;
}) {
  const isReturn     = job.status === "return";
  const isWillReturn = job.status === "will_return";

  return (
    <div className={`bg-white dark:bg-gray-900 border-l-4 rounded-xl border dark:border-gray-700 overflow-hidden flex flex-col sm:flex-row gap-0
      ${isReturn ? "border-l-red-500" : "border-l-orange-400"}`}>
      {/* Main info — clickable */}
      <div className="flex-1 p-4 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors" onClick={onClick}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`text-xs px-2 py-0.5 rounded-full font-semibold
                ${isReturn ? "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400" : "bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-400"}`}>
                {STATUS_LABELS[job.status] ?? job.status.replace(/_/g, " ")}
              </span>
              {job.requiresFollowUp && (
                <span className="text-xs px-2 py-0.5 rounded-full font-semibold bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400 flex items-center gap-1">
                  <AlertTriangle className="size-3" /> Follow-up required
                </span>
              )}
              <span className={`text-xs capitalize px-2 py-0.5 rounded-full border font-medium
                ${job.priority === "high" ? "bg-red-50 text-red-600 border-red-200 dark:bg-red-900/20 dark:text-red-400 dark:border-red-800"
                  : job.priority === "medium" ? "bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-800"
                  : "bg-gray-50 text-gray-500 border-gray-200 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-700"}`}>
                {job.priority ?? "medium"}
              </span>
            </div>
            <h3 className="font-semibold text-base mt-1.5">{job.customerName}</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 capitalize mt-0.5">{job.serviceType?.replace(/_/g, " ")}</p>
            <div className="flex flex-wrap gap-3 mt-2 text-xs text-gray-400 dark:text-gray-500">
              {job.customerAddress && (
                <span className="flex items-center gap-1"><MapPin className="size-3" />{job.customerAddress}</span>
              )}
              {job.scheduledDate && (
                <span className="flex items-center gap-1"><Calendar className="size-3" />{job.scheduledDate}</span>
              )}
              {job.employeeName && (
                <span className="flex items-center gap-1"><User className="size-3" />{job.employeeName}</span>
              )}
            </div>
            {job.notes && (
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-2 bg-gray-50 dark:bg-gray-800 rounded-lg px-2 py-1.5 italic">"{job.notes}"</p>
            )}
          </div>
          <ChevronRight className="size-4 text-gray-300 dark:text-gray-600 shrink-0 mt-1" />
        </div>
      </div>

      {/* Action panel */}
      {canEdit && (
        <div className="border-t dark:border-gray-700 sm:border-t-0 sm:border-l dark:sm:border-gray-700 p-3 flex sm:flex-col gap-2 items-center justify-center bg-gray-50 dark:bg-gray-800 sm:min-w-36">
          <button
            onClick={onComplete}
            disabled={completing}
            className="flex items-center gap-1.5 text-xs font-semibold bg-green-600 text-white px-3 py-2 rounded-lg hover:bg-green-700 disabled:opacity-50 w-full justify-center">
            <CheckCircle2 className="size-3.5" />
            {completing ? "Saving…" : "Mark Completed"}
          </button>
          <select
            onChange={e => { if (e.target.value) onChangeStatus(e.target.value); e.target.value = ""; }}
            defaultValue=""
            className="text-xs border dark:border-gray-600 rounded-lg px-2 py-1.5 w-full focus:outline-none focus:ring-2 focus:ring-red-500 bg-white dark:bg-gray-700 dark:text-gray-200">
            <option value="">Change status…</option>
            <option value="in_progress">In Progress</option>
            <option value="pending">Pending</option>
            <option value="reschedule">Reschedule</option>
            <option value="completed">Completed</option>
          </select>
        </div>
      )}
    </div>
  );
}
