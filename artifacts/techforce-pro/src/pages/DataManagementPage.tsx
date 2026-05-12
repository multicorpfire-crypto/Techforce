import { useState, useRef } from "react";
import {
  Database, Download, Upload, Trash2, Play, CheckCircle2,
  AlertTriangle, FileJson, Users, Building2, Briefcase,
  FileText, RefreshCw, Info, Package, FileCode2, TableProperties,
  ChevronRight,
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
    return s.includes(",") || s.includes('"') || s.includes("\n") ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [keys.join(","), ...rows.map(r => keys.map(k => escape(r[k])).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

function fmt(n: number) { return n.toLocaleString(); }
function fmtCurrency(n: number) { return "$" + Math.round(n).toLocaleString(); }

// ─── File Parsers ─────────────────────────────────────────────────────────────

function parseMoney(s: string): number {
  return parseFloat(s.replace(/[^0-9.-]/g, "")) || 0;
}

function parseSFDate(s: string): string | null {
  const m = s.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  return `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
}

function parseAnyDate(s: string): string | null {
  if (!s) return null;
  let m = s.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
  m = s.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  return null;
}

function inferServiceType(text: string): string {
  const t = text.toLowerCase();
  if (t.includes(" ss") || t.includes("suppression") || t.includes("hood") || t.includes("ansul")) return "hood_suppression";
  if (t.includes(" fe") || t.includes("extinguisher") || t.includes("fire ext")) return "extinguisher_inspection";
  if (t.includes("sprinkler") || t.includes("sprk")) return "sprinkler_test";
  if (t.includes("standpipe")) return "standpipe_test";
  if (t.includes("backflow") || t.includes(" bfp")) return "backflow_test";
  if (t.includes("exit light") || t.includes("emergency light")) return "exit_light_check";
  if (t.includes("fire alarm") || t.includes(" fa ")) return "fire_alarm_test";
  return "other";
}

interface ParsedData {
  employees?: Record<string, unknown>[];
  customers?: Record<string, unknown>[];
  customerLocations?: Record<string, unknown>[];
  jobs?: Record<string, unknown>[];
  openJobs?: Record<string, unknown>[];
  invoices?: Record<string, unknown>[];
}

interface SFParseResult {
  data: ParsedData;
  techNames: string[];
  totalJobs: number;
  totalRevenue: number;
  dateRange: string;
}

/** Parse a ServiceFusion "Sales Revenue By Tech" HTML export */
function parseSFHtmlReport(html: string): SFParseResult | null {
  const doc = new DOMParser().parseFromString(html, "text/html");

  // Date range from the header table
  const fieldTitles = Array.from(doc.querySelectorAll(".fieldTitle"));
  const dateRangeEl = fieldTitles.find(el => el.textContent?.trim() === "Date Range");
  const dateRange = dateRangeEl?.nextElementSibling?.textContent?.trim() ?? "";

  // Find all tech name sections and rate tables
  const techNameEls = Array.from(doc.querySelectorAll("table.customerName td"));
  const rateTables  = Array.from(doc.querySelectorAll("table.rateTable"));

  if (!rateTables.length) return null;

  const employees: Record<string, unknown>[] = [];
  const customers: Record<string, unknown>[] = [];
  const jobs:      Record<string, unknown>[] = [];
  const invoices:  Record<string, unknown>[] = [];

  const custMap = new Map<string, number>();
  const empMap  = new Map<string, number>();
  let empId = 1, custId = 1;

  const numSections = Math.min(
    Math.max(techNameEls.length, 1),
    rateTables.length
  );

  for (let ti = 0; ti < numSections; ti++) {
    const techName = techNameEls[ti]?.textContent?.trim() ?? `Technician ${ti + 1}`;

    if (!empMap.has(techName)) {
      employees.push({
        id: empId, name: techName,
        role: "extinguisher_tech", salary: 50000, billableRate: 800,
        homeZip: "00000", certifications: [],
        allowedShopDays: 5, shopDaysUsedYtd: 0,
        allowedTrainingDays: 3, trainingDaysUsedYtd: 0,
        utilizationPct: 0, isActive: true,
      });
      empMap.set(techName, empId++);
    }
    const currentEmpId = empMap.get(techName)!;

    const tbody = rateTables[ti].querySelector("tbody");
    if (!tbody) continue;

    const rows = Array.from(tbody.querySelectorAll("tr"));
    let i = 0;

    while (i < rows.length) {
      const cells = Array.from(rows[i].querySelectorAll("td"));

      // Job info row: first cell contains a numeric link (SF job ID)
      const firstLink = cells[0]?.querySelector("a");
      if (firstLink && /^\d+$/.test(firstLink.textContent?.trim() ?? "")) {
        const jobNum    = firstLink.textContent?.trim() ?? "";
        const dateStr   = cells[1]?.textContent?.trim() ?? "";
        const sfStatus  = cells[3]?.textContent?.trim() ?? "";
        const custAnchor = cells[6]?.querySelector("a");
        const customerName = (custAnchor ?? cells[6])?.textContent?.trim() ?? "Unknown";
        const details   = cells[7]?.textContent?.replace(/\s+/g, " ").trim() ?? "";

        // Financial row immediately follows
        let jobTotal = 0, techTotal = 0;
        if (i + 1 < rows.length) {
          const finCells = Array.from(rows[i + 1].querySelectorAll("td"));
          if (finCells[0]?.textContent?.trim().startsWith("$")) {
            // cols: Products, Services, Discounts, Labor, Expenses(B), TechTotal, JobTotal, Payments, TotalDue
            techTotal = parseMoney(finCells[5]?.textContent ?? "0");
            jobTotal  = parseMoney(finCells[6]?.textContent ?? "0");
            i++; // consume financial row
          }
        }

        // Skip note rows (colspan, or "*" annotations)
        while (i + 1 < rows.length) {
          const nextTd = rows[i + 1].querySelector("td");
          const isNote = nextTd?.getAttribute("colspan") ||
            (rows[i + 1].querySelectorAll("td").length === 1 &&
             rows[i + 1].textContent?.includes("*"));
          if (isNote) i++; else break;
        }

        // Find / create customer
        if (!custMap.has(customerName)) {
          customers.push({
            id: custId, name: customerName,
            facilityType: "commercial", address: "",
            contactName: "", contactPhone: "",
            inspectionFrequency: "annual", isActive: true,
          });
          custMap.set(customerName, custId++);
        }
        const currentCustId = custMap.get(customerName)!;

        // Map SF status
        const sfDone = ["Invoiced", "Job Closed", "Completed", "Complete", "Closed"];
        const status = sfDone.includes(sfStatus) ? "completed" : "pending";
        const invoiceStatus = sfStatus === "Invoiced" ? "sent"
          : sfStatus === "Job Closed" ? "paid" : "draft";

        const scheduledDate = parseSFDate(dateStr);
        const serviceType   = inferServiceType(details);
        const revenue       = jobTotal > 0 ? jobTotal : techTotal;
        const notes         = [details, `SF#${jobNum}`].filter(Boolean).join(" | ");

        jobs.push({
          id: jobs.length + 1,
          customerId: currentCustId, employeeId: currentEmpId,
          serviceType, status, priority: "medium",
          scheduledDate, dueDate: scheduledDate,
          revenue, quantity: 1, notes,
          certificationRequired: "any",
        });

        // Create invoice for completed jobs, backdating generatedAt to the job date
        if (revenue > 0 && status === "completed") {
          invoices.push({
            invoiceNumber: `SF-${jobNum}`,
            customerId: currentCustId, jobId: null, techId: currentEmpId,
            lineItems: [{ service: details || serviceType, quantity: 1, rate: revenue, total: revenue }],
            totalAmount: revenue, status: invoiceStatus,
            // backdate to job date so payroll period filters correctly
            generatedAt: scheduledDate
              ? new Date(scheduledDate + "T12:00:00").toISOString()
              : new Date().toISOString(),
          });
        }
      }

      i++;
    }
  }

  const totalRevenue = invoices.reduce((s, inv) => s + Number(inv.totalAmount), 0);

  return {
    data: { employees, customers, jobs, invoices },
    techNames: employees.map(e => String(e.name)),
    totalJobs: jobs.length,
    totalRevenue,
    dateRange,
  };
}

