import { useState, useEffect, useMemo, useRef } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { CustomerCombobox } from "./CustomerCombobox";
import { AddressAutocomplete } from "./AddressAutocomplete";

// Fallback when Convex serviceTypes not yet seeded
const FALLBACK_SERVICE_TYPES = [
  "Hood Suppression Inspection", "Hood Suppression Service", "Extinguisher Annual",
  "Sprinkler Annual Test", "Fire Alarm Inspection", "Exit Light Inspection",
  "Full Fire Safety Inspection", "Standpipe Test", "Kitchen Hood Cleaning",
  "Backflow Testing", "Emergency Service", "Kitchen Suppression", "Alarm Inspection",
];

interface AddJobDialogProps {
  open: boolean;
  onClose: () => void;
  onSaved?: (id: string) => void;
  /** Pre-fill scheduled date (from CalendarPage) */
  date?: string;
  /** Pre-fill customer ID */
  initialCustomerId?: string;
  /** Show open-job fields (no scheduled date required, adds zip + cert) */
  mode?: "job" | "open-job";
  /** Used in dialog title */
  title?: string;
}

export function AddJobDialog({
  open,
  onClose,
  onSaved,
  date,
  initialCustomerId,
  mode = "job",
  title,
}: AddJobDialogProps) {
  const { user } = useAuth();
  const isManager = user?.role === "manager";
  const orgId = user?.organizationId as any;
  const customers       = (useQuery(api.customers.list, { organizationId: orgId })           ?? []) as any[];
  const employees       = (useQuery(api.employees.list, { organizationId: orgId })           ?? []) as any[];
  const rawServiceTypes = (useQuery(api.serviceTypes.listActive)  ?? []) as any[];
  const serviceTypes    = rawServiceTypes.length > 0
    ? rawServiceTypes.map((s: any) => s.label)
    : FALLBACK_SERVICE_TYPES;

  const createJob     = useMutation(api.jobs.create);
  const createOpenJob = useMutation(api.openJobs.create);
  const quickCreate   = useMutation(api.customers.quickCreate);

  // Customer state — declared BEFORE any query that depends on customerId
  const [customerId,    setCustomerId]    = useState("");

  // Existing jobs for this customer → job name autocomplete
  const customerJobs = (useQuery(
    api.jobs.listByCustomer,
    customerId ? { customerId: customerId as Id<"customers"> } : "skip",
  ) ?? []) as any[];
  const jobNameOptions = useMemo(() => {
    const seen = new Set<string>();
    const out: { label: string; address?: string }[] = [];
    for (const j of customerJobs) {
      if (!j.jobName) continue;
      const key = j.jobName.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push({ label: j.jobName, address: j.locationName ?? undefined });
      }
    }
    return out;
  }, [customerJobs]);

  // Nominatim address suggestions for Job Name (Maryland-biased)
  const [jobNameAddressSuggestions, setJobNameAddressSuggestions] = useState<Array<{ place_id: number; display_name: string }>>([]);
  const jobNameNominatimRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const MD_VIEWBOX = "-79.49,39.72,-75.05,37.89";
  function fetchJobNameAddresses(query: string) {
    if (query.length < 3) { setJobNameAddressSuggestions([]); return; }
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=5&countrycodes=us&viewbox=${MD_VIEWBOX}&bounded=0&addressdetails=0`;
    fetch(url, { headers: { "Accept-Language": "en" } })
      .then(r => r.json())
      .then(data => setJobNameAddressSuggestions(data))
      .catch(() => {});
  }

  const [showJobNameSuggestions, setShowJobNameSuggestions] = useState(false);
  const jobNameRef = useRef<HTMLDivElement>(null);
  const [customerName,  setCustomerName]  = useState("");
  const [isNewCustomer, setIsNewCustomer] = useState(false);

  // Location/address state
  const [address,    setAddress]    = useState("");
  const [locationId, setLocationId] = useState<string | undefined>(undefined);
  const locations = (useQuery(
    api.customers.listLocations,
    customerId ? { customerId: customerId as Id<"customers"> } : "skip"
  ) ?? []) as any[];

  // Job fields
  const [serviceType,    setServiceType]    = useState("");
  const [employeeId,     setEmployeeId]     = useState("");
  const [scheduledDate,  setScheduledDate]  = useState(date ?? "");
  const [scheduledTime,  setScheduledTime]  = useState("08:00");
  const [priority,       setPriority]       = useState("medium");
  const [revenue,        setRevenue]        = useState("");
  const [notes,          setNotes]          = useState("");
  const [zipCode,        setZipCode]        = useState("");
  const [certRequired,   setCertRequired]   = useState("any");
  const [jobName,        setJobName]        = useState("");
  const [recurringFreq,  setRecurringFreq]  = useState("one-time");
  const [saving,         setSaving]         = useState(false);

  // Reset on open
  useEffect(() => {
    if (!open) return;
    const prefill = initialCustomerId ? customers.find((c: any) => c._id === initialCustomerId) : null;
    setCustomerId(prefill?._id ?? "");
    setCustomerName(prefill?.name ?? "");
    setIsNewCustomer(false);
    setAddress(""); // Don't auto-fill address; customer locations appear as suggestions
    setLocationId(undefined);
    setServiceType("");
    setEmployeeId("");
    setScheduledDate(date ?? "");
    setScheduledTime("08:00");
    setPriority("medium");
    setRevenue("");
    setNotes("");
    setZipCode("");
    setCertRequired("any");
    setJobName("");
    setRecurringFreq("one-time");
  }, [open]);

  function handleCustomerSelect(customer: any | null, rawName: string) {
    if (customer) {
      setCustomerId(customer._id);
      setCustomerName(customer.name);
      setIsNewCustomer(false);
      setAddress(""); // Clear — saved locations appear as dropdown suggestions when user focuses address field
      setLocationId(undefined);
    } else {
      setCustomerId("");
      setCustomerName(rawName);
      setIsNewCustomer(rawName.trim().length > 0);
      setAddress("");
      setLocationId(undefined);
      setZipCode("");
    }
  }

  // When locations load for selected customer — do NOT auto-fill; show as dropdown suggestions instead
  useEffect(() => {
    if (!customerId) {
      setAddress("");
      setLocationId(undefined);
    }
  }, [customerId]);

  function handleAddressChange(addr: string, locId?: string) {
    setAddress(addr);
    setLocationId(locId);
    const zip = addr.match(/\b\d{5}(?:-\d{4})?\b/)?.[0] ?? "";
    if (zip) setZipCode(zip);
  }

  async function handleSave() {
    if (!customerName.trim()) { toast.error("Customer name is required"); return; }
    if (mode === "job" && !jobName.trim()) { toast.error("Job name is required"); return; }
    if (!serviceType && mode === "job") { toast.error("Service type is required"); return; }
    if (mode === "open-job" && !customerName.trim()) { toast.error("Client name is required"); return; }

    setSaving(true);
    try {
      let resolvedCustomerId: Id<"customers"> | undefined;

      if (customerId) {
        resolvedCustomerId = customerId as Id<"customers">;
      } else if (isNewCustomer) {
        resolvedCustomerId = await quickCreate({ name: customerName.trim(), address: address.trim() || undefined, organizationId: orgId || undefined });
        toast.success(`New customer "${customerName}" created`);
      }

      let savedId: string;
      if (mode === "open-job") {
        savedId = await createOpenJob({
          title: serviceType || customerName,
          clientName: customerName,
          clientAddress: address || undefined,
          zipCode: zipCode || undefined,
          certRequired: certRequired,
          priority,
          customerId: resolvedCustomerId,
          notes: notes || undefined,
          organizationId: orgId || undefined,
        }) as string;
      } else {
        if (!resolvedCustomerId) { toast.error("Customer is required"); return; }
        savedId = await createJob({
          customerId: resolvedCustomerId,
          employeeId: employeeId ? (employeeId as Id<"employees">) : undefined,
          locationId: locationId ? (locationId as Id<"customerLocations">) : undefined,
          locationName: address || undefined,
          serviceType,
          scheduledDate: scheduledDate || undefined,
          scheduledTime: scheduledTime || undefined,
          priority,
          revenue: revenue ? Number(revenue) : undefined,
          notes: notes || undefined,
          certificationRequired: certRequired,
          status: scheduledDate ? "scheduled" : "pending",
          quantity: 1,
          jobName: jobName.trim() || undefined,
          recurringFrequency: recurringFreq !== "one-time" ? recurringFreq : undefined,
          organizationId: orgId || undefined,
        }) as string;
      }

      toast.success(mode === "open-job" ? "Open job created" : "Job scheduled");
      onSaved?.(savedId);
      onClose();
    } catch (e) {
      toast.error(String(e));
    } finally {
      setSaving(false);
    }
  }

  const displayDate = scheduledDate
    ? new Date(scheduledDate + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })
    : "";

  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-md max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plus className="size-5 text-red-600" />
            {title ?? (mode === "open-job" ? "New Open Job" : "Add Job")}
            {displayDate && <span className="text-muted-foreground font-normal text-sm">— {displayDate}</span>}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3 pt-1">
          {/* Customer */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">
              Customer *
              {isNewCustomer && <span className="ml-2 text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full font-medium">New</span>}
            </Label>
            <CustomerCombobox
              customers={customers}
              value={customerId}
              inputValue={customerName}
              onSelect={handleCustomerSelect}
            />
          </div>

          {/* Job Name — the name of the job location; typing suggests addresses */}
          {mode === "job" && (
            <div className="space-y-1.5" ref={jobNameRef}>
              <Label className="text-xs font-semibold">Job Name *</Label>
              <div className="relative">
                <Input
                  value={jobName}
                  onChange={e => {
                    const val = e.target.value;
                    setJobName(val);
                    setShowJobNameSuggestions(true);
                    if (jobNameNominatimRef.current) clearTimeout(jobNameNominatimRef.current);
                    jobNameNominatimRef.current = setTimeout(() => fetchJobNameAddresses(val), 400);
                  }}
                  onFocus={() => setShowJobNameSuggestions(true)}
                  onBlur={() => setTimeout(() => { setShowJobNameSuggestions(false); setJobNameAddressSuggestions([]); }, 180)}
                  placeholder="e.g. Springbrook Elementary School"
                  className="text-sm"
                />
                {showJobNameSuggestions && (() => {
                  const prevJobs = jobNameOptions.filter(s =>
                    !jobName.trim() || s.label.toLowerCase().includes(jobName.toLowerCase())
                  );
                  const hasPrev = prevJobs.length > 0;
                  const hasAddr = jobNameAddressSuggestions.length > 0;
                  if (!hasPrev && !hasAddr) return null;
                  return (
                    <div className="absolute z-50 left-0 right-0 top-full mt-1 bg-white dark:bg-gray-900 border dark:border-gray-700 rounded-lg shadow-lg overflow-hidden max-h-56 overflow-y-auto">
                      {/* Address suggestions from Nominatim */}
                      {hasAddr && (
                        <>
                          <p className="px-3 pt-2 pb-1 text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Address Suggestions</p>
                          {jobNameAddressSuggestions.map(s => {
                            const parts = s.display_name.split(", ");
                            const placeName = parts[0];
                            return (
                              <button
                                key={s.place_id}
                                type="button"
                                className="w-full text-left px-3 py-2 hover:bg-red-50 dark:hover:bg-gray-800 transition-colors"
                                onMouseDown={() => {
                                  setJobName(placeName);
                                  setAddress(s.display_name);
                                  setShowJobNameSuggestions(false);
                                  setJobNameAddressSuggestions([]);
                                }}
                              >
                                <p className="text-sm font-medium text-gray-800 dark:text-gray-200">{placeName}</p>
                                <p className="text-xs text-gray-400 truncate">{parts.slice(1).join(", ")}</p>
                              </button>
                            );
                          })}
                        </>
                      )}
                      {/* Previous job names for this customer */}
                      {hasPrev && (
                        <>
                          {hasAddr && <div className="border-t my-1" />}
                          <p className="px-3 pt-2 pb-1 text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Previous Locations</p>
                          {prevJobs.map((s, i) => (
                            <button
                              key={i}
                              type="button"
                              className="w-full text-left px-3 py-2 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                              onMouseDown={() => {
                                setJobName(s.label);
                                if (s.address) setAddress(s.address);
                                setShowJobNameSuggestions(false);
                                setJobNameAddressSuggestions([]);
                              }}
                            >
                              <p className="text-sm font-medium">{s.label}</p>
                              {s.address && <p className="text-xs text-gray-400 truncate">{s.address}</p>}
                            </button>
                          ))}
                        </>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {/* Address */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Job Address / Location</Label>
            <AddressAutocomplete
              value={address}
              onChange={handleAddressChange}
              placeholder="Type job address…"
            />
          </div>

          {/* Service Type */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Service Type {mode === "job" ? "*" : ""}</Label>
            <select
              value={serviceType}
              onChange={e => setServiceType(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
            >
              <option value="">Select service type…</option>
              {serviceTypes.map((s: string) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          {/* Inspection / Recurring Frequency */}
          {mode === "job" && (
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Inspection Frequency</Label>
              <select
                value={recurringFreq}
                onChange={e => setRecurringFreq(e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
              >
                <option value="one-time">One-time (no recurrence)</option>
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly (every 3 months)</option>
                <option value="semi-annual">Semi-Annual (every 6 months)</option>
                <option value="annual">Annual (yearly)</option>
              </select>
            </div>
          )}

          {/* Scheduled date — for job mode only */}
          {mode === "job" && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Scheduled Date</Label>
                <Input type="date" value={scheduledDate} onChange={e => setScheduledDate(e.target.value)} className="text-sm" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Time</Label>
                <Input type="time" value={scheduledTime} onChange={e => setScheduledTime(e.target.value)} className="text-sm" />
              </div>
            </div>
          )}

          {/* Open job zip + cert */}
          {mode === "open-job" && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">ZIP Code</Label>
                <Input value={zipCode} onChange={e => setZipCode(e.target.value)} placeholder="21046" className="text-sm" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Cert Required</Label>
                <select value={certRequired} onChange={e => setCertRequired(e.target.value)}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500">
                  {["any","suppression","sprinkler","extinguisher","helper","admin"].map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Assigned tech + priority */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Assigned Tech</Label>
              <select value={employeeId} onChange={e => setEmployeeId(e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500">
                <option value="">Unassigned</option>
                {employees.filter((e: any) => e.isActive).map((e: any) => (
                  <option key={e._id} value={e._id}>{e.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Priority</Label>
              <select value={priority} onChange={e => setPriority(e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500">
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>

          {/* Revenue — job mode, managers only */}
          {isManager && mode === "job" && (
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Revenue ($)</Label>
              <Input type="number" min="0" value={revenue} onChange={e => setRevenue(e.target.value)}
                placeholder="Auto from pricing table…" className="text-sm" />
            </div>
          )}

          {/* Notes */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Notes</Label>
            <Input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Optional notes…" className="text-sm" />
          </div>

          <div className="flex gap-2 pt-1">
            <Button variant="outline" className="flex-1" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button
              className="flex-1 bg-red-600 hover:bg-red-700"
              disabled={saving || (!customerName.trim()) || (mode === "job" && !serviceType) || (mode === "job" && !jobName.trim())}
              onClick={handleSave}
            >
              {saving ? "Saving…" : mode === "open-job" ? "Create Open Job" : "Add Job"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
