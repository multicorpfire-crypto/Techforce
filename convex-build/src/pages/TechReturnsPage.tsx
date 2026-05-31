import { useState, useMemo } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  AlertTriangle, CalendarDays, CheckCircle2, ChevronRight,
  ClipboardList, MapPin, Receipt, RotateCcw, UserRound,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { serviceTypeLabel } from "@/lib/utils";

export function TechReturnsPage() {
  const navigate   = useNavigate();
  const { user }   = useAuth();
  const isManager  = user?.role === "manager";
  const isSup      = user?.role === "supervisor";
  const isManagerOrSup = isManager || isSup;

  const orgId      = user?.organizationId as Id<"organizations"> | undefined;
  const allReturns = (useQuery(api.jobs.listReturns, { organizationId: orgId }) ?? []) as any[];
  const employees  = (useQuery(api.employees.list, { organizationId: orgId }) ?? []) as any[];

  const updateJob      = useMutation(api.jobs.update);
  const createInvoice  = useMutation(api.invoices.create);

  const myEmployee = useMemo(
    () => employees.find((e: any) => e.name?.toLowerCase() === user?.name?.toLowerCase()),
    [employees, user?.name],
  );

  const visibleReturns = useMemo(
    () => isManagerOrSup
      ? allReturns
      : allReturns.filter((j: any) => String(j.employeeId) === String(myEmployee?._id)),
    [allReturns, myEmployee, isManagerOrSup],
  );

  const returnCount     = visibleReturns.filter((j: any) => j.status === "return").length;
  const willReturnCount = visibleReturns.filter((j: any) => j.status === "will_return").length;

  const [completingJob, setCompletingJob] = useState<any | null>(null);
  const [compNotes, setCompNotes]         = useState("");
  const [completing, setCompleting]       = useState(false);

  const [invoicingJob, setInvoicingJob]   = useState<any | null>(null);
  const [invoiceRate, setInvoiceRate]     = useState("");
  const [invoiceNotes, setInvoiceNotes]   = useState("");
  const [creatingInvoice, setCreatingInvoice] = useState(false);

  async function handleComplete() {
    if (!completingJob) return;
    setCompleting(true);
    try {
      await updateJob({
        id: completingJob._id as Id<"jobs">,
        status: "completed",
        notes: compNotes.trim() || undefined,
      });
      toast.success("Return visit confirmed completed — job removed from queue");
      setCompletingJob(null);
      setCompNotes("");
    } catch (e) { toast.error(String(e)); }
    finally { setCompleting(false); }
  }

  async function handleCreateInvoice() {
    if (!invoicingJob) return;
    const rate = parseFloat(invoiceRate);
    if (!rate || isNaN(rate) || rate <= 0) {
      toast.error("Enter a valid invoice amount");
      return;
    }
    setCreatingInvoice(true);
    try {
      await createInvoice({
        customerId: invoicingJob.customerId as Id<"customers">,
        jobId:      invoicingJob._id as Id<"jobs">,
        techId:     invoicingJob.employeeId as Id<"employees"> | undefined,
        lineItems: [{
          service:  serviceTypeLabel(invoicingJob.serviceType),
          quantity: 1,
          rate,
          total:    rate,
        }],
        totalAmount:   rate,
        status:        "draft",
        notes:         invoiceNotes.trim() || undefined,
        scheduledDate: invoicingJob.scheduledDate ?? undefined,
        customerAddress: invoicingJob.customerAddress ?? undefined,
      });
      toast.success("Draft invoice created — view in Invoices");
      setInvoicingJob(null);
      setInvoiceRate("");
      setInvoiceNotes("");
    } catch (e) { toast.error(String(e)); }
    finally { setCreatingInvoice(false); }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <RotateCcw className="size-6 text-red-600" />
            {isManagerOrSup ? "All Returns" : "My Returns"}
          </h1>
          <p className="text-sm text-gray-500">
            Jobs requiring a return visit — stays here until you confirm completion
          </p>
        </div>
        {isManager && (
          <button
            onClick={() => navigate("/invoices")}
            className="flex items-center gap-1.5 text-sm text-red-600 border border-red-200 rounded-lg px-3 py-1.5 hover:bg-red-50 transition-colors font-medium"
          >
            <Receipt className="size-4" /> All Invoices
          </button>
        )}
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-3 gap-3">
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

      {/* Info banner */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-center gap-2 text-sm text-amber-800">
        <AlertTriangle className="size-4 shrink-0 text-amber-600" />
        Jobs stay in this list until you tap <strong className="mx-1">Confirm Completed</strong> after finishing the return visit.
        {isManager && <> Managers can also invoice any return job directly from here.</>}
      </div>

      {/* Empty state */}
      {visibleReturns.length === 0 && (
        <div className="bg-white dark:bg-gray-900 border dark:border-gray-700 rounded-xl py-20 flex flex-col items-center gap-3 text-gray-400 dark:text-gray-500">
          <CheckCircle2 className="size-12 text-gray-200" />
          <p className="font-medium">No return jobs — queue is clear!</p>
          <button
            className="text-sm text-primary hover:underline"
            onClick={() => navigate("/tech-jobs")}
          >
            Back to My Jobs
          </button>
        </div>
      )}

      {/* Return cards */}
      <div className="space-y-3">
        {visibleReturns.map((job: any) => (
          <ReturnCard
            key={job._id}
            job={job}
            isManager={isManager}
            onComplete={() => { setCompletingJob(job); setCompNotes(""); }}
            onInvoice={() => { setInvoicingJob(job); setInvoiceRate(String(job.revenue ?? "")); setInvoiceNotes(""); }}
            onViewDetail={() => navigate(`/jobs/${job._id}`)}
          />
        ))}
      </div>

      {/* ── Confirm Complete Dialog ── */}
      <Dialog open={!!completingJob} onOpenChange={o => !o && setCompletingJob(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle2 className="size-5 text-emerald-600" />
              Confirm Return Visit Complete
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="bg-gray-50 rounded-lg p-3 text-sm space-y-1">
              <p className="font-semibold">{completingJob?.customerName}</p>
              <p className="text-gray-500 capitalize">{serviceTypeLabel(completingJob?.serviceType ?? "")}</p>
              {completingJob?.returnReason && (
                <p className="text-xs text-red-700 bg-red-50 rounded px-2 py-1 mt-1">
                  <span className="font-semibold">Return reason: </span>{completingJob.returnReason}
                </p>
              )}
            </div>
            <div>
              <Label className="text-xs font-semibold">Completion Notes (optional)</Label>
              <Textarea
                className="mt-1 text-sm resize-none"
                rows={3}
                placeholder="Describe what was completed on the return visit…"
                value={compNotes}
                onChange={e => setCompNotes(e.target.value)}
              />
            </div>
            <p className="text-xs text-gray-500 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
              Confirming completion will permanently remove this job from the Returns queue.
            </p>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setCompletingJob(null)}>
                Cancel
              </Button>
              <Button
                className="flex-1 gap-1.5 bg-emerald-600 hover:bg-emerald-700"
                onClick={handleComplete}
                disabled={completing}
              >
                <CheckCircle2 className="size-4" />
                {completing ? "Saving…" : "Confirm Completed"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Create Invoice Dialog (manager) ── */}
      <Dialog open={!!invoicingJob} onOpenChange={o => !o && setInvoicingJob(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Receipt className="size-5 text-blue-600" />
              Create Invoice — {invoicingJob?.customerName}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="bg-gray-50 rounded-lg p-3 text-sm space-y-1.5">
              <div className="flex justify-between">
                <span className="text-gray-500">Customer</span>
                <span className="font-medium">{invoicingJob?.customerName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Service</span>
                <span className="font-medium capitalize">{serviceTypeLabel(invoicingJob?.serviceType ?? "")}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Status</span>
                <span className="font-medium capitalize text-amber-700">{invoicingJob?.status?.replace(/_/g, " ")}</span>
              </div>
            </div>
            <div>
              <Label className="text-xs font-semibold">Invoice Amount ($) *</Label>
              <input
                type="number"
                min="0"
                step="0.01"
                className="mt-1 w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="0.00"
                value={invoiceRate}
                onChange={e => setInvoiceRate(e.target.value)}
              />
              <p className="text-xs text-gray-400 mt-1">Pre-filled from job revenue. Adjust if needed.</p>
            </div>
            <div>
              <Label className="text-xs font-semibold">Invoice Notes (optional)</Label>
              <Textarea
                className="mt-1 text-sm resize-none"
                rows={2}
                placeholder="PO number, special instructions…"
                value={invoiceNotes}
                onChange={e => setInvoiceNotes(e.target.value)}
              />
            </div>
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-2.5 text-xs text-blue-700">
              Invoice will be created as a <strong>draft</strong> — you can review and send it from the Invoices page.
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setInvoicingJob(null)}>
                Cancel
              </Button>
              <Button
                className="flex-1 gap-1.5 bg-blue-600 hover:bg-blue-700"
                onClick={handleCreateInvoice}
                disabled={!invoiceRate || creatingInvoice}
              >
                <Receipt className="size-4" />
                {creatingInvoice ? "Creating…" : "Create Draft Invoice"}
              </Button>
            </div>
            {isManager && (
              <button
                className="w-full text-xs text-blue-600 hover:underline text-center"
                onClick={() => { setInvoicingJob(null); navigate("/invoices"); }}
              >
                Go to full Invoices page →
              </button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Return Card ──────────────────────────────────────────────────────────────

function ReturnCard({
  job, isManager, onComplete, onInvoice, onViewDetail,
}: {
  job: any;
  isManager: boolean;
  onComplete: () => void;
  onInvoice: () => void;
  onViewDetail: () => void;
}) {
  const isReturn = job.status === "return";

  return (
    <div className={`bg-white dark:bg-gray-900 border-l-4 rounded-xl border dark:border-gray-700 overflow-hidden
      ${isReturn ? "border-l-red-500" : "border-l-orange-400"}`}>
      <div className="flex flex-col sm:flex-row">
        {/* Info panel */}
        <div
          className="flex-1 p-4 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
          onClick={onViewDetail}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap mb-1.5">
                <span className={`text-xs px-2 py-0.5 rounded-full font-semibold
                  ${isReturn ? "bg-red-100 text-red-700" : "bg-orange-100 text-orange-700"}`}>
                  {isReturn ? "Return Visit" : "Will Return"}
                </span>
                {job.requiresFollowUp && (
                  <span className="text-xs px-2 py-0.5 rounded-full font-semibold bg-amber-100 text-amber-700 flex items-center gap-1">
                    <AlertTriangle className="size-3" /> Follow-up required
                  </span>
                )}
              </div>

              <h3 className="font-semibold text-base">{job.customerName}</h3>
              <p className="text-sm text-gray-500 capitalize mt-0.5">
                {serviceTypeLabel(job.serviceType)}
              </p>

              <div className="flex flex-wrap gap-3 mt-2 text-xs text-gray-400">
                {job.customerAddress && (
                  <span className="flex items-center gap-1">
                    <MapPin className="size-3" /> {job.customerAddress}
                  </span>
                )}
                {job.scheduledDate && (
                  <span className="flex items-center gap-1">
                    <CalendarDays className="size-3" /> {job.scheduledDate}
                  </span>
                )}
                {job.employeeName && (
                  <span className="flex items-center gap-1">
                    <UserRound className="size-3" /> {job.employeeName}
                  </span>
                )}
              </div>

              {job.returnReason && (
                <div className="mt-2.5 text-xs bg-red-50 border border-red-100 rounded-lg px-2.5 py-1.5 text-gray-700">
                  <span className="font-semibold text-red-700">Reason: </span>{job.returnReason}
                </div>
              )}

              {job.notes && !job.returnReason && (
                <p className="text-xs text-gray-500 mt-2 bg-gray-50 rounded-lg px-2 py-1.5 italic">
                  "{job.notes}"
                </p>
              )}
            </div>
            <ChevronRight className="size-4 text-gray-300 shrink-0 mt-1" />
          </div>
        </div>

        {/* Action panel */}
        <div className="border-t sm:border-t-0 sm:border-l p-3 flex sm:flex-col gap-2 items-center justify-center bg-gray-50 sm:min-w-40">
          <button
            onClick={onComplete}
            className="flex items-center gap-1.5 text-xs font-semibold bg-emerald-600 text-white px-3 py-2 rounded-lg hover:bg-emerald-700 w-full justify-center transition-colors"
          >
            <CheckCircle2 className="size-3.5" /> Confirm Completed
          </button>
          {isManager && (
            <button
              onClick={onInvoice}
              className="flex items-center gap-1.5 text-xs font-semibold bg-blue-600 text-white px-3 py-2 rounded-lg hover:bg-blue-700 w-full justify-center transition-colors"
            >
              <Receipt className="size-3.5" /> Invoice Job
            </button>
          )}
          <button
            onClick={onViewDetail}
            className="flex items-center gap-1.5 text-xs border px-3 py-1.5 rounded-lg hover:bg-gray-100 w-full justify-center text-gray-600 transition-colors"
          >
            <ClipboardList className="size-3.5" /> View Detail
          </button>
        </div>
      </div>
    </div>
  );
}