/** Minimal CSV parser (handles quoted fields) */
function parseCsvText(text: string): string[][] {
  const rows: string[][] = [];
  for (const rawLine of text.split("\n")) {
    const line = rawLine.replace(/\r$/, "");
    if (!line.trim()) continue;
    const cells: string[] = [];
    let inQuote = false, current = "";
    for (let ci = 0; ci < line.length; ci++) {
      const c = line[ci];
      if (c === '"') {
        if (inQuote && line[ci + 1] === '"') { current += '"'; ci++; }
        else inQuote = !inQuote;
      } else if (c === "," && !inQuote) {
        cells.push(current.trim()); current = "";
      } else {
        current += c;
      }
    }
    cells.push(current.trim());
    rows.push(cells);
  }
  return rows;
}

type CsvEntityType = "employees" | "customers" | "jobs" | "unknown";

function detectCsvType(headers: string[]): CsvEntityType {
  const h = headers.map(s => s.toLowerCase());
  const has = (k: string) => h.some(s => s.includes(k));
  if ((has("salary") || has("billable")) && has("name")) return "employees";
  if ((has("address") || has("facility")) && has("name") && !has("revenue")) return "customers";
  if (has("date") || has("revenue") || (has("customer") && has("service"))) return "jobs";
  return "unknown";
}

