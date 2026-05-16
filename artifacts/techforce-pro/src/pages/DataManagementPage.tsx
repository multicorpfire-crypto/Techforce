import { useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import {
  AlertTriangle, CheckCircle2, Database, Download, FileJson,
  Play, Trash2, Upload, Users, Building2, Briefcase, FileText,
} from "lucide-react";
import { toast } from "sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

// ─── CSV helpers ─────────────────────────────────────────────────────────────

function toCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return "";
  const keys = Object.keys(rows[0]).filter(k => !["_id", "_creationTime"].includes(k));
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
    return s.includes(",") || s.includes('"') || s.includes("\n") ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [keys.join(","), ...rows.map(r => keys.map(k => esc(r[k])).join(","))].join("\n");
}

function downloadCsv(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

// ─── Types ────────────────────────────────────────────────────────────────────

type ImportPreview = {
  employees: number;
  customers: number;
  customerLocations: number;
  jobs: number;
  openJobs: number;
  invoices: number;
  raw: unknown;
};

// ─── Main Page ────────────────────────────────────────────────────────────────

export function DataManagementPage() {
  const [loading, setLoading] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [importPreview, setImportPreview] = useState<ImportPreview | null>(null);
  const [clearFirst, setClearFirst] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const seedDemo   = useMutation(api.admin.seedDemo);
  const clearAll   = useMutation(api.admin.clearAll);
  const importAll  = useMutation(api.admin.importAll);
  const exportData = useQuery(api.admin.exportAll);

  // ── Demo: seed ──────────────────────────────────────────────────────────────
  async function handleSeed() {
    setLoading("seed");
    try {
      const result = await seedDemo({}) as any;
      toast.success(
        `Demo data loaded — ${result?.employees ?? 0} employees, ${result?.customers ?? 0} customers, ${result?.jobs ?? 0} jobs`
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to seed demo data");
    } finally { setLoading(null); }
  }

  // ── Demo: clear all ─────────────────────────────────────────────────────────
  async function handleClear() {
    setLoading("clear");
    try {
      await clearAll({});
      toast.success("All data cleared successfully");
      setConfirmClear(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to clear data");
    } finally { setLoading(null); }
  }

  // ── Export helpers ──────────────────────────────────────────────────────────
  function handleExportAll() {
    if (!exportData) return;
    downloadJson(`techforce-export-${new Date().toISOString().slice(0, 10)}.json`, exportData);
    toast.success("Full export downloaded");
  }

  function handleExportCsv(entity: string, label: string) {
    if (!exportData) return;
    const rows = (exportData as any)[entity] as Record<string, unknown>[];
    if (!rows?.length) { toast.warning(`No ${label} data to export`); return; }
    downloadCsv(`techforce-${entity}-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(rows));
    toast.success(`${label} CSV downloaded (${rows.length} rows)`);
  }

  // ── Import: parse file ──────────────────────────────────────────────────────
  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const raw = JSON.parse(ev.target?.result as string);
        const d = raw.data ?? raw;
        setImportPreview({
          employees:       (d.employees       ?? []).length,
          customers:       (d.customers       ?? []).length,
          customerLocations: (d.customerLocations ?? []).length,
          jobs:            (d.jobs            ?? []).length,
          openJobs:        (d.openJobs        ?? []).length,
          invoices:        (d.invoices        ?? []).length,
          raw,
        });
      } catch {
        toast.error("Invalid file — please upload a valid JSON export");
        setImportPreview(null);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  // ── Import: confirm ─────────────────────────────────────────────────────────
  async function handleImport() {
    if (!importPreview) return;
    setLoading("import");
    try {
      const raw = importPreview.raw as any;
      const data = raw.data ?? raw;
      const result = await importAll({ data, clearFirst }) as any;
      const imp = result?.imported ?? {};
      toast.success(
        `Import complete — ${imp.employees ?? 0} employees, ${imp.customers ?? 0} customers, ${imp.jobs ?? 0} jobs, ${imp.invoices ?? 0} invoices`
      );
      setImportPreview(null);
      setClearFirst(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Import failed");
    } finally { setLoading(null); }
  }

  // ─── Render ─────────────────────────────────────────────────────────────────
  const csvEntities = [
    { key: "employees",        label: "Employees",  icon: Users },
    { key: "customers",        label: "Customers",  icon: Building2 },
    { key: "jobs",             label: "Jobs",       icon: Briefcase },
    { key: "invoices",         label: "Invoices",   icon: FileText },
  ] as const;

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Database className="size-6 text-primary" /> Data Management
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Seed demo data, export records, import backups, or clear the database.
        </p>
      </div>

      <Tabs defaultValue="demo">
        <TabsList className="mb-4">
          <TabsTrigger value="demo"   className="gap-1.5"><Play className="size-3.5" /> Demo Data</TabsTrigger>
          <TabsTrigger value="export" className="gap-1.5"><Download className="size-3.5" /> Export</TabsTrigger>
          <TabsTrigger value="import" className="gap-1.5"><Upload className="size-3.5" /> Import</TabsTrigger>
        </TabsList>

        {/* ── Demo Data tab ── */}
        <TabsContent value="demo" className="space-y-4">
          {/* Load Demo */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Play className="size-4 text-emerald-600" /> Load Demo Data
              </CardTitle>
              <CardDescription>
                Seeds 3 employees, 3 customers (3 locations each), 6 jobs, and 3 invoices into the database.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: "Employees", desc: "Ernest, Tyler, Ephraim" },
                  { label: "Customers", desc: "Harbor View, Riverside, Gold Coast" },
                  { label: "Jobs & Invoices", desc: "6 jobs · 3 invoices" },
                ].map(item => (
                  <div key={item.label} className="rounded-lg bg-muted/50 border p-3">
                    <p className="text-xs font-semibold">{item.label}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{item.desc}</p>
                  </div>
                ))}
              </div>
              <button
                onClick={handleSeed}
                disabled={loading === "seed"}
                className="flex items-center gap-2 bg-emerald-600 text-white px-4 py-2.5 rounded-lg text-sm font-medium hover:bg-emerald-700 disabled:opacity-50 transition-colors"
              >
                {loading === "seed"
                  ? <div className="size-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  : <Play className="size-4" />}
                {loading === "seed" ? "Loading…" : "Load Demo Data"}
              </button>
            </CardContent>
          </Card>

          {/* Clear All */}
          <Card className="border-red-200 dark:border-red-800">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2 text-red-700 dark:text-red-400">
                <Trash2 className="size-4" /> Clear All Data
              </CardTitle>
              <CardDescription>
                Permanently deletes every record from every table. This cannot be undone.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!confirmClear ? (
                <button
                  onClick={() => setConfirmClear(true)}
                  className="flex items-center gap-2 bg-red-600 text-white px-4 py-2.5 rounded-lg text-sm font-medium hover:bg-red-700 transition-colors"
                >
                  <Trash2 className="size-4" /> Clear All Data
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <p className="text-sm text-red-600 font-medium flex items-center gap-1.5">
                    <AlertTriangle className="size-4" /> Are you sure? This is permanent and irreversible.
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={handleClear}
                      disabled={loading === "clear"}
                      className="flex items-center gap-2 bg-red-700 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-red-800 disabled:opacity-50 transition-colors"
                    >
                      {loading === "clear" ? "Clearing…" : "Yes, delete everything"}
                    </button>
                    <button
                      onClick={() => setConfirmClear(false)}
                      className="px-4 py-2 rounded-lg text-sm font-medium border hover:bg-muted transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Export tab ── */}
        <TabsContent value="export" className="space-y-4">
          {/* Full JSON export */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <FileJson className="size-4 text-blue-600" /> Full JSON Export
              </CardTitle>
              <CardDescription>
                Download a complete snapshot of all data — employees, customers, jobs, invoices, and more.
                Use this file to re-import data later.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <button
                onClick={handleExportAll}
                disabled={!exportData}
                className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2.5 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                <Download className="size-4" />
                {exportData ? "Export All (JSON)" : "Loading…"}
              </button>
            </CardContent>
          </Card>

          {/* Per-entity CSV */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Download className="size-4 text-violet-600" /> Per-Entity CSV Downloads
              </CardTitle>
              <CardDescription>
                Download individual tables as CSV files for use in Excel or other tools.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {csvEntities.map(({ key, label, icon: Icon }) => {
                  const count = exportData ? ((exportData as any)[key] as unknown[])?.length ?? 0 : null;
                  return (
                    <button
                      key={key}
                      onClick={() => handleExportCsv(key, label)}
                      disabled={!exportData || count === 0}
                      className="flex flex-col items-center gap-2 p-4 rounded-xl border hover:bg-muted/50 disabled:opacity-40 transition-colors text-center"
                    >
                      <Icon className="size-5 text-muted-foreground" />
                      <span className="text-xs font-medium">{label}</span>
                      {count !== null && (
                        <Badge variant="secondary" className="text-[10px] h-4 px-1.5">
                          {count} rows
                        </Badge>
                      )}
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Import tab ── */}
        <TabsContent value="import" className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Upload className="size-4 text-amber-600" /> Import from JSON
              </CardTitle>
              <CardDescription>
                Upload a previously exported JSON file to restore or migrate data.
                Foreign key relationships (jobs → customers, invoices → jobs) are re-mapped automatically.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <input
                type="file"
                accept=".json"
                ref={fileInputRef}
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-2 border-2 border-dashed border-muted-foreground/30 rounded-xl px-6 py-5 text-sm text-muted-foreground hover:border-primary/50 hover:text-foreground transition-colors w-full justify-center"
              >
                <Upload className="size-4" />
                Click to choose a JSON export file
              </button>

              {/* Preview */}
              {importPreview && (
                <div className="space-y-4 rounded-xl border bg-muted/30 p-4">
                  <p className="text-sm font-semibold flex items-center gap-1.5">
                    <CheckCircle2 className="size-4 text-emerald-600" /> File loaded — preview
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ["Employees",  importPreview.employees],
                        ["Customers",  importPreview.customers],
                        ["Locations",  importPreview.customerLocations],
                        ["Jobs",       importPreview.jobs],
                        ["Open Jobs",  importPreview.openJobs],
                        ["Invoices",   importPreview.invoices],
                      ] as [string, number][]
                    ).map(([label, count]) => (
                      <div key={label} className="rounded-lg bg-background border p-3 text-center">
                        <p className="text-lg font-bold">{count}</p>
                        <p className="text-xs text-muted-foreground">{label}</p>
                      </div>
                    ))}
                  </div>

                  {/* Options */}
                  <label className="flex items-center gap-2.5 text-sm cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={clearFirst}
                      onChange={e => setClearFirst(e.target.checked)}
                      className="accent-red-600 size-4"
                    />
                    <span>
                      <span className="font-medium text-red-600">Clear existing data</span> before importing
                    </span>
                  </label>
                  {clearFirst && (
                    <p className="text-xs text-red-500 flex items-center gap-1">
                      <AlertTriangle className="size-3" />
                      All current records will be deleted before the import runs. This cannot be undone.
                    </p>
                  )}

                  <div className="flex gap-2">
                    <button
                      onClick={handleImport}
                      disabled={loading === "import"}
                      className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2.5 rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors"
                    >
                      {loading === "import"
                        ? <div className="size-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                        : <Upload className="size-4" />}
                      {loading === "import" ? "Importing…" : "Confirm Import"}
                    </button>
                    <button
                      onClick={() => { setImportPreview(null); setClearFirst(false); }}
                      className="px-4 py-2.5 rounded-lg text-sm font-medium border hover:bg-muted transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
