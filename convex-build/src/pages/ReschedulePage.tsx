import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  CalendarClock, CheckCircle2, MapPin, Calendar, User,
  AlertTriangle, ChevronRight, Lock, Unlock, MessageSquare,
} from "lucide-react";

export function ReschedulePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isManager = user?.role === "manager";
  const canEdit   = user?.role === "manager" || user?.role === "supervisor";

  const orgId       = user?.organizationId as Id<"organizations"> | undefined;
  const reschedules = (useQuery(api.jobs.listReschedules, { organizationId: orgId }) ?? []) as any[];
  const employees   = (useQuery(api.employees.list, { organizationId: orgId }) ?? []) as any[];
  const updateJob   = useMutation(api.jobs.update);
  const confirmFollowup = useMutation(api.jobs.confirmFollowup);

  const myEmployee = employees.find((e: any) =>
    e.name?.toLowerCase() === user?.name?.toLowerCase()
  );
  const visible = (isManager || user?.role === "supervisor")
    ? reschedules
    : reschedules.filter((j: any) => j.employeeId === myEmployee?._id);

  const [saving, setSaving] = useState<string | null>(null);
  const [editingNote, setEditingNote] = useState<string | null>(null);
  const [noteText, setNoteText] = useState("");

  const blocked  = visible.filter((j: any) => j.requiresFollowUp && !j.followUpConfirmed);
  const free     = visible.filter((j: any) => !j.requiresFollowUp || j.followUpConfirmed);

  async function handleConfirmFollowup(jobId: string) {
    setSaving(jobId);
    try {
      await confirmFollowup({ id: jobId as Id<"jobs"> });
      toast.success("Follow-up confirmed — job can now be rescheduled");
    } catch (e) { toast.error(String(e)); } finally { setSaving(null); }
  }

  async function handleSaveNote(jobId: string) {
    setSaving(jobId);
    try {
      await updateJob({ id: jobId as Id<"jobs">, notes: noteText });
      toast.success("Follow-up note saved");
      setEditingNote(null);
    } catch (e) { toast.error(String(e)); } finally { setSaving(null); }
  }

  async function changeStatus(jobId: string, status: string) {
    const job = visible.find((j: any) => j._id === jobId);
    if (job?.requiresFollowUp && !job?.followUpConfirmed && status === "pending") {
      toast.error("Manager must confirm follow-up before rescheduling this job");
      return;
    }
    setSaving(jobId);
    try {
      await updateJob({ id: jobId as Id<"jobs">, status });
      toast.success(`Moved to ${status.replace(/_/g, " ")}`);
    } catch (e) { toast.error(String(e)); } finally { setSaving(null); }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <CalendarClock className="size-6 text-purple-600" /> Reschedule Queue
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Jobs awaiting rescheduling — follow-up flagged jobs require manager sign-off first
          </p>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-white dark:bg-gray-900 border dark:border-gray-700 rounded-xl p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">Total</p>
          <p className="text-2xl font-bold text-purple-600">{visible.length}</p>
        </div>
        <div className="bg-white dark:bg-gray-900 border dark:border-gray-700 rounded-xl p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">Blocked (follow-up)</p>
          <p className="text-2xl font-bold text-red-600">{blocked.length}</p>
        </div>
        <div className="bg-white dark:bg-gray-900 border dark:border-gray-700 rounded-xl p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">Ready to Schedule</p>
          <p className="text-2xl font-bold text-green-600">{free.length}</p>
        </div>
      </div>

      {/* Blocked section */}
      {blocked.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-3">
            <Lock className="size-4 text-red-600" />
            <h2 className="font-semibold text-red-700 dark:text-red-400">Blocked — Requires Follow-up Confirmation</h2>
          </div>
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-3 mb-3 text-sm text-red-800 dark:text-red-300 flex items-center gap-2">
            <AlertTriangle className="size-4 shrink-0" />
            These jobs have required follow-up notes. A <strong className="mx-1">manager</strong> must review and confirm before the job can be scheduled again.
          </div>
          <div className="space-y-3">
            {blocked.map((job: any) => (
              <RescheduleCard
                key={job._id}
                job={job}
                canEdit={canEdit}
                isManager={isManager}
                saving={saving === job._id}
                editingNote={editingNote === job._id}
                noteText={noteText}
                onConfirmFollowup={() => handleConfirmFollowup(job._id)}
                onEditNote={() => { setEditingNote(job._id); setNoteText(job.notes ?? ""); }}
                onSaveNote={() => handleSaveNote(job._id)}
                onCancelNote={() => setEditingNote(null)}
                onNoteChange={setNoteText}
                onChangeStatus={(s) => changeStatus(job._id, s)}
                onClick={() => navigate(`/jobs/${job._id}`, { state: { from: "/reschedules" } })}
                blocked
              />
            ))}
          </div>
        </div>
      )}

      {/* Free section */}
      {free.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-3">
            <Unlock className="size-4 text-green-600" />
            <h2 className="font-semibold text-green-700 dark:text-green-400">Ready to Reschedule</h2>
          </div>
          <div className="space-y-3">
            {free.map((job: any) => (
              <RescheduleCard
                key={job._id}
                job={job}
                canEdit={canEdit}
                isManager={isManager}
                saving={saving === job._id}
                editingNote={editingNote === job._id}
                noteText={noteText}
                onConfirmFollowup={() => handleConfirmFollowup(job._id)}
                onEditNote={() => { setEditingNote(job._id); setNoteText(job.notes ?? ""); }}
                onSaveNote={() => handleSaveNote(job._id)}
                onCancelNote={() => setEditingNote(null)}
                onNoteChange={setNoteText}
                onChangeStatus={(s) => changeStatus(job._id, s)}
                onClick={() => navigate(`/jobs/${job._id}`, { state: { from: "/reschedules" } })}
                blocked={false}
              />
            ))}
          </div>
        </div>
      )}

      {visible.length === 0 && (
        <div className="bg-white dark:bg-gray-900 border dark:border-gray-700 rounded-xl py-20 flex flex-col items-center gap-3 text-gray-400 dark:text-gray-500">
          <CheckCircle2 className="size-12 text-gray-200 dark:text-gray-700" />
          <p className="font-medium">Reschedule queue is empty!</p>
        </div>
      )}
    </div>
  );
}