interface CsvParseResult {
  data: ParsedData;
  entityType: CsvEntityType;
  rowCount: number;
  detectedColumns: string[];
}

function parseCsvFile(text: string): CsvParseResult | null {
  const rows = parseCsvText(text);
  if (rows.length < 2) return null;

  const rawHeaders = rows[0];
  const headers    = rawHeaders.map(h => h.toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, ""));
  const entityType = detectCsvType(headers);
  const dataRows   = rows.slice(1).filter(r => r.some(c => c.trim()));

  const get = (row: string[], ...keys: string[]): string => {
    for (const key of keys) {
      const idx = headers.findIndex(h => h.includes(key));
      if (idx >= 0 && idx < row.length && row[idx].trim()) return row[idx].trim();
    }
    return "";
  };

  if (entityType === "employees") {
    const employees = dataRows.map((row, i) => ({
      id: i + 1,
      name: get(row, "name", "employee"),
      role: get(row, "role", "title", "position") || "extinguisher_tech",
      salary: parseMoney(get(row, "salary", "annual")) || 50000,
      billableRate: parseMoney(get(row, "billable", "rate", "daily")) || 800,
      homeZip: get(row, "zip", "postal") || "00000",
      certifications: [], allowedShopDays: 5, shopDaysUsedYtd: 0,
      allowedTrainingDays: 3, trainingDaysUsedYtd: 0,
      utilizationPct: 0, isActive: true,
    })).filter(e => e.name);
    return { data: { employees }, entityType, rowCount: employees.length, detectedColumns: rawHeaders };
  }

  if (entityType === "customers") {
    const customers = dataRows.map((row, i) => ({
      id: i + 1,
      name: get(row, "name", "company", "customer"),
      facilityType: get(row, "facility", "type") || "commercial",
      address: get(row, "address", "street", "location") || "",
      contactName: get(row, "contact_name", "contact", "manager") || "",
      contactPhone: get(row, "phone", "tel", "mobile") || "",
      contactEmail: get(row, "email") || null,
      inspectionFrequency: get(row, "frequency", "inspection") || "annual",
      isActive: true,
    })).filter(c => c.name);
    return { data: { customers }, entityType, rowCount: customers.length, detectedColumns: rawHeaders };
  }

  if (entityType === "jobs" || entityType === "unknown") {
    const custMap = new Map<string, number>();
    const empMap  = new Map<string, number>();
    const customers: Record<string, unknown>[] = [];
    const employees: Record<string, unknown>[] = [];
    const jobs:      Record<string, unknown>[] = [];
    const invoices:  Record<string, unknown>[] = [];
    let custId = 1, empId = 1;

    for (const row of dataRows) {
      const custName  = get(row, "customer", "client", "company");
      const empName   = get(row, "tech", "technician", "employee", "assigned");
      const dateStr   = get(row, "date", "scheduled", "service_date", "job_date");
      const revStr    = get(row, "revenue", "total", "amount", "price", "job_total");
      const statusStr = get(row, "status").toLowerCase();
      const serviceStr = get(row, "service", "type", "category");
      const notes     = get(row, "notes", "description", "details", "job_details");

      if (!custName && !dateStr && !revStr) continue;

      if (custName && !custMap.has(custName)) {
        customers.push({ id: custId, name: custName, facilityType: "commercial", address: "", contactName: "", contactPhone: "", inspectionFrequency: "annual", isActive: true });
        custMap.set(custName, custId++);
      }
      if (empName && !empMap.has(empName)) {
        employees.push({ id: empId, name: empName, role: "extinguisher_tech", salary: 50000, billableRate: 800, homeZip: "00000", certifications: [], allowedShopDays: 5, shopDaysUsedYtd: 0, allowedTrainingDays: 3, trainingDaysUsedYtd: 0, utilizationPct: 0, isActive: true });
        empMap.set(empName, empId++);
      }

      const sfDone = ["invoiced", "job closed", "completed", "complete", "done", "closed", "paid"];
      const status = sfDone.includes(statusStr) ? "completed" : "pending";
      const scheduledDate = parseAnyDate(dateStr);
      const revenue = parseMoney(revStr);

      jobs.push({
        id: jobs.length + 1,
        customerId: custName ? custMap.get(custName)! : 0,
        employeeId: empName ? empMap.get(empName)! : null,
        serviceType: inferServiceType(serviceStr + " " + notes),
        status, priority: "medium",
        scheduledDate, dueDate: scheduledDate,
        revenue, quantity: 1,
        notes: notes || null,
        certificationRequired: "any",
      });

      if (revenue > 0 && status === "completed") {
        invoices.push({
          invoiceNumber: `CSV-${Date.now()}-${jobs.length}`,
          customerId: custName ? custMap.get(custName)! : 0,
          jobId: null,
          techId: empName ? empMap.get(empName)! : null,
          lineItems: [{ service: serviceStr || "Service", quantity: 1, rate: revenue, total: revenue }],
          totalAmount: revenue,
          status: "sent",
          generatedAt: scheduledDate
            ? new Date(scheduledDate + "T12:00:00").toISOString()
            : new Date().toISOString(),
        });
      }
    }

    const data: ParsedData = {};
    if (employees.length) data.employees = employees;
    if (customers.length) data.customers = customers;
    if (jobs.length) data.jobs = jobs;
    if (invoices.length) data.invoices = invoices;

    return { data, entityType: "jobs", rowCount: jobs.length, detectedColumns: rawHeaders };
  }

  return null;
}

