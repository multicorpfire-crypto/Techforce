import { useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Database, Play, Trash2, Download, Upload, CheckCircle, AlertTriangle, FileJson, FileSpreadsheet, X } from "lucide-react";
import { toast } from "sonner";

// ─── CSV parser ───────────────────────────────────────────────────────────────

function parseCsv(text: string): Record<string, string>[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return [];
  const headers = lines[0].split(",").map((h) => h.replace(/^"|"$/g, "").trim());
  return lines.slice(1).map((line) => {
    const vals: string[] = [];
    let cur = "";
    let inQ = false;
    for (const ch of line) {
      if (ch === '"') {
        inQ = !inQ;
        continue;
      }
      if (ch === "," && !inQ) {
        vals.push(cur);
        cur = "";
      } else cur += ch;
    }
    vals.push(cur);
    return Object.fromEntries(headers.map((h, i) => [h, (vals[i] ?? "").trim()]));
  });
}

// Detect what kind of CSV this is from its headers
type EntityKind = "employees" | "customers" | "jobs" | "invoices" | "vans" | "unknown";

function detectCsvKind(rows: Record<string, string>[]): EntityKind {
  if (!rows.length) return "unknown";
  const keys = Object.keys(rows[0]).map((k) => k.toLowerCase());
  const has = (...needles: string[]) => needles.every((n) => keys.some((k) => k.includes(n)));
  if (has("invoicenumber") || has("totalamount", "status")) return "invoices";
  if (has("licenseplate") || (has("make") && has("model"))) return "vans";
  if (has("salary") || has("billablerate") || has("certifications")) return "employees";
  if (has("facilitytype") || has("inspectionfrequency")) return "customers";
  if (has("servicetype") && (has("revenue") || has("scheduleddate"))) return "jobs";
  // Heuristic fallbacks
  if (has("name") && has("address")) return "customers";
  if (has("name") && has("role")) return "employees";
  return "unknown";
}

type DataBundle = {
  employees?: Record<string, unknown>[];
  customers?: Record<string, unknown>[];
  customerLocations?: Record<string, unknown>[];
  jobs?: Record<string, unknown>[];
  openJobs?: Record<string, unknown>[];
  invoices?: Record<string, unknown>[];
  vans?: Record<string, unknown>[];
  timeOffRequests?: Record<string, unknown>[];
  serviceRequests?: Record<string, unknown>[];
};

// Convert CSV row strings into typed records the importAll mutation expects
function csvRowsToTyped(kind: EntityKind, rows: Record<string, string>[]): Record<string, unknown>[] {
  return rows.map((r) => {
    const out: Record<string, unknown> = { ...r };
    // Normalize a few common fields
    const numFields = [
      "salary", "billableRate", "allowedShopDays", "shopDaysUsedYtd",
      "allowedTrainingDays", "trainingDaysUsedYtd", "utilizationPct",
      "revenue", "quantity", "totalAmount", "year", "lat", "lng", "speed", "heading",
    ];
    for (const f of numFields) if (out[f] !== undefined && out[f] !== "") out[f] = Number(out[f]);
    if (typeof out.certifications === "string" && out.certifications) {
      out.certifications = String(out.certifications).split(/[;|]/).map((s) => s.trim()).filter(Boolean);
    }
    if (typeof out.lineItems === "string" && out.lineItems) {
      try { out.lineItems = JSON.parse(String(out.lineItems)); } catch { out.lineItems = []; }
    }
    if (typeof out.isActive === "string") out.isActive = out.isActive.toLowerCase() !== "false";
    return out;
  });
}

