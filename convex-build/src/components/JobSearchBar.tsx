import { useState } from "react";
import { Search, X, Filter } from "lucide-react";

export type CriterionType = "customer" | "service_type" | "zip_code" | "due_month" | "location" | "";

export interface SearchCriterion {
  type: CriterionType;
  value: string;
}

export interface JobSearchCriteria {
  c1: SearchCriterion;
  c2: SearchCriterion;
  freeText: string;
}

interface JobSearchBarProps {
  customers: any[];
  serviceTypes: string[];
  value: JobSearchCriteria;
  onChange: (v: JobSearchCriteria) => void;
  placeholder?: string;
}

const CRITERION_LABELS: Record<CriterionType, string> = {
  customer:     "Customer",
  service_type: "Service Type",
  zip_code:     "ZIP Code",
  due_month:    "Due Month",
  location:     "Location",
  "":           "",
};

const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];

function CriterionSlot({
  slot,
  value,
  onChange,
  customers,
  serviceTypes,
  disabled,
}: {
  slot: "c1" | "c2";
  value: SearchCriterion;
  onChange: (v: SearchCriterion) => void;
  customers: any[];
  serviceTypes: string[];
  disabled?: boolean;
}) {
  const year = new Date().getFullYear();
  const monthOptions = MONTHS.map((m, i) => ({
    label: `${m} ${year}`,
    value: `${year}-${String(i + 1).padStart(2, "0")}`,
  }));

  return (
    <div className="flex items-center gap-1.5 flex-1 min-w-0">
      <select
        value={value.type}
        disabled={disabled}
        onChange={e => onChange({ type: e.target.value as CriterionType, value: "" })}
        className="shrink-0 border rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-red-500 bg-white dark:bg-gray-900 dark:border-gray-700 dark:text-gray-100 disabled:opacity-40"
      >
        <option value="">— Filter by —</option>
        <option value="customer">Customer</option>
        <option value="service_type">Service Type</option>
        <option value="zip_code">ZIP Code</option>
        <option value="due_month">Due Month</option>
        <option value="location">Location</option>
      </select>

      {value.type === "customer" && (
        <select
          value={value.value}
          onChange={e => onChange({ ...value, value: e.target.value })}
          className="flex-1 min-w-0 border rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-red-500 bg-white dark:bg-gray-900 dark:border-gray-700 dark:text-gray-100"
        >
          <option value="">All customers</option>
          {customers.map((c: any) => (
            <option key={c._id} value={c._id}>{c.name}</option>
          ))}
        </select>
      )}

      {value.type === "service_type" && (
        <select
          value={value.value}
          onChange={e => onChange({ ...value, value: e.target.value })}
          className="flex-1 min-w-0 border rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-red-500 bg-white dark:bg-gray-900 dark:border-gray-700 dark:text-gray-100"
        >
          <option value="">All service types</option>
          {serviceTypes.map(s => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      )}

      {value.type === "zip_code" && (
        <input
          type="text"
          value={value.value}
          onChange={e => onChange({ ...value, value: e.target.value })}
          placeholder="e.g. 21046"
          maxLength={10}
          className="flex-1 min-w-0 border rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-red-500"
        />
      )}

      {value.type === "due_month" && (
        <select
          value={value.value}
          onChange={e => onChange({ ...value, value: e.target.value })}
          className="flex-1 min-w-0 border rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-red-500 bg-white dark:bg-gray-900 dark:border-gray-700 dark:text-gray-100"
        >
          <option value="">Any month</option>
          {monthOptions.map(m => (
            <option key={m.value} value={m.value}>{m.label}</option>
          ))}
        </select>
      )}

      {value.type === "location" && (
        <input
          type="text"
          value={value.value}
          onChange={e => onChange({ ...value, value: e.target.value })}
          placeholder="City, street, or address…"
          className="flex-1 min-w-0 border rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-red-500"
        />
      )}

      {value.type === "" && <div className="flex-1" />}

      {(value.type || value.value) && (
        <button
          type="button"
          onClick={() => onChange({ type: "", value: "" })}
          className="text-gray-400 hover:text-red-500 shrink-0"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}

export function JobSearchBar({
  customers,
  serviceTypes,
  value,
  onChange,
  placeholder = "Search jobs…",
}: JobSearchBarProps) {
  const hasFilters = value.c1.type || value.c2.type || value.freeText;

  function clearAll() {
    onChange({ c1: { type: "", value: "" }, c2: { type: "", value: "" }, freeText: "" });
  }

  return (
    <div className="space-y-2">
      {/* Free text search */}
      <div className="relative flex items-center">
        <Search className="absolute left-3 size-3.5 text-gray-400 pointer-events-none" />
        <input
          type="text"
          value={value.freeText}
          onChange={e => onChange({ ...value, freeText: e.target.value })}
          placeholder={placeholder}
          className="w-full border rounded-lg pl-9 pr-9 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 bg-white dark:bg-gray-900 dark:border-gray-700 dark:text-gray-100 dark:placeholder-gray-500"
        />
        {value.freeText && (
          <button
            type="button"
            onClick={() => onChange({ ...value, freeText: "" })}
            className="absolute right-3 text-gray-400 hover:text-red-500"
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>

      {/* Criteria slots */}
      <div className="flex items-start gap-2 flex-wrap">
        <div className="flex items-center gap-1 text-xs text-gray-500 font-medium pt-1.5 shrink-0">
          <Filter className="size-3" /> Filter:
        </div>
        <CriterionSlot
          slot="c1"
          value={value.c1}
          onChange={c1 => onChange({ ...value, c1 })}
          customers={customers}
          serviceTypes={serviceTypes}
        />
        <div className="text-xs text-gray-400 pt-1.5 shrink-0">+</div>
        <CriterionSlot
          slot="c2"
          value={value.c2}
          onChange={c2 => onChange({ ...value, c2 })}
          customers={customers}
          serviceTypes={serviceTypes}
          disabled={!value.c1.type}
        />
        {hasFilters && (
          <button
            type="button"
            onClick={clearAll}
            className="text-xs text-red-600 hover:underline pt-1.5 shrink-0 font-medium"
          >
            Clear all
          </button>
        )}
      </div>
    </div>
  );
}

/** Apply search criteria to a job list (client-side filtering for freeText + supplement server) */
export function applyJobSearch(jobs: any[], criteria: JobSearchCriteria): any[] {
  let result = [...jobs];

  if (criteria.freeText.trim()) {
    const q = criteria.freeText.toLowerCase();
    result = result.filter(j =>
      (j.customerName ?? "").toLowerCase().includes(q) ||
      (j.serviceType ?? "").toLowerCase().includes(q) ||
      (j.customerAddress ?? "").toLowerCase().includes(q) ||
      (j.locationName ?? "").toLowerCase().includes(q) ||
      (j.clientName ?? "").toLowerCase().includes(q) ||
      (j.clientAddress ?? "").toLowerCase().includes(q) ||
      (j.title ?? "").toLowerCase().includes(q)
    );
  }

  if (criteria.c1.value && criteria.c1.type === "customer")
    result = result.filter(j => j.customerId === criteria.c1.value);
  if (criteria.c1.value && criteria.c1.type === "service_type")
    result = result.filter(j => (j.serviceType ?? j.title ?? "").toLowerCase().includes(criteria.c1.value.toLowerCase()));
  if (criteria.c1.value && criteria.c1.type === "zip_code")
    result = result.filter(j => (j.customerAddress ?? j.clientAddress ?? "").includes(criteria.c1.value) || (j.zipCode ?? "").includes(criteria.c1.value));
  if (criteria.c1.value && criteria.c1.type === "due_month")
    result = result.filter(j => (j.scheduledDate ?? j.dueDate ?? "").startsWith(criteria.c1.value));
  if (criteria.c1.value && criteria.c1.type === "location")
    result = result.filter(j => (j.locationName ?? j.customerAddress ?? j.clientAddress ?? "").toLowerCase().includes(criteria.c1.value.toLowerCase()));

  if (criteria.c2.value && criteria.c2.type === "customer")
    result = result.filter(j => j.customerId === criteria.c2.value);
  if (criteria.c2.value && criteria.c2.type === "service_type")
    result = result.filter(j => (j.serviceType ?? j.title ?? "").toLowerCase().includes(criteria.c2.value.toLowerCase()));
  if (criteria.c2.value && criteria.c2.type === "zip_code")
    result = result.filter(j => (j.customerAddress ?? j.clientAddress ?? "").includes(criteria.c2.value) || (j.zipCode ?? "").includes(criteria.c2.value));
  if (criteria.c2.value && criteria.c2.type === "due_month")
    result = result.filter(j => (j.scheduledDate ?? j.dueDate ?? "").startsWith(criteria.c2.value));
  if (criteria.c2.value && criteria.c2.type === "location")
    result = result.filter(j => (j.locationName ?? j.customerAddress ?? j.clientAddress ?? "").toLowerCase().includes(criteria.c2.value.toLowerCase()));

  return result;
}