type FileFormat = "json" | "sf-html" | "csv";

function detectFormat(filename: string, text: string): FileFormat {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "json") return "json";
  if (ext === "html" || ext === "htm") return "sf-html";
  if (ext === "csv") return "csv";
  if (text.trimStart().startsWith("{") || text.trimStart().startsWith("[")) return "json";
  if (text.includes("rateTable") || text.includes("customerName") || text.includes("servicefusion")) return "sf-html";
  return "csv";
}

// ─── Confirm Dialog ───────────────────────────────────────────────────────────

function ConfirmDialog({
  open, title, description, confirmLabel, danger, onConfirm, onCancel,
}: {
  open: boolean; title: string; description: string;
  confirmLabel: string; danger?: boolean;
  onConfirm: () => void; onCancel: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={o => !o && onCancel()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className={`flex items-center gap-2 ${danger ? "text-destructive" : ""}`}>
            {danger ? <AlertTriangle className="size-5" /> : <Info className="size-5" />}
            {title}
          </DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onCancel}>Cancel</Button>
          <Button variant={danger ? "destructive" : "default"} onClick={onConfirm}>{confirmLabel}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Demo Data Tab ────────────────────────────────────────────────────────────

function clearLocalStorage() {
  const keys = Object.keys(localStorage).filter(k => k.startsWith("tfpro_"));
  keys.forEach(k => localStorage.removeItem(k));
}

function resetLicenseSeed() {
  Object.keys(localStorage)
    .filter(k => k.startsWith("tfpro_licenses_seeded"))
    .forEach(k => localStorage.removeItem(k));
}

function DemoDataTab() {
  const [seeding,  setSeeding]  = useState(false);
  const [clearing, setClearing] = useState(false);
  const [clearStep, setClearStep] = useState<0 | 1 | 2>(0);
  const [lastSeed, setLastSeed] = useState<string[] | null>(null);

  async function handleSeed() {
    setSeeding(true);
    try {
      const result = await adminSeedDemo();
      resetLicenseSeed();
      setLastSeed([
        ...result.seeded.employees,
        ...result.seeded.customers,
        `${result.seeded.jobs} jobs`,
        `${result.seeded.invoices} invoices`,
        `${result.seeded.locations} locations`,
      ]);
      toast.success("Demo data loaded! All pages are now populated.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to seed demo data");
    } finally {
      setSeeding(false);
    }
  }

  async function handleClearAll() {
    setClearStep(0);
    setClearing(true);
    try {
      await adminClearAll();
      clearLocalStorage();
      setLastSeed(null);
      toast.success("All data cleared. The slate is clean — ready for real data.");
    } catch {
      toast.error("Failed to clear data");
    } finally {
      setClearing(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-blue-500/30 bg-blue-500/5 p-4 text-sm text-blue-700 dark:text-blue-300 flex gap-3">
        <Info className="size-4 shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold mb-1">Training Mode</p>
          <p>Load sample employees, customers, jobs, and invoices to explore all features before entering real data. When ready, use "Clear All Data" to start fresh.</p>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Play className="size-4 text-emerald-600" /> Load Demo Data
          </CardTitle>
          <CardDescription>
            Adds 3 employees, 3 customers (with 3 locations each), 6 jobs, and 3 invoices to populate dashboards, analytics, and P&L views.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { icon: Users, label: "Employees", desc: "Ernest McKinley (tech), Tyler Beaumont (supervisor), Ephraim Osei (tech)" },
              { icon: Building2, label: "Customers", desc: "Harbor View Condominiums, Riverside Elementary, Gold Coast Restaurant Group" },
              { icon: Briefcase, label: "Jobs & Invoices", desc: "6 jobs (3 completed, 3 pending) + 3 invoices across all customers" },
            ].map(({ icon: Icon, label, desc }) => (
              <div key={label} className="rounded-lg border bg-muted/30 p-3">
                <div className="flex items-center gap-2 mb-1">
                  <Icon className="size-3.5 text-primary" />
                  <span className="text-xs font-semibold">{label}</span>
                </div>
                <p className="text-[11px] text-muted-foreground">{desc}</p>
              </div>
            ))}
          </div>

          {lastSeed && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3">
              <div className="flex items-center gap-2 mb-2 text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="size-4" />
                <span className="text-xs font-semibold">Demo data loaded</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {lastSeed.map(s => (
                  <Badge key={s} variant="secondary" className="text-[10px]">{s}</Badge>
                ))}
              </div>
            </div>
          )}

          <Button onClick={handleSeed} disabled={seeding} className="gap-2">
            {seeding ? <RefreshCw className="size-4 animate-spin" /> : <Play className="size-4" />}
            {seeding ? "Loading…" : "Load Demo Data"}
          </Button>
        </CardContent>
      </Card>

      <Card className="border-destructive/30">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2 text-destructive">
            <Trash2 className="size-4" /> Clear All Data
          </CardTitle>
          <CardDescription>
            Permanently removes all employees, customers, jobs, invoices, and related records. This cannot be undone.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="destructive" onClick={() => setClearStep(1)} disabled={clearing} className="gap-2">
            {clearing ? <RefreshCw className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
            {clearing ? "Clearing…" : "Clear All Data"}
          </Button>
        </CardContent>
      </Card>

      <ConfirmDialog open={clearStep === 1} title="Clear All Data?" danger
        description="This will permanently delete ALL employees, customers, jobs, invoices, and related records from the database, AND clear all locally cached data. This cannot be undone."
        confirmLabel="Yes, I want to clear everything"
        onConfirm={() => setClearStep(2)} onCancel={() => setClearStep(0)} />

      <ConfirmDialog open={clearStep === 2} title="Final Warning — Are You Absolutely Sure?" danger
        description="You are about to permanently erase all data. There is no undo, no backup, and no recovery. Click 'Delete Everything' only if you are 100% certain."
        confirmLabel="Delete Everything"
        onConfirm={handleClearAll} onCancel={() => setClearStep(0)} />
    </div>
  );
}

// ─── Export Tab ───────────────────────────────────────────────────────────────

function ExportTab() {
  const [exporting, setExporting] = useState(false);
  const [data, setData] = useState<AdminExportData | null>(null);

  async function fetchExport() {
    setExporting(true);
    try {
      const result = await adminExport();
      setData(result);
      return result;
    } catch {
      toast.error("Export failed");
      return null;
    } finally {
      setExporting(false);
    }
  }

  async function exportAll() {
    const result = await fetchExport();
    if (!result) return;
    downloadJson(result, `techforce-export-${new Date().toISOString().slice(0, 10)}.json`);
    toast.success("Full export downloaded");
  }

  async function exportEntity(key: keyof AdminExportData["data"], filename: string) {
    let source = data;
    if (!source) {
      setExporting(true);
      try { source = await adminExport(); setData(source); }
      catch { toast.error("Export failed"); setExporting(false); return; }
      finally { setExporting(false); }
    }
    const rows = source.data[key] as unknown as Record<string, unknown>[];
    if (!rows?.length) { toast("No data to export for this entity"); return; }
    downloadCsv(rows, filename);
    toast.success(`${filename} downloaded`);
  }

  const entities: { key: keyof AdminExportData["data"]; label: string; icon: React.ComponentType<{ className?: string }>; filename: string }[] = [
    { key: "employees",          label: "Employees",           icon: Users,      filename: "employees.csv" },
    { key: "customers",          label: "Customers",           icon: Building2,  filename: "customers.csv" },
    { key: "customerLocations",  label: "Customer Locations",  icon: Building2,  filename: "customer-locations.csv" },
    { key: "jobs",               label: "Jobs",                icon: Briefcase,  filename: "jobs.csv" },
    { key: "openJobs",           label: "Open Jobs",           icon: Briefcase,  filename: "open-jobs.csv" },
    { key: "invoices",           label: "Invoices",            icon: FileText,   filename: "invoices.csv" },
    { key: "recurringSchedules", label: "Recurring Schedules", icon: RefreshCw,  filename: "recurring-schedules.csv" },
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <FileJson className="size-4 text-blue-600" /> Full System Export
          </CardTitle>
          <CardDescription>
            Downloads a single JSON file with all employees, customers, locations, jobs, invoices, and schedules. Use this for backups or migration.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {data && (
            <div className="rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">Snapshot ready — </span>
              {Object.entries(data.data).map(([k, v]) => `${fmt(v.length)} ${k}`).join(" · ")}
            </div>
          )}
          <Button onClick={exportAll} disabled={exporting} className="gap-2">
            {exporting ? <RefreshCw className="size-4 animate-spin" /> : <Download className="size-4" />}
            {exporting ? "Preparing…" : "Export All (JSON)"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Download className="size-4 text-emerald-600" /> Export by Type (CSV)
          </CardTitle>
          <CardDescription>Download individual CSV files for each data type, compatible with Excel and Google Sheets.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {entities.map(({ key, label, icon: Icon, filename }) => (
              <button key={key} onClick={() => exportEntity(key, filename)} disabled={exporting}
                className="flex items-center gap-2.5 rounded-lg border bg-muted/20 hover:bg-muted/50 px-3 py-2.5 text-left transition-colors disabled:opacity-50"
              >
                <Icon className="size-3.5 text-primary shrink-0" />
                <div>
                  <div className="text-xs font-semibold">{label}</div>
                  <div className="text-[10px] text-muted-foreground">{filename}</div>
                </div>
                <Download className="size-3 text-muted-foreground ml-auto shrink-0" />
              </button>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Import Tab ───────────────────────────────────────────────────────────────

const FORMAT_INFO = {
  json: {
    label: "TechForce JSON",
    icon: FileJson,
    accept: ".json",
    color: "text-blue-600",
    description: "Full system export from this app. All entities restored with ID remapping.",
  },
  "sf-html": {
    label: "ServiceFusion Report",
    icon: FileCode2,
    accept: ".html,.htm",
    color: "text-orange-600",
    description: "\"Sales Revenue By Tech\" HTML export from ServiceFusion. Extracts jobs, customers, and invoices per tech.",
  },
  csv: {
    label: "Spreadsheet (CSV)",
    icon: TableProperties,
    accept: ".csv",
    color: "text-emerald-600",
    description: "Employees, customers, or jobs CSV. Columns are auto-detected from headers.",
  },
} as const;

function ImportTab() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [selectedFormat, setSelectedFormat] = useState<FileFormat>("json");
  const [parsed,         setParsed]         = useState<ParsedData | null>(null);
  const [sfResult,       setSfResult]       = useState<SFParseResult | null>(null);
  const [csvResult,      setCsvResult]      = useState<CsvParseResult | null>(null);
  const [filename,       setFilename]       = useState<string | null>(null);
  const [clearFirst,     setClearFirst]     = useState(false);
  const [importing,      setImporting]      = useState(false);
  const [confirmImport,  setConfirmImport]  = useState(false);
  const [error,          setError]          = useState<string | null>(null);

  function resetFile() {
    setParsed(null); setSfResult(null); setCsvResult(null);
    setFilename(null); setError(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  function handleFormatChange(fmt: FileFormat) {
    setSelectedFormat(fmt);
    resetFile();
  }

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFilename(file.name);
    setError(null);
    setParsed(null); setSfResult(null); setCsvResult(null);

    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const text = ev.target?.result as string;
        const detected = detectFormat(file.name, text);

        if (detected === "json") {
          const json = JSON.parse(text);
          const data = json.data ?? json;
          if (typeof data !== "object") throw new Error("Invalid format");
          setParsed(data as ParsedData);
        } else if (detected === "sf-html") {
          const result = parseSFHtmlReport(text);
          if (!result) throw new Error("Could not find job data in this file. Make sure it is a ServiceFusion 'Sales Revenue By Tech' report.");
          setSfResult(result);
          setParsed(result.data);
        } else if (detected === "csv") {
          const result = parseCsvFile(text);
          if (!result || !Object.keys(result.data).length) throw new Error("No recognisable data found. Check that your CSV has headers and data rows.");
          setCsvResult(result);
          setParsed(result.data);
        } else {
          throw new Error("Unrecognised file format. Please upload a .json, .html, or .csv file.");
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not parse file.");
      }
    };
    reader.readAsText(file);
  }

  async function handleImport() {
    if (!parsed) return;
    setConfirmImport(false);
    setImporting(true);
    try {
      const result = await adminImport(parsed as Record<string, unknown[]>, clearFirst);
      const summary = Object.entries(result.imported).map(([k, v]) => `${v} ${k}`).join(", ");
      toast.success(`Import complete: ${summary || "no records"}`);
      resetFile();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Import failed");
    } finally {
      setImporting(false);
    }
  }

  const entityCounts = parsed
    ? Object.entries(parsed).filter(([, v]) => Array.isArray(v) && v.length > 0)
    : [];

  const acceptAttr = FORMAT_INFO[selectedFormat].accept;

  return (
    <div className="space-y-6">
      {/* Format selector */}
      <div className="grid gap-2 sm:grid-cols-3">
        {(Object.entries(FORMAT_INFO) as [FileFormat, typeof FORMAT_INFO[FileFormat]][]).map(([key, info]) => {
          const Icon = info.icon;
          const active = selectedFormat === key;
          return (
            <button key={key} onClick={() => handleFormatChange(key)}
              className={`rounded-lg border p-3 text-left transition-all ${active ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted/40"}`}
            >
              <div className="flex items-center gap-2 mb-1">
                <Icon className={`size-4 ${info.color}`} />
                <span className="text-xs font-semibold">{info.label}</span>
                {active && <ChevronRight className="size-3 text-primary ml-auto" />}
              </div>
              <p className="text-[10px] text-muted-foreground">{info.description}</p>
            </button>
          );
        })}
      </div>

      {/* Drop zone */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Upload className="size-4 text-primary" /> Upload {FORMAT_INFO[selectedFormat].label}
          </CardTitle>
          <CardDescription>
            {selectedFormat === "sf-html" && "Export from ServiceFusion: Reports → Sales Revenue → By Tech → Save as HTML."}
            {selectedFormat === "csv" && "Supports employees, customers, or jobs. Column headers are auto-detected."}
            {selectedFormat === "json" && "Upload a JSON file previously exported from TechForce Pro."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div
            className="border-2 border-dashed rounded-lg p-8 text-center cursor-pointer hover:border-primary/50 hover:bg-muted/30 transition-colors"
            onClick={() => fileRef.current?.click()}
          >
            {(() => {
              const Icon = FORMAT_INFO[selectedFormat].icon;
              return <Icon className={`size-8 mx-auto mb-2 opacity-40 ${FORMAT_INFO[selectedFormat].color}`} />;
            })()}
            <p className="text-sm font-medium">{filename ?? `Click to select a ${FORMAT_INFO[selectedFormat].accept.split(",").join(" / ")} file`}</p>
            <p className="text-xs text-muted-foreground mt-1">or drag and drop</p>
            <input ref={fileRef} type="file" accept={acceptAttr} className="hidden" onChange={handleFile} />
          </div>

          {error && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive flex gap-2">
              <AlertTriangle className="size-4 shrink-0 mt-0.5" /> {error}
            </div>
          )}

          {/* SF-specific rich preview */}
          {sfResult && (
            <div className="rounded-lg border border-orange-500/30 bg-orange-500/5 p-4 space-y-3">
              <div className="flex items-center gap-2 text-orange-700 dark:text-orange-400">
                <CheckCircle2 className="size-4" />
                <span className="text-sm font-semibold">ServiceFusion report parsed</span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 text-xs">
                <div className="rounded-md bg-background/60 p-2">
                  <div className="text-[10px] text-muted-foreground uppercase tracking-wide mb-0.5">Technician{sfResult.techNames.length > 1 ? "s" : ""}</div>
                  <div className="font-semibold">{sfResult.techNames.join(", ")}</div>
                </div>
                <div className="rounded-md bg-background/60 p-2">
                  <div className="text-[10px] text-muted-foreground uppercase tracking-wide mb-0.5">Date Range</div>
                  <div className="font-semibold">{sfResult.dateRange || "—"}</div>
                </div>
                <div className="rounded-md bg-background/60 p-2">
                  <div className="text-[10px] text-muted-foreground uppercase tracking-wide mb-0.5">Jobs Found</div>
                  <div className="font-semibold">{fmt(sfResult.totalJobs)}</div>
                </div>
                <div className="rounded-md bg-background/60 p-2">
                  <div className="text-[10px] text-muted-foreground uppercase tracking-wide mb-0.5">Total Revenue</div>
                  <div className="font-semibold text-emerald-700">{fmtCurrency(sfResult.totalRevenue)}</div>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {entityCounts.map(([k, v]) => (
                  <Badge key={k} variant="secondary" className="text-[10px]">
                    {fmt((v as unknown[]).length)} {k}
                  </Badge>
                ))}
              </div>
              <p className="text-[10px] text-muted-foreground">
                Each tech will be created as a new employee (you can update salary/role after import).
                Invoices are backdated to job dates so payroll period filters work correctly.
              </p>
            </div>
          )}

          {/* CSV-specific preview */}
          {csvResult && !sfResult && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-3">
              <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="size-4" />
                <span className="text-sm font-semibold">CSV parsed — detected: {csvResult.entityType}</span>
              </div>
              <div className="text-xs space-y-1">
                <div><span className="text-muted-foreground">Columns found:</span> {csvResult.detectedColumns.join(", ")}</div>
                <div><span className="text-muted-foreground">Rows to import:</span> <span className="font-semibold">{fmt(csvResult.rowCount)}</span></div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {entityCounts.map(([k, v]) => (
                  <Badge key={k} variant="secondary" className="text-[10px]">
                    {fmt((v as unknown[]).length)} {k}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* JSON-format preview */}
          {parsed && !sfResult && !csvResult && entityCounts.length > 0 && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 space-y-2">
              <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="size-4" />
                <span className="text-xs font-semibold">File parsed — ready to import</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {entityCounts.map(([k, v]) => (
                  <Badge key={k} variant="secondary" className="text-[10px]">
                    {fmt((v as unknown[]).length)} {k}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {parsed && (
            <div className="flex items-center gap-2">
              <Checkbox id="clearFirst" checked={clearFirst} onCheckedChange={v => setClearFirst(v === true)} />
              <Label htmlFor="clearFirst" className="text-sm cursor-pointer">
                Clear all existing data before importing
              </Label>
            </div>
          )}

          {parsed && entityCounts.length > 0 && (
            <Button onClick={() => setConfirmImport(true)} disabled={importing} className="gap-2">
              {importing ? <RefreshCw className="size-4 animate-spin" /> : <Upload className="size-4" />}
              {importing ? "Importing…" : "Import Data"}
            </Button>
          )}
        </CardContent>
      </Card>

      {/* CSV format guide */}
      {selectedFormat === "csv" && !parsed && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Info className="size-3.5 text-muted-foreground" /> Supported CSV Columns
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs text-muted-foreground">
            {[
              { label: "Employees", cols: "Name, Role, Salary, Billable Rate, ZIP, Phone, Email" },
              { label: "Customers", cols: "Name, Address, Contact Name, Phone, Email, Facility Type" },
              { label: "Jobs", cols: "Date, Customer, Tech/Employee, Service, Revenue/Total, Status, Notes" },
            ].map(({ label, cols }) => (
              <div key={label}>
                <span className="font-semibold text-foreground">{label}:</span> {cols}
              </div>
            ))}
            <p className="text-[10px]">Column names are flexible — the system looks for keywords in the header row. Status values like "Invoiced", "Job Closed", or "Completed" are mapped to completed jobs.</p>
          </CardContent>
        </Card>
      )}

      <ConfirmDialog
        open={confirmImport}
        title="Confirm Import"
        description={`This will import ${entityCounts.map(([k, v]) => `${fmt((v as unknown[]).length)} ${k}`).join(", ")}${clearFirst ? " and CLEAR all existing data first" : ""}.`}
        confirmLabel={clearFirst ? "Clear & Import" : "Import"}
        danger={clearFirst}
        onConfirm={handleImport}
        onCancel={() => setConfirmImport(false)}
      />
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export function DataManagementPage() {
  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
          <Database className="size-6 text-primary shrink-0" />
          Data Management
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Import from ServiceFusion or CSV, export backups, and manage demo data.
        </p>
      </div>

      <Tabs defaultValue="import">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="demo" className="gap-1.5">
            <Package className="size-3.5" /> Demo Data
          </TabsTrigger>
          <TabsTrigger value="export" className="gap-1.5">
            <Download className="size-3.5" /> Export
          </TabsTrigger>
          <TabsTrigger value="import" className="gap-1.5">
            <Upload className="size-3.5" /> Import
          </TabsTrigger>
        </TabsList>

        <TabsContent value="demo" className="mt-6"><DemoDataTab /></TabsContent>
        <TabsContent value="export" className="mt-6"><ExportTab /></TabsContent>
        <TabsContent value="import" className="mt-6"><ImportTab /></TabsContent>
      </Tabs>
    </div>
  );
}