export function DataManagementPage() {
  const [tab, setTab] = useState<"demo" | "import" | "export">("demo");
  const [loading, setLoading] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  // Import state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingBundle, setPendingBundle] = useState<DataBundle | null>(null);
  const [pendingLabel, setPendingLabel] = useState<string>("");
  const [clearFirst, setClearFirst] = useState(false);

  const seedDemo = useMutation(api.admin.seedDemo);
  const clearAll = useMutation(api.admin.clearAll);
  const importAll = useMutation(api.admin.importAll);
  const exportAll = useQuery(api.admin.exportAll);

  async function handleSeed() {
    setLoading("seed");
    try {
      const result = (await seedDemo({})) as { seeded?: Record<string, number> };
      const s = result?.seeded ?? {};
      toast.success(`Demo data loaded — ${s.employees ?? 0} employees, ${s.customers ?? 0} customers, ${s.jobs ?? 0} jobs`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to seed demo data");
    } finally {
      setLoading(null);
    }
  }

  async function handleClear() {
    setLoading("clear");
    try {
      await clearAll({});
      toast.success("All data cleared");
      setConfirmClear(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to clear data");
    } finally {
      setLoading(null);
    }
  }

  function handleExport() {
    if (!exportAll) return;
    const blob = new Blob([JSON.stringify(exportAll, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `techforce-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Export downloaded");
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = String(ev.target?.result ?? "");
      try {
        if (file.name.toLowerCase().endsWith(".json")) {
          const parsed = JSON.parse(text);
          // Support either a raw bundle ({employees:[...], ...}) or an export wrapper ({data:{...}})
          const bundle = (parsed?.data ?? parsed) as DataBundle;
          if (!bundle || typeof bundle !== "object") throw new Error("Invalid JSON shape");
          setPendingBundle(bundle);
          setPendingLabel(file.name);
          const summary = Object.entries(bundle)
            .filter(([, v]) => Array.isArray(v) && v.length > 0)
            .map(([k, v]) => `${(v as unknown[]).length} ${k}`)
            .join(", ");
          toast.success(`Parsed ${file.name} — ${summary || "no rows"}`);
        } else if (file.name.toLowerCase().endsWith(".csv")) {
          const rows = parseCsv(text);
          if (!rows.length) {
            toast.error("CSV is empty or could not be parsed");
            return;
          }
          const kind = detectCsvKind(rows);
          if (kind === "unknown") {
            toast.error("Could not detect CSV type. Expected headers for employees, customers, jobs, invoices, or vans.");
            return;
          }
          const typed = csvRowsToTyped(kind, rows);
          const bundle: DataBundle = { [kind]: typed } as DataBundle;
          setPendingBundle(bundle);
          setPendingLabel(file.name);
          toast.success(`Parsed ${file.name} — ${typed.length} ${kind} detected`);
        } else {
          toast.error("Unsupported file type. Use .json or .csv");
        }
      } catch (err) {
        toast.error(err instanceof Error ? `Parse failed: ${err.message}` : "Failed to parse file");
      }
    };
    reader.readAsText(file);
    // Reset so re-selecting the same file fires onChange again
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleImport() {
    if (!pendingBundle) return;
    setLoading("import");
    try {
      const result = (await importAll({
        data: pendingBundle as Parameters<typeof importAll>[0]["data"],
        clearFirst,
      })) as { imported?: Record<string, number> };
      const counts = result?.imported ?? {};
      const summary = Object.entries(counts)
        .map(([k, v]) => `${v} ${k}`)
        .join(", ");
      toast.success(`Imported ${summary || "no rows"}`);
      setPendingBundle(null);
      setPendingLabel("");
      setClearFirst(false);
    } catch (e) {
      toast.error(e instanceof Error ? `Import failed: ${e.message}` : "Import failed");
    } finally {
      setLoading(null);
    }
  }

  function cancelImport() {
    setPendingBundle(null);
    setPendingLabel("");
    setClearFirst(false);
  }

  const bundleSummary = pendingBundle
    ? Object.entries(pendingBundle)
        .filter(([, v]) => Array.isArray(v) && (v as unknown[]).length > 0)
        .map(([k, v]) => ({ key: k, count: (v as unknown[]).length }))
    : [];

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Database className="size-6" /> Data Management
        </h1>
        <p className="text-gray-500 text-sm mt-1">
          Manage your Convex database — seed demo data, import a backup or CSV, export, or clear all records.
        </p>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 border-b">
        {[
          { id: "demo", label: "Demo & Clear", icon: Play },
          { id: "import", label: "Import / Upload", icon: Upload },
          { id: "export", label: "Export", icon: Download },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${
                active ? "border-emerald-600 text-emerald-700" : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              <Icon className="size-4" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === "demo" && (
        <>
          <div className="bg-white rounded-xl border p-6">
            <h2 className="font-semibold mb-1 flex items-center gap-2">
              <Play className="size-4 text-emerald-600" /> Load Demo Data
            </h2>
            <p className="text-sm text-gray-500 mb-4">
              Seeds 3 employees, 3 customers (3 locations each), 6 jobs, and 3 invoices into the Convex database.
            </p>
            <button
              onClick={handleSeed}
              disabled={loading === "seed"}
              className="flex items-center gap-2 bg-emerald-600 text-white px-4 py-2.5 rounded-lg text-sm font-medium hover:bg-emerald-700 disabled:opacity-50 transition-colors"
            >
              {loading === "seed" ? (
                <div className="size-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <Play className="size-4" />
              )}
              {loading === "seed" ? "Loading…" : "Load Demo Data"}
            </button>
          </div>

          <div className="bg-white rounded-xl border border-red-200 p-6">
            <h2 className="font-semibold mb-1 flex items-center gap-2 text-red-700">
              <Trash2 className="size-4" /> Clear All Data
            </h2>
            <p className="text-sm text-gray-500 mb-4">
              Permanently deletes all records from every table. This cannot be undone.
            </p>
            {!confirmClear ? (
              <button
                onClick={() => setConfirmClear(true)}
                className="flex items-center gap-2 bg-red-600 text-white px-4 py-2.5 rounded-lg text-sm font-medium hover:bg-red-700 transition-colors"
              >
                <Trash2 className="size-4" /> Clear All Data
              </button>
            ) : (
              <div className="flex items-center gap-3 flex-wrap">
                <p className="text-sm text-red-600 font-medium flex items-center gap-1">
                  <AlertTriangle className="size-4" /> Are you sure? This is permanent.
                </p>
                <button
                  onClick={handleClear}
                  disabled={loading === "clear"}
                  className="flex items-center gap-2 bg-red-700 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-red-800 disabled:opacity-50"
                >
                  {loading === "clear" ? "Clearing…" : "Yes, delete all"}
                </button>
                <button
                  onClick={() => setConfirmClear(false)}
                  className="px-4 py-2 rounded-lg text-sm font-medium border hover:bg-gray-50"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </>
      )}

      {tab === "import" && (
        <div className="bg-white rounded-xl border p-6 space-y-4">
          <div>
            <h2 className="font-semibold mb-1 flex items-center gap-2">
              <Upload className="size-4 text-emerald-600" /> Upload Data
            </h2>
            <p className="text-sm text-gray-500">
              Upload a previously-exported JSON bundle, or a CSV of employees, customers, jobs, invoices, or vans.
              Data is written to Convex — every page updates automatically.
            </p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.csv"
            onChange={handleFileChange}
            className="hidden"
          />

          {!pendingBundle && (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="cursor-pointer border-2 border-dashed border-gray-300 hover:border-emerald-500 rounded-xl p-8 text-center transition-colors"
            >
              <Upload className="size-8 mx-auto text-gray-400 mb-2" />
              <p className="text-sm font-medium text-gray-700">Click to choose a file</p>
              <p className="text-xs text-gray-500 mt-1">.json (full bundle) or .csv (single entity)</p>
            </div>
          )}

          {pendingBundle && (
            <div className="border rounded-xl p-4 bg-emerald-50/40">
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex items-center gap-2">
                  {pendingLabel.endsWith(".json") ? (
                    <FileJson className="size-5 text-emerald-600 shrink-0" />
                  ) : (
                    <FileSpreadsheet className="size-5 text-emerald-600 shrink-0" />
                  )}
                  <div>
                    <p className="text-sm font-semibold text-gray-800">{pendingLabel}</p>
                    <p className="text-xs text-gray-500">Ready to import</p>
                  </div>
                </div>
                <button onClick={cancelImport} className="text-gray-400 hover:text-gray-700" title="Cancel">
                  <X className="size-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-4">
                {bundleSummary.length === 0 ? (
                  <p className="col-span-full text-xs text-gray-500">No rows detected in file.</p>
                ) : (
                  bundleSummary.map((b) => (
                    <div key={b.key} className="bg-white rounded-lg border px-3 py-2">
                      <p className="text-xs text-gray-500">{b.key}</p>
                      <p className="text-sm font-bold text-gray-900">{b.count}</p>
                    </div>
                  ))
                )}
              </div>

              <label className="flex items-center gap-2 mb-4 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={clearFirst}
                  onChange={(e) => setClearFirst(e.target.checked)}
                  className="rounded border-gray-300"
                />
                Clear existing data before import (replace mode)
              </label>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleImport}
                  disabled={loading === "import" || bundleSummary.length === 0}
                  className="flex items-center gap-2 bg-emerald-600 text-white px-4 py-2.5 rounded-lg text-sm font-medium hover:bg-emerald-700 disabled:opacity-50"
                >
                  {loading === "import" ? (
                    <div className="size-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <CheckCircle className="size-4" />
                  )}
                  {loading === "import" ? "Importing…" : "Confirm Import"}
                </button>
                <button
                  onClick={cancelImport}
                  className="px-4 py-2.5 rounded-lg text-sm font-medium border hover:bg-gray-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          <div className="text-xs text-gray-500 border-t pt-3">
            <p className="font-semibold mb-1">Expected formats:</p>
            <ul className="list-disc ml-5 space-y-0.5">
              <li>
                <span className="font-medium">JSON:</span> object with any of <code>employees</code>,{" "}
                <code>customers</code>, <code>customerLocations</code>, <code>jobs</code>, <code>invoices</code>,{" "}
                <code>vans</code> arrays. Export files from this page are accepted as-is.
              </li>
              <li>
                <span className="font-medium">CSV:</span> first row is headers. Entity type is auto-detected from
                column names (e.g. <code>salary</code> → employees, <code>invoiceNumber</code> → invoices).
              </li>
            </ul>
          </div>
        </div>
      )}

      {tab === "export" && (
        <div className="bg-white rounded-xl border p-6">
          <h2 className="font-semibold mb-1 flex items-center gap-2">
            <Download className="size-4 text-blue-600" /> Export All Data
          </h2>
          <p className="text-sm text-gray-500 mb-4">
            Download a complete JSON snapshot of all employees, customers, jobs, invoices, vans, and more.
          </p>
          <button
            onClick={handleExport}
            disabled={!exportAll}
            className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2.5 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            <Download className="size-4" />
            {exportAll ? "Export JSON" : "Loading…"}
          </button>
        </div>
      )}
    </div>
  );
}
