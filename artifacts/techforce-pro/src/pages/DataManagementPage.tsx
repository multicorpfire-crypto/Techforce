import { useState, useRef } from "react";
import {
  Database, Download, Upload, Trash2, Play, CheckCircle2,
  AlertTriangle, FileJson, Users, Building2, Briefcase,
  FileText, RefreshCw, Info, Package,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  adminSeedDemo, adminClearAll, adminExport, adminImport,
  type AdminExportData,
} from "@/lib/api";
import { toast } from "sonner";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function downloadJson(data: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

function downloadCsv(rows: Record<string, unknown>[], filename: string) {
  if (!rows.length) { toast.error("No data to export"); return; }
  const keys = Object.keys(rows[0]);
  const escape = (v: unknown) => {
    const s = v == null ? "" : Array.isArray(v) ? v.join("; ") : String(v);
    return s.includes(",") || s.includes('"') || s.includes("\n")
      ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [keys.join(","), ...rows.map(r => keys.map(k => escape(r[k])).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

function fmt(n: number) { return n.toLocaleString(); }

// ─── Demo Data Tab ────────────────────────────────────────────────────────────

function DemoTab() {
  const [seeding, setSeeding] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [seedResult, setSeedResult] = useState<{
    employees: string[];
    customers: string[];
    locations: number;
    jobs: number;
    invoices: number;
  } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  async function handleSeed() {
    setSeeding(true);
    setSeedResult(null);
    try {
      const result = await adminSeedDemo();
      setSeedResult(result.seeded);
      toast.success("Demo data loaded successfully");
    } catch (e) {
      toast.error("Failed to seed demo data: " + String(e));
    } finally {
      setSeeding(false);
    }
  }

  async function handleClear() {
    setClearing(true);
    setConfirmClear(false);
    setSeedResult(null);
    try {
      await adminClearAll();
      toast.success("All data cleared");
    } catch (e) {
      toast.error("Failed to clear data: " + String(e));
    } finally {
      setClearing(false);
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Play className="size-4 text-green-600" /> Load Demo Data
          </CardTitle>
          <CardDescription>
            Seeds 3 employees (Ernest, Tyler, Ephraim), 3 customers with 3 locations each, 6 jobs,
            and 3 invoices. Adds to existing data without clearing first.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2 text-xs text-gray-500">
            {([
              { label: "3 Employees", Icon: Users },
              { label: "3 Customers", Icon: Building2 },
              { label: "9 Locations", Icon: Info },
              { label: "6 Jobs",      Icon: Briefcase },
              { label: "3 Invoices",  Icon: FileText },
            ] as const).map(({ label, Icon }) => (
              <span key={label} className="flex items-center gap-1 bg-gray-100 px-2 py-1 rounded-full">
                <Icon className="size-3" /> {label}
              </span>
            ))}
          </div>

          <Button onClick={handleSeed} disabled={seeding} className="bg-green-600 hover:bg-green-700">
            {seeding
              ? <><RefreshCw className="size-4 mr-2 animate-spin" /> Seeding…</>
              : <><Play className="size-4 mr-2" /> Load Demo Data</>}
          </Button>

          {seedResult && (
            <div className="bg-green-50 border border-green-200 rounded-xl p-4 space-y-2">
              <p className="text-sm font-medium text-green-800 flex items-center gap-2">
                <CheckCircle2 className="size-4" /> Demo data loaded
              </p>
              <ul className="text-xs text-green-700 space-y-1">
                <li>Employees: {seedResult.employees.join(", ")}</li>
                <li>Customers: {seedResult.customers.join(", ")}</li>
                <li>Locations: {seedResult.locations} · Jobs: {seedResult.jobs} · Invoices: {seedResult.invoices}</li>
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="border-red-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base text-red-700">
            <Trash2 className="size-4" /> Clear All Data
          </CardTitle>
          <CardDescription>
            Permanently deletes all employees, customers, locations, jobs, open jobs, invoices, and
            recurring schedules. This cannot be undone.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="destructive" onClick={() => setConfirmClear(true)} disabled={clearing}>
            {clearing
              ? <><RefreshCw className="size-4 mr-2 animate-spin" /> Clearing…</>
              : <><Trash2 className="size-4 mr-2" /> Clear All Data</>}
          </Button>
        </CardContent>
      </Card>

      <Dialog open={confirmClear} onOpenChange={setConfirmClear}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-700">
              <AlertTriangle className="size-5" /> Confirm Clear All Data
            </DialogTitle>
            <DialogDescription>
              This will permanently delete every employee, customer, job, invoice, and location.
              There is no undo.
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-3 pt-2">
            <Button variant="destructive" onClick={handleClear} className="flex-1">
              Yes, delete everything
            </Button>
            <Button variant="outline" onClick={() => setConfirmClear(false)} className="flex-1">
              Cancel
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Export Tab ───────────────────────────────────────────────────────────────

type EntityKey = keyof AdminExportData["data"];

interface EntityMeta {
  key: EntityKey;
  label: string;
  Icon: React.ElementType;
  filename: string;
}

const ENTITIES: EntityMeta[] = [
  { key: "employees",          label: "Employees",            Icon: Users,       filename: "employees.csv" },
  { key: "customers",          label: "Customers",            Icon: Building2,   filename: "customers.csv" },
  { key: "customerLocations",  label: "Customer Locations",   Icon: Info,        filename: "customer-locations.csv" },
  { key: "jobs",               label: "Jobs",                 Icon: Briefcase,   filename: "jobs.csv" },
  { key: "openJobs",           label: "Open Jobs",            Icon: Package,     filename: "open-jobs.csv" },
  { key: "invoices",           label: "Invoices",             Icon: FileText,    filename: "invoices.csv" },
  { key: "recurringSchedules", label: "Recurring Schedules",  Icon: RefreshCw,   filename: "recurring-schedules.csv" },
];

function ExportTab() {
  const [loading, setLoading] = useState(false);
  const [exportData, setExportData] = useState<AdminExportData | null>(null);

  async function fetchExport(): Promise<AdminExportData | null> {
    setLoading(true);
    try {
      const data = await adminExport();
      setExportData(data);
      return data;
    } catch (e) {
      toast.error("Export failed: " + String(e));
      return null;
    } finally {
      setLoading(false);
    }
  }

  async function handleExportAll() {
    const data = exportData ?? await fetchExport();
    if (data) {
      downloadJson(data, `techforce-export-${new Date().toISOString().slice(0, 10)}.json`);
      toast.success("Full JSON export downloaded");
    }
  }

  async function handleExportEntity(key: EntityKey, filename: string) {
    const data = exportData ?? await fetchExport();
    if (!data) return;
    const rows = data.data[key] as unknown as Record<string, unknown>[];
    downloadCsv(rows, filename);
    if (rows.length) toast.success(`${filename} downloaded`);
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileJson className="size-4 text-blue-600" /> Export All (JSON)
          </CardTitle>
          <CardDescription>
            Download a complete snapshot of all data as a single JSON file — use for backups or to
            import into another instance.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={handleExportAll} disabled={loading} className="bg-blue-600 hover:bg-blue-700">
            {loading
              ? <><RefreshCw className="size-4 mr-2 animate-spin" /> Loading…</>
              : <><Download className="size-4 mr-2" /> Export All (JSON)</>}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Download className="size-4" /> Per-Entity CSV Downloads
          </CardTitle>
          <CardDescription>
            Download individual tables as CSV files for use in Excel or other tools.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            {ENTITIES.map(({ key, label, Icon, filename }) => (
              <button
                key={key}
                onClick={() => handleExportEntity(key, filename)}
                disabled={loading}
                className="flex items-center gap-3 p-3 rounded-xl border hover:bg-gray-50 text-left transition-colors disabled:opacity-50"
              >
                <span className="p-1.5 bg-gray-100 rounded-lg">
                  <Icon className="size-4 text-gray-600" />
                </span>
                <div>
                  <p className="text-sm font-medium">{label}</p>
                  <p className="text-xs text-gray-400">{filename}</p>
                </div>
                <Download className="size-3.5 text-gray-400 ml-auto" />
              </button>
            ))}
          </div>
          {exportData && (
            <p className="text-xs text-gray-400">
              Snapshot from {new Date(exportData.exportedAt).toLocaleString()} · v{exportData.version}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Import Tab ───────────────────────────────────────────────────────────────

const ENTITY_META: Record<string, { label: string; Icon: React.ElementType }> = {
  employees:          { label: "Employees",           Icon: Users },
  customers:          { label: "Customers",           Icon: Building2 },
  customerLocations:  { label: "Customer Locations",  Icon: Info },
  jobs:               { label: "Jobs",                Icon: Briefcase },
  openJobs:           { label: "Open Jobs",           Icon: Package },
  invoices:           { label: "Invoices",            Icon: FileText },
  recurringSchedules: { label: "Recurring Schedules", Icon: RefreshCw },
};

function ImportTab() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [clearFirst, setClearFirst] = useState(false);
  const [preview, setPreview] = useState<Record<string, unknown[]> | null>(null);
  const [filename, setFilename] = useState("");
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<Record<string, number> | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFilename(file.name);
    setResult(null);

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const raw = JSON.parse(ev.target?.result as string) as Record<string, unknown>;
        const data = (raw["data"] && typeof raw["data"] === "object")
          ? (raw["data"] as Record<string, unknown[]>)
          : (raw as Record<string, unknown[]>);
        setPreview(data);
        toast.success("File parsed — review counts below");
      } catch {
        toast.error("Invalid JSON file");
        setPreview(null);
      }
    };
    reader.readAsText(file);
  }

  async function handleImport() {
    if (!preview) return;
    setImporting(true);
    setConfirmOpen(false);
    try {
      const res = await adminImport(preview, clearFirst);
      setResult(res.imported);
      setPreview(null);
      setFilename("");
      if (fileRef.current) fileRef.current.value = "";
      toast.success("Import complete");
    } catch (e) {
      toast.error("Import failed: " + String(e));
    } finally {
      setImporting(false);
    }
  }

  const previewEntries = preview
    ? Object.entries(preview).filter(([, v]) => Array.isArray(v) && v.length > 0)
    : [];

  return (
    <div className="space-y-6 max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Upload className="size-4 text-purple-600" /> Import from JSON
          </CardTitle>
          <CardDescription>
            Upload a JSON export file (from the Export tab) to restore or migrate data. IDs are
            remapped automatically to avoid conflicts.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div
            onClick={() => fileRef.current?.click()}
            className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center cursor-pointer hover:border-purple-400 hover:bg-purple-50/30 transition-colors"
          >
            <Upload className="size-8 mx-auto text-gray-400 mb-2" />
            <p className="text-sm font-medium text-gray-600">
              {filename || "Click to select a JSON file"}
            </p>
            <p className="text-xs text-gray-400 mt-1">Accepts TechForce Pro export format</p>
          </div>
          <input ref={fileRef} type="file" accept=".json" className="hidden" onChange={handleFile} />

          <div className="flex items-center gap-2">
            <Checkbox
              id="clearFirst"
              checked={clearFirst}
              onCheckedChange={(v) => setClearFirst(!!v)}
            />
            <Label htmlFor="clearFirst" className="text-sm cursor-pointer">
              Clear all existing data before import
              <span className="text-xs text-red-500 ml-1">(destructive)</span>
            </Label>
          </div>

          {previewEntries.length > 0 && (
            <div className="bg-gray-50 rounded-xl border p-4 space-y-3">
              <p className="text-sm font-semibold">Preview — records to import:</p>
              <div className="grid grid-cols-2 gap-2">
                {previewEntries.map(([key, val]) => {
                  const meta = ENTITY_META[key];
                  const Icon = meta?.Icon ?? Database;
                  return (
                    <div key={key} className="flex items-center gap-2 text-sm">
                      <Icon className="size-4 text-gray-500 shrink-0" />
                      <span className="text-gray-700">{meta?.label ?? key}</span>
                      <Badge variant="secondary" className="ml-auto text-xs">
                        {fmt((val as unknown[]).length)}
                      </Badge>
                    </div>
                  );
                })}
              </div>
              {clearFirst && (
                <div className="flex items-center gap-2 text-xs text-red-600 bg-red-50 rounded-lg p-2">
                  <AlertTriangle className="size-3.5 shrink-0" />
                  All existing data will be deleted before import.
                </div>
              )}
            </div>
          )}

          <Button
            onClick={() => setConfirmOpen(true)}
            disabled={previewEntries.length === 0 || importing}
            className="bg-purple-600 hover:bg-purple-700"
          >
            {importing
              ? <><RefreshCw className="size-4 mr-2 animate-spin" /> Importing…</>
              : <><Upload className="size-4 mr-2" /> Import Data</>}
          </Button>
        </CardContent>
      </Card>

      {result && (
        <Card className="border-green-200 bg-green-50">
          <CardContent className="pt-5 space-y-2">
            <p className="font-semibold text-green-800 flex items-center gap-2">
              <CheckCircle2 className="size-4" /> Import successful
            </p>
            <div className="grid grid-cols-2 gap-1 text-sm text-green-700">
              {Object.entries(result).map(([key, count]) => (
                <span key={key}>{ENTITY_META[key]?.label ?? key}: {fmt(count)}</span>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Upload className="size-4" /> Confirm Import
            </DialogTitle>
            <DialogDescription>
              {clearFirst
                ? "All existing data will be cleared, then the imported records will be inserted."
                : "Imported records will be added to existing data. IDs will be remapped to avoid conflicts."}
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-3 pt-2">
            <Button
              onClick={handleImport}
              disabled={importing}
              className={`flex-1 ${clearFirst ? "bg-red-600 hover:bg-red-700" : "bg-purple-600 hover:bg-purple-700"}`}
            >
              {clearFirst ? "Clear & Import" : "Import"}
            </Button>
            <Button variant="outline" onClick={() => setConfirmOpen(false)} className="flex-1">
              Cancel
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export function DataManagementPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Database className="size-6" /> Data Management
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Seed demo data, export backups, or import records into TechForce Pro.
        </p>
      </div>

      <Tabs defaultValue="demo">
        <TabsList className="mb-2">
          <TabsTrigger value="demo"   className="flex items-center gap-1.5">
            <Play     className="size-3.5" /> Demo Data
          </TabsTrigger>
          <TabsTrigger value="export" className="flex items-center gap-1.5">
            <Download className="size-3.5" /> Export
          </TabsTrigger>
          <TabsTrigger value="import" className="flex items-center gap-1.5">
            <Upload   className="size-3.5" /> Import
          </TabsTrigger>
        </TabsList>
        <TabsContent value="demo">  <DemoTab />   </TabsContent>
        <TabsContent value="export"><ExportTab />  </TabsContent>
        <TabsContent value="import"><ImportTab />  </TabsContent>
      </Tabs>
    </div>
  );
}