function RescheduleCard({
  job, canEdit, isManager, saving, blocked,
  editingNote, noteText, onConfirmFollowup,
  onEditNote, onSaveNote, onCancelNote, onNoteChange,
  onChangeStatus, onClick,
}: {
  job: any; canEdit: boolean; isManager: boolean; saving: boolean; blocked: boolean;
  editingNote: boolean; noteText: string;
  onConfirmFollowup: () => void; onEditNote: () => void;
  onSaveNote: () => void; onCancelNote: () => void;
  onNoteChange: (v: string) => void;
  onChangeStatus: (s: string) => void; onClick: () => void;
}) {
  return (
    <div className={`bg-white dark:bg-gray-900 border dark:border-gray-700 rounded-xl overflow-hidden ${blocked ? "border-red-200 dark:border-red-800" : "border-purple-100 dark:border-purple-900"}`}>
      <div className="flex flex-col sm:flex-row">
        {/* Main */}
        <div className="flex-1 p-4 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors" onClick={onClick}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs px-2 py-0.5 rounded-full font-semibold bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-400">Reschedule</span>
                {job.requiresFollowUp && (
                  <span className={`text-xs px-2 py-0.5 rounded-full font-semibold flex items-center gap-1
                    ${job.followUpConfirmed
                      ? "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400"
                      : "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400"}`}>
                    <AlertTriangle className="size-3" />
                    {job.followUpConfirmed ? "Follow-up confirmed" : "Follow-up required"}
                  </span>
                )}
              </div>
              <h3 className="font-semibold text-base mt-1.5">{job.customerName}</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 capitalize">{job.serviceType?.replace(/_/g, " ")}</p>
              <div className="flex flex-wrap gap-3 mt-2 text-xs text-gray-400 dark:text-gray-500">
                {job.customerAddress && <span className="flex items-center gap-1"><MapPin className="size-3" />{job.customerAddress}</span>}
                {job.scheduledDate   && <span className="flex items-center gap-1"><Calendar className="size-3" />{job.scheduledDate}</span>}
                {job.employeeName    && <span className="flex items-center gap-1"><User className="size-3" />{job.employeeName}</span>}
              </div>
              {job.notes && !editingNote && (
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-2 bg-gray-50 dark:bg-gray-800 rounded-lg px-2 py-1.5 italic">"{job.notes}"</p>
              )}
            </div>
            <ChevronRight className="size-4 text-gray-300 dark:text-gray-600 shrink-0 mt-1" />
          </div>
        </div>

        {/* Actions */}
        {canEdit && (
          <div className="border-t dark:border-gray-700 sm:border-t-0 sm:border-l dark:sm:border-gray-700 p-3 flex sm:flex-col gap-2 bg-gray-50 dark:bg-gray-800 sm:min-w-40">
            {blocked && isManager && (
              <button
                onClick={onConfirmFollowup}
                disabled={saving}
                className="flex items-center gap-1.5 text-xs font-semibold bg-red-600 text-white px-3 py-2 rounded-lg hover:bg-red-700 disabled:opacity-50 w-full justify-center">
                <CheckCircle2 className="size-3.5" />
                {saving ? "Saving…" : "Confirm Follow-up"}
              </button>
            )}
            {!blocked && (
              <button
                onClick={() => onChangeStatus("pending")}
                disabled={saving}
                className="flex items-center gap-1.5 text-xs font-semibold bg-purple-600 text-white px-3 py-2 rounded-lg hover:bg-purple-700 disabled:opacity-50 w-full justify-center">
                <CalendarClock className="size-3.5" />
                {saving ? "Saving…" : "Move to Schedule"}
              </button>
            )}
            <button
              onClick={e => { e.stopPropagation(); onEditNote(); }}
              className="flex items-center gap-1.5 text-xs border dark:border-gray-600 px-3 py-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 w-full justify-center text-gray-600 dark:text-gray-300">
              <MessageSquare className="size-3.5" /> Add Note
            </button>
            <select
              onChange={e => { if (e.target.value) onChangeStatus(e.target.value); e.target.value = ""; }}
              defaultValue=""
              className="text-xs border dark:border-gray-600 rounded-lg px-2 py-1.5 w-full focus:outline-none focus:ring-1 focus:ring-purple-400 bg-white dark:bg-gray-700 dark:text-gray-200">
              <option value="">Move to…</option>
              <option value="pending">Pending</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
            </select>
          </div>
        )}
      </div>

      {/* Note editor */}
      {editingNote && (
        <div className="border-t dark:border-gray-700 p-3 bg-amber-50 dark:bg-amber-900/20 space-y-2">
          <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 flex items-center gap-1">
            <MessageSquare className="size-3" /> Follow-up note (required before manager can confirm)
          </p>
          <textarea
            value={noteText}
            onChange={e => onNoteChange(e.target.value)}
            rows={3}
            placeholder="Describe what happened and what follow-up is needed…"
            className="w-full border dark:border-gray-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 resize-none bg-white dark:bg-gray-800"
          />
          <div className="flex gap-2">
            <button onClick={onSaveNote} disabled={saving}
              className="bg-amber-600 text-white px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-amber-700 disabled:opacity-50">
              {saving ? "Saving…" : "Save Note"}
            </button>
            <button onClick={onCancelNote} className="border dark:border-gray-600 px-3 py-1.5 rounded-lg text-xs hover:bg-gray-100 dark:hover:bg-gray-700">Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}
