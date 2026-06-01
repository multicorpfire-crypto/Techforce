import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";

export const seedDemo = mutation({
  args: {},
  handler: async (ctx) => {
    // Employees
    const ernestId = await ctx.db.insert("employees", {
      name: "Ernest McKinley", role: "extinguisher_tech",
      salary: 52000, billableRate: 850, homeZip: "21045",
      certifications: ["extinguisher", "exit_lights"],
      allowedShopDays: 5, shopDaysUsedYtd: 2,
      allowedTrainingDays: 3, trainingDaysUsedYtd: 1,
      utilizationPct: 87.5, isActive: true,
    });
    const tylerId = await ctx.db.insert("employees", {
      name: "Tyler Beaumont", role: "suppression_lead",
      salary: 72000, billableRate: 1200, homeZip: "21046",
      certifications: ["suppression", "extinguisher", "sprinkler"],
      allowedShopDays: 2, shopDaysUsedYtd: 1,
      allowedTrainingDays: 3, trainingDaysUsedYtd: 0,
      utilizationPct: 94.2, isActive: true,
    });
    const ephraimId = await ctx.db.insert("employees", {
      name: "Ephraim Osei", role: "sprinkler_tech",
      salary: 61000, billableRate: 950, homeZip: "21229",
      certifications: ["sprinkler", "standpipe"],
      allowedShopDays: 3, shopDaysUsedYtd: 0,
      allowedTrainingDays: 3, trainingDaysUsedYtd: 2,
      utilizationPct: 91.0, isActive: true,
    });

    // Customers
    const harborId = await ctx.db.insert("customers", {
      name: "Harbor View Condominiums", facilityType: "condo",
      address: "2100 Boston St, Baltimore, MD 21231",
      contactName: "Patricia Nguyen", contactPhone: "(410) 555-0101",
      contactEmail: "pnguyen@harborview.com",
      inspectionFrequency: "annual", isActive: true,
    });
    const riversideId = await ctx.db.insert("customers", {
      name: "Riverside Elementary School", facilityType: "school",
      address: "5500 Harpers Farm Rd, Columbia, MD 21044",
      contactName: "David Thornton", contactPhone: "(410) 555-0202",
      contactEmail: "dthornton@hcpss.org",
      inspectionFrequency: "semi-annual", isActive: true,
    });
    const goldCoastId = await ctx.db.insert("customers", {
      name: "Gold Coast Restaurant Group", facilityType: "restaurant",
      address: "8800 Stanford Blvd, Columbia, MD 21045",
      contactName: "Marco Bellini", contactPhone: "(410) 555-0303",
      contactEmail: "marco@goldcoastrg.com",
      inspectionFrequency: "semi-annual", isActive: true,
    });

    // Locations
    await ctx.db.insert("customerLocations", { customerId: harborId, name: "Tower A — Main", address: "2100 Boston St, Tower A, Baltimore, MD 21231", contactName: "Patricia Nguyen", contactPhone: "(410) 555-0101", isPrimary: true });
    await ctx.db.insert("customerLocations", { customerId: harborId, name: "Tower B", address: "2102 Boston St, Tower B, Baltimore, MD 21231", isPrimary: false });
    await ctx.db.insert("customerLocations", { customerId: harborId, name: "Parking Garage", address: "2104 Boston St, Garage, Baltimore, MD 21231", isPrimary: false });
    await ctx.db.insert("customerLocations", { customerId: riversideId, name: "Main Building", address: "5500 Harpers Farm Rd, Columbia, MD 21044", contactName: "David Thornton", contactPhone: "(410) 555-0202", isPrimary: true });
    await ctx.db.insert("customerLocations", { customerId: riversideId, name: "Gymnasium", address: "5500 Harpers Farm Rd, Gym Annex, Columbia, MD 21044", isPrimary: false });
    await ctx.db.insert("customerLocations", { customerId: riversideId, name: "Portable Classrooms", address: "5500 Harpers Farm Rd, South Lot, Columbia, MD 21044", isPrimary: false });
    await ctx.db.insert("customerLocations", { customerId: goldCoastId, name: "Columbia Location", address: "8800 Stanford Blvd, Columbia, MD 21045", contactName: "Marco Bellini", contactPhone: "(410) 555-0303", isPrimary: true });
    await ctx.db.insert("customerLocations", { customerId: goldCoastId, name: "Ellicott City", address: "3290 Pine Orchard Ln, Ellicott City, MD 21042", isPrimary: false });
    await ctx.db.insert("customerLocations", { customerId: goldCoastId, name: "Towson", address: "1238 Putty Hill Ave, Towson, MD 21286", isPrimary: false });

    const past = (d: number) => { const dt = new Date(); dt.setDate(dt.getDate() - d); return dt.toISOString().slice(0, 10); };
    const future = (d: number) => { const dt = new Date(); dt.setDate(dt.getDate() + d); return dt.toISOString().slice(0, 10); };

    const job1Id = await ctx.db.insert("jobs", { customerId: goldCoastId, employeeId: tylerId, serviceType: "hood_suppression", status: "completed", priority: "high", scheduledDate: past(2), dueDate: past(2), revenue: 1400, quantity: 1, certificationRequired: "suppression", notes: "Annual hood suppression — Columbia", requiresFollowUp: false, followUpConfirmed: false });
    const job2Id = await ctx.db.insert("jobs", { customerId: harborId, employeeId: ernestId, serviceType: "extinguisher_inspection", status: "completed", priority: "medium", scheduledDate: past(1), dueDate: past(1), revenue: 780, quantity: 26, certificationRequired: "extinguisher", notes: "Tower A & B", requiresFollowUp: false, followUpConfirmed: false });
    const job3Id = await ctx.db.insert("jobs", { customerId: riversideId, employeeId: ephraimId, serviceType: "sprinkler_test", status: "completed", priority: "medium", scheduledDate: past(3), dueDate: past(3), revenue: 1100, quantity: 1, certificationRequired: "sprinkler", requiresFollowUp: false, followUpConfirmed: false });
    await ctx.db.insert("jobs", { customerId: goldCoastId, employeeId: tylerId, serviceType: "hood_suppression", status: "pending", priority: "high", scheduledDate: future(1), dueDate: future(1), revenue: 1400, quantity: 1, certificationRequired: "suppression", notes: "Towson location", requiresFollowUp: false, followUpConfirmed: false });
    await ctx.db.insert("jobs", { customerId: harborId, employeeId: ernestId, serviceType: "exit_light_check", status: "pending", priority: "low", scheduledDate: future(2), dueDate: future(2), revenue: 420, quantity: 42, certificationRequired: "any", requiresFollowUp: false, followUpConfirmed: false });
    await ctx.db.insert("jobs", { customerId: riversideId, employeeId: ephraimId, serviceType: "extinguisher_inspection", status: "pending", priority: "medium", scheduledDate: future(3), dueDate: future(3), revenue: 560, quantity: 28, certificationRequired: "extinguisher", requiresFollowUp: false, followUpConfirmed: false });

    // Invoices
    await ctx.db.insert("invoices", { invoiceNumber: "INV-DEMO-0001", customerId: goldCoastId, jobId: job1Id, techId: tylerId, lineItems: [{ service: "Hood Suppression Annual", quantity: 1, rate: 1400, total: 1400 }], totalAmount: 1400, status: "sent" });
    await ctx.db.insert("invoices", { invoiceNumber: "INV-DEMO-0002", customerId: harborId, jobId: job2Id, techId: ernestId, lineItems: [{ service: "Extinguisher Annual", quantity: 26, rate: 30, total: 780 }], totalAmount: 780, status: "paid" });
    await ctx.db.insert("invoices", { invoiceNumber: "INV-DEMO-0003", customerId: riversideId, jobId: job3Id, techId: ephraimId, lineItems: [{ service: "Sprinkler Test", quantity: 1, rate: 850, total: 850 }, { service: "Sprinkler Gym", quantity: 1, rate: 250, total: 250 }], totalAmount: 1100, status: "draft" });

    // Vans
    await ctx.db.insert("vans", { name: "Van 1", licensePlate: "MC-001", make: "Ford", model: "Transit", year: 2022, color: "White", assignedEmployeeId: ernestId, gpsTrackerId: "GPS-001", gpsTrackerSerial: "SN-001", gpsTrackerModel: "Samsara VG34", gpsTrackerInstalledAt: Date.now(), lat: 39.2037, lng: -76.861, speed: 0, heading: 0, status: "active" });
    await ctx.db.insert("vans", { name: "Van 2", licensePlate: "MC-002", make: "Ford", model: "Transit", year: 2021, color: "White", assignedEmployeeId: tylerId, gpsTrackerId: "GPS-002", gpsTrackerSerial: "SN-002", gpsTrackerModel: "Samsara VG34", gpsTrackerInstalledAt: Date.now(), lat: 39.215, lng: -76.875, speed: 0, heading: 0, status: "active" });
    await ctx.db.insert("vans", { name: "Van 3", licensePlate: "MC-003", make: "Mercedes", model: "Sprinter", year: 2023, color: "White", assignedEmployeeId: ephraimId, gpsTrackerId: "GPS-003", gpsTrackerSerial: "SN-003", gpsTrackerModel: "Samsara VG34", gpsTrackerInstalledAt: Date.now(), lat: 39.195, lng: -76.848, speed: 0, heading: 0, status: "active" });
    await ctx.db.insert("vans", { name: "Van 4", licensePlate: "MC-004", make: "Ford", model: "Transit", year: 2020, color: "Silver", speed: 0, heading: 0, status: "active" });

    return { success: true, seeded: { employees: 3, customers: 3, locations: 9, jobs: 6, invoices: 3, vans: 4 } };
  },
});

export const clearAll = mutation({
  args: {},
  handler: async (ctx) => {
    const tables = ["invoices", "jobs", "openJobs", "customerPricing", "customerLocations", "customers", "employees", "recurringSchedules", "timeOffRequests", "vans", "appointments", "tasks", "serviceRequests", "messages", "conversations"] as const;
    for (const table of tables) {
      const rows = await ctx.db.query(table as any).collect();
      for (const row of rows) await ctx.db.delete(row._id);
    }
    return { success: true };
  },
});

export const exportAll = query({
  args: {},
  handler: async (ctx) => {
    const [employees, customers, customerLocations, jobs, openJobs, invoices, recurringSchedules, vans, timeOffRequests, serviceRequests] = await Promise.all([
      ctx.db.query("employees").collect(),
      ctx.db.query("customers").collect(),
      ctx.db.query("customerLocations").collect(),
      ctx.db.query("jobs").collect(),
      ctx.db.query("openJobs").collect(),
      ctx.db.query("invoices").collect(),
      ctx.db.query("recurringSchedules").collect(),
      ctx.db.query("vans").collect(),
      ctx.db.query("timeOffRequests").collect(),
      ctx.db.query("serviceRequests").collect(),
    ]);
    const exportId = `tf-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    return {
      exportId,
      exportedAt: new Date().toISOString(),
      version: "2.1-convex",
      data: { employees, customers, customerLocations, jobs, openJobs, invoices, recurringSchedules, vans, timeOffRequests, serviceRequests },
    };
  },
});

const normalizeKey = (k: string) => k.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Converts common date formats to YYYY-MM-DD. Returns undefined if unparseable. */
function normDateStr(v: any): string | undefined {
  if (v === undefined || v === null || v === "") return undefined;
  const s = String(v).trim();
  if (!s) return undefined;
  // Already YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  // MM/DD/YYYY or M/D/YYYY
  const mdy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (mdy) return `${mdy[3]}-${mdy[1].padStart(2, "0")}-${mdy[2].padStart(2, "0")}`;
  // DD-MM-YYYY or MM-DD-YYYY (ambiguous — treat as MM-DD-YYYY)
  const mdyDash = s.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  if (mdyDash) return `${mdyDash[3]}-${mdyDash[1].padStart(2, "0")}-${mdyDash[2].padStart(2, "0")}`;
  // ISO string with time (YYYY-MM-DDTHH:mm...)
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) return s.slice(0, 10);
  // Last resort: try JS Date parsing (locale-dependent, best-effort)
  try {
    const d = new Date(s);
    if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  } catch { /* ignore */ }
  return undefined;
}

function normRow(row: any): Record<string, any> {
  if (!row || typeof row !== "object") return {};
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(row)) out[normalizeKey(k)] = v;
  return out;
}

function pick(norm: Record<string, any>, ...aliases: string[]): any {
  for (const a of aliases) {
    const v = norm[normalizeKey(a)];
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return undefined;
}

const truthy = (v: any) =>
  v === true || v === 1 || v === "1" ||
  (typeof v === "string" && ["true", "yes", "y", "active"].includes(v.toLowerCase()));
const falsy = (v: any) =>
  v === false || v === 0 || v === "0" ||
  (typeof v === "string" && ["false", "no", "n", "inactive"].includes(v.toLowerCase()));

function parseArrayish(v: any): string[] {
  if (Array.isArray(v)) return v.map(String);
  if (typeof v === "string" && v.trim()) {
    return v.split(/[,;|]/).map(s => s.trim()).filter(Boolean);
  }
  return [];
}

function normalizeRole(v: any): string {
  const s = String(v ?? "").toLowerCase().trim();
  if (!s) return "extinguisher_tech";
  if (s.includes("manager") || s.includes("admin")) return "manager";
  if (s.includes("super")) return "supervisor";
  if (s.includes("sprink")) return "sprinkler_tech";
  if (s.includes("suppress")) return "suppression_tech";
  if (s.includes("helper") || s.includes("apprentice")) return "helper";
  if (s.includes("ext") || s.includes("fire ext") || s === "tech" || s === "technician") return "extinguisher_tech";
  return s.replace(/[\s-]+/g, "_");
}

// ── SF-specific normalization helpers ─────────────────────────────────────────

function mapSFJobStatus(s: string): string {
  switch ((s ?? "").toLowerCase().trim()) {
    case "scheduled": return "scheduled";
    case "completed": case "complete": case "done": case "invoiced": return "completed";
    case "in progress": case "inprogress": return "in_progress";
    case "cancelled": case "canceled": return "cancelled";
    default: return "pending";
  }
}

function mapSFPriority(s: string): string {
  switch ((s ?? "").toLowerCase().trim()) {
    case "high": case "urgent": return "high";
    case "low": return "low";
    case "emergency": case "critical": return "critical";
    default: return "medium";
  }
}

function mapSFInvoiceStatus(s: string): string {
  switch ((s ?? "").toLowerCase().trim()) {
    case "paid": case "paid in full": return "paid";
    case "partially paid": case "partial": return "sent";
    case "unpaid": case "outstanding": return "sent";
    case "voided": case "void": case "cancelled": case "canceled": return "void";
    case "draft": return "draft";
    default: return "draft";
  }
}

function mapSFEstimateStatus(s: string): string {
  switch ((s ?? "").toLowerCase().trim()) {
    case "accepted": case "approved": case "won": return "accepted";
    case "declined": case "rejected": case "lost": return "declined";
    case "expired": return "expired";
    default: return "pending";
  }
}

function mapSFServiceType(s: string): string {
  const lower = (s ?? "").toLowerCase();
  if (lower.includes("extinguisher") || (lower.includes("ext") && lower.includes("insp"))) return "extinguisher_inspection";
  if (lower.includes("sprinkler")) return "sprinkler_inspection";
  if (lower.includes("suppression") || lower.includes("hood suppression")) return "suppression_inspection";
  if (lower.includes("fire alarm") || lower.includes("alarm")) return "fire_alarm";
  if (lower.includes("backflow")) return "backflow_inspection";
  if (lower.includes("recharge")) return "recharging";
  if (lower.includes("6-year") || lower.includes("6 year") || lower.includes("six year")) return "six_year_maintenance";
  if (lower.includes("hydro")) return "hydrostatic_test";
  if (lower.includes("cabinet") || lower.includes("install")) return "installation";
  if (lower.includes("maintenance") || lower.includes("service")) return "maintenance";
  if (lower.includes("audit") || lower.includes("inspect")) return "inspection";
  if (!lower.trim()) return "extinguisher_inspection";
  return lower.replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, "").slice(0, 50) || "extinguisher_inspection";
}

function normalizeCerts(certs: string[]): string[] {
  return certs.map(c => {
    const lower = c.toLowerCase().trim();
    if (lower.includes("nicet") && (lower.includes("ii") || lower.includes("level 2"))) return "nicet_2";
    if (lower.includes("nicet") && (lower.includes("i") || lower.includes("level 1"))) return "nicet_1";
    if (lower.includes("icc") || lower.includes("fire inspector")) return "fire_inspector";
    if (lower.includes("backflow")) return "backflow";
    if (lower.includes("cdl")) return "cdl";
    if (lower.includes("osha 30")) return "osha_30";
    if (lower.includes("osha 10") || lower.includes("osha10")) return "osha_10";
    if (lower.includes("osha")) return "osha_10";
    if (lower.includes("sprinkler")) return "sprinkler";
    if (lower.includes("suppression")) return "suppression";
    if (lower.includes("extinguisher")) return "extinguisher";
    return c.trim();
  }).filter(Boolean);
}

export const importAll = mutation({
  args: {
    data: v.object({
      employees:          v.optional(v.array(v.any())),
      customers:          v.optional(v.array(v.any())),
      customerLocations:  v.optional(v.array(v.any())),
      jobs:               v.optional(v.array(v.any())),
      openJobs:           v.optional(v.array(v.any())),
      invoices:           v.optional(v.array(v.any())),
      vans:               v.optional(v.array(v.any())),
      timeOffRequests:    v.optional(v.array(v.any())),
      serviceRequests:    v.optional(v.array(v.any())),
      recurringSchedules: v.optional(v.array(v.any())),
      equipment:          v.optional(v.array(v.any())),
      estimates:          v.optional(v.array(v.any())),
      payments:           v.optional(v.array(v.any())),
      products:           v.optional(v.array(v.any())),
      services:           v.optional(v.array(v.any())),
    }),
    clearFirst:     v.optional(v.boolean()),
    organizationId: v.optional(v.id("organizations")),
  },
  handler: async (ctx, { data, clearFirst, organizationId }) => {
    if (clearFirst) {
      if (organizationId !== undefined) {
        // Org-scoped clear: only delete THIS org's records from tables that carry organizationId
        const orgTables = ["invoices", "jobs", "openJobs", "customers", "employees",
          "recurringSchedules", "timeOffRequests", "serviceRequests", "estimates"] as const;
        for (const table of orgTables) {
          const rows = await (ctx.db.query as any)(table).collect();
          for (const row of rows) {
            if ((row as any).organizationId === organizationId) await ctx.db.delete(row._id);
          }
        }
      } else {
        // Demo clear (no org): wipe everything
        const tables = ["invoices", "jobs", "openJobs", "customerPricing", "customerLocations",
          "customers", "employees", "recurringSchedules", "vans", "timeOffRequests",
          "serviceRequests", "equipment", "estimates", "products", "services"] as const;
        for (const table of tables) {
          const rows = await (ctx.db.query as any)(table).collect();
          for (const row of rows) await ctx.db.delete(row._id);
        }
      }
    }

    const counts: Record<string, number> = {};
    const empIdMap  = new Map<string, Id<"employees">>();  // key → convex id
    const custIdMap = new Map<string, Id<"customers">>();   // key → convex id
    const jobIdMap  = new Map<string, Id<"jobs">>();        // sf:JOB-XXXXX → convex id
    const invIdMap  = new Map<string, Id<"invoices">>();    // sf:INV-XXXXX → convex id
    const locMap    = new Map<string, { id: Id<"customerLocations">; name: string }>();  // `custId:normAddr` → loc

    // Pre-load existing records scoped to this org to avoid cross-org name collisions
    // Pre-load existing employees (by _id, name, sfTechnicianId)
    {
      const existing = await ctx.db.query("employees").collect();
      const scoped = organizationId !== undefined
        ? existing.filter(e => (e as any).organizationId === organizationId)
        : existing.filter(e => !(e as any).organizationId);
      for (const e of scoped) {
        empIdMap.set(String(e._id), e._id);
        empIdMap.set(`name:${e.name.trim().toLowerCase()}`, e._id);
        if ((e as any).sfTechnicianId) empIdMap.set(`sf:${(e as any).sfTechnicianId}`, e._id);
      }
    }
    // Pre-load existing customers (by _id, name, sfAccountNumber)
    {
      const existing = await ctx.db.query("customers").collect();
      const scoped = organizationId !== undefined
        ? existing.filter(c => (c as any).organizationId === organizationId)
        : existing.filter(c => !(c as any).organizationId);
      for (const c of scoped) {
        custIdMap.set(String(c._id), c._id);
        custIdMap.set(`name:${c.name.trim().toLowerCase()}`, c._id);
        if ((c as any).sfAccountNumber) custIdMap.set(`sf:${(c as any).sfAccountNumber}`, c._id);
      }
    }
    // Pre-load existing invoices by sfInvoiceNumber for payment updates
    {
      const existing = await ctx.db.query("invoices").collect();
      const scoped = organizationId !== undefined
        ? existing.filter(inv => (inv as any).organizationId === organizationId)
        : existing.filter(inv => !(inv as any).organizationId);
      for (const inv of scoped) {
        if ((inv as any).sfInvoiceNumber) invIdMap.set(`sf:${(inv as any).sfInvoiceNumber}`, inv._id);
      }
    }
    // Pre-load existing customerLocations for address matching
    {
      const existing = await ctx.db.query("customerLocations").collect();
      for (const loc of existing) {
        const norm = loc.address.toLowerCase().replace(/\s+/g, " ").trim();
        if (norm) locMap.set(`${loc.customerId}:${norm}`, { id: loc._id, name: loc.name });
      }
    }

    // ── EMPLOYEES (handles SF 09_Technicians.csv format) ─────────────────────
    if (data.employees?.length) {
      for (const raw of data.employees) {
        const e = normRow(raw);
        const sfTechId = String(pick(e, "sfTechnicianId", "technicianId", "techId", "employeeNumber") ?? "");
        const oldId    = String(pick(e, "_id", "id", "employeeId", "empId") ?? "");
        // SF: First Name + Last Name → combined name
        const firstName = String(pick(e, "firstName", "first", "fname") ?? "");
        const lastName  = String(pick(e, "lastName",  "last",  "lname") ?? "");
        const combined  = firstName && lastName ? `${firstName} ${lastName}`.trim() : firstName || lastName;
        const empName   = String((pick(e, "name", "fullName", "employeeName", "tech", "technician") ?? combined) || "Unknown");
        const nameKey = `name:${empName.trim().toLowerCase()}`;
        const sfKey   = sfTechId ? `sf:${sfTechId}` : "";

        const existing = empIdMap.get(oldId) ?? (sfKey ? empIdMap.get(sfKey) : undefined) ?? empIdMap.get(nameKey);
        if (existing) {
          if (oldId)  empIdMap.set(oldId,  existing);
          if (sfKey)  empIdMap.set(sfKey,  existing);
          empIdMap.set(nameKey, existing);
        } else {
          const activeRaw  = pick(e, "isActive", "active", "status");
          const hourlyRate = Number(pick(e, "hourlyRate", "hourly", "ratePerHour") ?? 0);
          const newId = await ctx.db.insert("employees", {
            name:     empName,
            role:     normalizeRole(pick(e, "role", "position", "title", "jobTitle", "type") ?? "technician"),
            salary:   Number(pick(e, "salary", "annualSalary", "pay", "wage", "compensation") ?? (hourlyRate > 0 ? Math.round(hourlyRate * 2080) : 50000)),
            billableRate: Number(pick(e, "billableRate", "billRate", "billing") ?? (hourlyRate > 0 ? Math.round(hourlyRate * 40) : 800)),
            homeZip:  String(pick(e, "homeZip", "zip", "zipCode", "postalCode") ?? "00000"),
            certifications: normalizeCerts(parseArrayish(pick(e, "certifications", "certs", "certification", "licenses"))),
            allowedShopDays:    Number(pick(e, "allowedShopDays", "shopDaysAllowed") ?? 5),
            shopDaysUsedYtd:    Number(pick(e, "shopDaysUsedYtd", "shopDaysUsed") ?? 0),
            allowedTrainingDays: Number(pick(e, "allowedTrainingDays", "trainingDaysAllowed") ?? 3),
            trainingDaysUsedYtd: Number(pick(e, "trainingDaysUsedYtd", "trainingDaysUsed") ?? 0),
            utilizationPct: Number(pick(e, "utilizationPct", "utilization", "util") ?? 0),
            isActive: falsy(activeRaw) ? false : true,
            sfTechnicianId: sfTechId || undefined,
            email:     (() => { const v = pick(e, "email", "emailAddress"); return v ? String(v) : undefined; })(),
            phone:     (() => { const v = pick(e, "phone", "phoneNumber", "mobile", "cell"); return v ? String(v) : undefined; })(),
            territory: (() => { const v = pick(e, "territory", "region", "area", "zone"); return v ? String(v) : undefined; })(),
            hireDate:  (() => { const v = pick(e, "hireDate", "startDate", "dateHired"); return v ? (normDateStr(v) ?? undefined) : undefined; })(),
            hourlyRate: hourlyRate || undefined,
            organizationId,
          });
          if (oldId) empIdMap.set(oldId, newId);
          if (sfKey) empIdMap.set(sfKey, newId);
          empIdMap.set(nameKey, newId);
        }
      }
      counts.employees = data.employees.length;
    }

    // ── CUSTOMERS (handles SF 01_Customer_List.csv format) ───────────────────
    if (data.customers?.length) {
      for (const raw of data.customers) {
        const c      = normRow(raw);
        const sfAcct = String(pick(c, "sfAccountNumber", "accountNumber", "accountNo", "acctNum", "customerNumber") ?? "");
        const oldId  = String(pick(c, "_id", "id", "customerId") ?? "");
        const cFirst = String(pick(c, "firstName", "first", "fname") ?? "");
        const cLast  = String(pick(c, "lastName", "last", "lname") ?? "");
        const custName = String(pick(c, "name", "customerName", "company", "companyName", "businessName", "client", "account") ?? "Unknown");
        const nameKey  = `name:${custName.trim().toLowerCase()}`;
        const sfKey    = sfAcct ? `sf:${sfAcct}` : "";

        const existing = (oldId ? custIdMap.get(oldId) : undefined) ?? (sfKey ? custIdMap.get(sfKey) : undefined) ?? custIdMap.get(nameKey);
        if (existing) {
          if (oldId) custIdMap.set(oldId, existing);
          if (sfKey) custIdMap.set(sfKey, existing);
          custIdMap.set(nameKey, existing);
        } else {
          const activeRaw = pick(c, "isActive", "active", "status");
          // SF Bill To fields → address
          const billTo1  = String(pick(c, "billTo1", "billingAddress1", "billAddress1") ?? "");
          const billTo2  = String(pick(c, "billTo2", "billingAddress2") ?? "");
          const billCity = String(pick(c, "billToCity", "billingCity") ?? "");
          const billSt   = String(pick(c, "billToState", "billingState") ?? "");
          const billZip  = String(pick(c, "billToZip", "billingZip") ?? "");
          const addrRaw  = String(pick(c, "address", "streetAddress", "street", "addr", "fullAddress") ?? "");
          const address  = addrRaw || [billTo1, billTo2, billCity, billSt, billZip].filter(Boolean).join(", ");
          // SF contact: firstName + lastName or contactName
          const combined = cFirst && cLast ? `${cFirst} ${cLast}` : cFirst || cLast;
          const contactName = String(pick(c, "contactName", "contact", "primaryContact") ?? combined);

          const newId = await ctx.db.insert("customers", {
            name:     custName,
            facilityType: String(pick(c, "facilityType", "type", "category", "industry") ?? "commercial"),
            address,
            contactName,
            contactPhone: String(pick(c, "contactPhone", "phoneNumber", "phone", "mobile", "telephone") ?? ""),
            contactEmail: (() => { const v = pick(c, "contactEmail", "email", "emailAddress"); return v ? String(v) : undefined; })(),
            inspectionFrequency: String(pick(c, "inspectionFrequency", "frequency", "interval") ?? "annual"),
            isActive: activeRaw !== undefined ? !falsy(activeRaw) : true,
            sfAccountNumber: sfAcct || undefined,
            paymentTerms: (() => { const v = pick(c, "paymentTerms", "terms", "net"); return v ? String(v) : undefined; })(),
            tags:         (() => { const v = pick(c, "customerTags", "tags", "labels"); return v ? String(v) : undefined; })(),
            creditRating: (() => { const v = pick(c, "creditRating", "credit", "rating"); return v ? String(v) : undefined; })(),
            notes:        (() => { const v = pick(c, "privateNotes", "notes", "comments"); return v ? String(v) : undefined; })(),
            organizationId,
          });
          if (oldId) custIdMap.set(oldId, newId);
          if (sfKey) custIdMap.set(sfKey, newId);
          custIdMap.set(nameKey, newId);
        }
      }
      counts.customers = data.customers.length;
    }

    // ── CUSTOMER LOCATIONS (handles SF 02_Service_Locations.csv) ─────────────
    if (data.customerLocations?.length) {
      for (const raw of data.customerLocations) {
        const l = normRow(raw);
        const sfAcct    = String(pick(l, "accountNumber", "sfAccountNumber", "acctNum") ?? "");
        const oldCustId = String(pick(l, "customerId", "custId") ?? "");
        const custName  = pick(l, "customerName", "customer", "company") as string | undefined;
        const newCustId: Id<"customers"> | undefined =
          (sfAcct ? custIdMap.get(`sf:${sfAcct}`) : undefined) ??
          (oldCustId ? custIdMap.get(oldCustId) : undefined) ??
          (custName ? custIdMap.get(`name:${String(custName).trim().toLowerCase()}`) : undefined);
        if (!newCustId) continue;

        const locInsertName = String(pick(l, "locationName", "name", "siteName", "location") ?? "Location");
        const locInsertAddr = String(pick(l, "address", "address1", "streetAddress", "addr") ?? "");
        const newLocId = await ctx.db.insert("customerLocations", {
          customerId:  newCustId as Id<"customers">,
          name:        locInsertName,
          address:     locInsertAddr,
          contactName: (() => { const v = pick(l, "contactName", "contact"); return v ? String(v) : undefined; })(),
          contactPhone:(() => { const v = pick(l, "contactPhone", "phone"); return v ? String(v) : undefined; })(),
          isPrimary:   truthy(pick(l, "isPrimary", "primary", "mainLocation")),
          sfLocationId:(() => { const v = pick(l, "locationId", "sfLocationId", "locId"); return v ? String(v) : undefined; })(),
          city:        (() => { const v = pick(l, "city"); return v ? String(v) : undefined; })(),
          state:       (() => { const v = pick(l, "state"); return v ? String(v) : undefined; })(),
          zipCode:     (() => { const v = pick(l, "zip", "zipCode", "postalCode"); return v ? String(v) : undefined; })(),
          contactEmail:(() => { const v = pick(l, "contactEmail", "email"); return v ? String(v) : undefined; })(),
          territory:   (() => { const v = pick(l, "territory", "region"); return v ? String(v) : undefined; })(),
          gateCode:    (() => { const v = pick(l, "gateCode", "gate", "accessCode"); return v ? String(v) : undefined; })(),
          taxRate:     (() => { const v = pick(l, "taxRate", "tax"); return v !== undefined && v !== "" ? Number(v) : undefined; })(),
          notes:       (() => { const v = pick(l, "notes", "comments"); return v ? String(v) : undefined; })(),
        });
        // Track in locMap so jobs can be linked to locations by address
        const locAddrNorm = locInsertAddr.toLowerCase().replace(/\s+/g, " ").trim();
        if (locAddrNorm) locMap.set(`${newCustId}:${locAddrNorm}`, { id: newLocId, name: locInsertName });
      }
      counts.customerLocations = data.customerLocations.length;
    }

    // ── JOBS (handles SF 06_Jobs.csv format) ─────────────────────────────────
    if (data.jobs?.length) {
      for (const raw of data.jobs) {
        const j = normRow(raw);
        const sfJobNum  = String(pick(j, "jobNumber", "sfJobNumber", "jobNo", "workOrder", "workOrderNumber") ?? "");
        const sfAcct    = String(pick(j, "accountNumber", "sfAccountNumber", "acctNum") ?? "");
        const sfTechId  = String(pick(j, "technicianId", "sfTechnicianId", "techId") ?? "");
        const oldCustId = String(pick(j, "customerId", "custId", "clientId") ?? "");
        const custName  = pick(j, "customerName", "customer", "client", "company", "account") as string | undefined;
        const custKey   = custName ? `name:${String(custName).trim().toLowerCase()}` : "";

        let newCustId: Id<"customers"> | undefined =
          (sfAcct ? custIdMap.get(`sf:${sfAcct}`) : undefined) ??
          (oldCustId ? custIdMap.get(oldCustId) : undefined) ??
          (custKey ? custIdMap.get(custKey) : undefined);
        if (!newCustId && custName) {
          newCustId = await ctx.db.insert("customers", {
            name: String(custName), facilityType: "commercial", address: "",
            contactName: "", contactPhone: "", inspectionFrequency: "annual", isActive: true,
            organizationId,
          });
          custIdMap.set(custKey, newCustId);
          if (sfAcct) custIdMap.set(`sf:${sfAcct}`, newCustId);
          if (oldCustId) custIdMap.set(oldCustId, newCustId);
        }
        if (!newCustId) continue;

        // Resolve technician: SF Technician ID first, then name, then generic empId
        const techName    = pick(j, "technician", "technicianName", "techName", "assignedTo", "employeeName") as string | undefined;
        const techNameKey = techName ? `name:${String(techName).trim().toLowerCase()}` : "";
        const oldEmpId    = String(pick(j, "employeeId", "empId") ?? "");
        let newEmpId: Id<"employees"> | undefined =
          (sfTechId ? empIdMap.get(`sf:${sfTechId}`) : undefined) ??
          (oldEmpId ? empIdMap.get(oldEmpId) : undefined) ??
          (techNameKey ? empIdMap.get(techNameKey) : undefined);

        // If still unresolved but we have a tech name or ID, auto-create a stub employee
        // so the assignment is preserved. Subsequent rows with the same tech reuse this ID.
        if (!newEmpId && (techName || sfTechId)) {
          const stubName    = techName ? String(techName).trim() : `Tech ${sfTechId}`;
          const stubNameKey = `name:${stubName.toLowerCase()}`;
          // Another row in the same batch may have already created this stub
          newEmpId = empIdMap.get(stubNameKey) ?? (sfTechId ? empIdMap.get(`sf:${sfTechId}`) : undefined);
          if (!newEmpId) {
            newEmpId = await ctx.db.insert("employees", {
              name:                stubName,
              role:                "extinguisher_tech",
              salary:              50000,
              billableRate:        800,
              homeZip:             "00000",
              certifications:      [],
              allowedShopDays:     5,
              shopDaysUsedYtd:     0,
              allowedTrainingDays: 3,
              trainingDaysUsedYtd: 0,
              utilizationPct:      0,
              isActive:            true,
              sfTechnicianId:      sfTechId || undefined,
              organizationId,
            });
            counts.employees = (counts.employees ?? 0) + 1;
          }
          empIdMap.set(stubNameKey, newEmpId);
          if (sfTechId) empIdMap.set(`sf:${sfTechId}`, newEmpId);
          if (oldEmpId) empIdMap.set(oldEmpId, newEmpId);
        }

        // Build service location address
        const svcAddr1 = String(pick(j, "serviceLocationAddress1", "svcAddr1", "address1") ?? "");
        const svcCity  = String(pick(j, "serviceLocationCity", "city") ?? "");
        const svcState = String(pick(j, "serviceLocationState", "state") ?? "");
        const svcZip   = String(pick(j, "serviceLocationZip", "zip", "zipCode") ?? "");
        const addrRaw  = String(pick(j, "address", "fullAddress") ?? "");
        const address  = addrRaw || [svcAddr1, svcCity, svcState, svcZip].filter(Boolean).join(", ");

        // Resolve service location — match address → existing location, or create a new one
        let linkedLocationId: Id<"customerLocations"> | undefined;
        let linkedLocationName: string | undefined;
        const csvLocName = (() => { const v = pick(j, "locationName", "siteName", "serviceLocation", "serviceLocationName"); return v ? String(v) : undefined; })();
        const csvSfLocId = (() => { const v = pick(j, "sfLocationId", "locationId", "locId"); return v ? String(v) : undefined; })();
        if (address) {
          const addrNorm = address.toLowerCase().replace(/\s+/g, " ").trim();
          const locHit = locMap.get(`${newCustId}:${addrNorm}`);
          if (locHit) {
            linkedLocationId = locHit.id;
            linkedLocationName = locHit.name;
          } else {
            // Also try matching by sfLocationId
            if (csvSfLocId) {
              for (const [, v] of locMap.entries()) {
                if ((v as any).sfLocationId === csvSfLocId) {
                  linkedLocationId = v.id; linkedLocationName = v.name; break;
                }
              }
            }
            // Still not found — create a new location for this customer+address
            if (!linkedLocationId) {
              const newLocName = csvLocName ?? (custName ? `${String(custName).trim()} — ${svcCity || "Service Location"}` : "Service Location");
              linkedLocationId = await ctx.db.insert("customerLocations", {
                customerId: newCustId as Id<"customers">,
                name:       newLocName,
                address,
                city:    svcCity  || undefined,
                state:   svcState || undefined,
                zipCode: svcZip   || undefined,
                isPrimary: false,
              });
              locMap.set(`${newCustId}:${addrNorm}`, { id: linkedLocationId, name: newLocName });
              linkedLocationName = newLocName;
            }
          }
        } else if (csvLocName) {
          // No address but we have a location name — try matching by name
          const nameLower = csvLocName.toLowerCase();
          for (const [k, v] of locMap.entries()) {
            if (k.startsWith(`${newCustId}:`) && v.name.toLowerCase() === nameLower) {
              linkedLocationId = v.id; linkedLocationName = v.name; break;
            }
          }
        }

        const rawStatus = String(pick(j, "status", "state", "jobStatus") ?? "pending");
        const newJobId  = await ctx.db.insert("jobs", {
          customerId:   newCustId as Id<"customers">,
          employeeId:   newEmpId as Id<"employees"> | undefined,
          serviceType:  mapSFServiceType(String(pick(j, "serviceType", "jobDescription", "description", "service", "type", "category", "workType") ?? "")),
          status:       mapSFJobStatus(rawStatus),
          priority:     mapSFPriority(String(pick(j, "priority", "urgency") ?? "normal")),
          scheduledDate: normDateStr(pick(j, "scheduledDate", "date", "scheduled", "serviceDate", "appointmentDate", "startDate")),
          dueDate:       normDateStr(pick(j, "dueDate", "due", "deadline")),
          scheduledTime: (() => { const v = pick(j, "startTime", "scheduledTime", "time"); return v ? String(v) : undefined; })(),
          completedDate: normDateStr(pick(j, "completedDate", "completionDate", "finishedDate")) ?? undefined,
          duration:      (() => { const v = pick(j, "durationHours", "duration", "hours"); return v !== undefined && v !== "" ? Number(v) : undefined; })(),
          revenue:   Number(pick(j, "revenue", "amount", "total", "totalAmount", "price", "value", "sales") ?? 0),
          quantity:  Number(pick(j, "quantity", "qty", "units", "count") ?? 1),
          notes:     (() => { const v = pick(j, "notes", "comments", "memo", "details"); return v ? String(v) : undefined; })(),
          certificationRequired: String(pick(j, "certificationRequired", "certRequired", "certification") ?? "any"),
          requiresFollowUp:  truthy(pick(j, "requiresFollowUp", "followUp", "needsFollowUp")),
          followUpConfirmed: truthy(pick(j, "followUpConfirmed", "followUpDone")),
          sfJobNumber:      sfJobNum || undefined,
          sfEstimateNumber: (() => { const v = pick(j, "estimateNumber", "sfEstimateNumber", "estimateNo"); return v ? String(v) : undefined; })(),
          contactName:  (() => { const v = pick(j, "contactName", "contact"); return v ? String(v) : undefined; })(),
          contactPhone: (() => { const v = pick(j, "contactPhone", "phone"); return v ? String(v) : undefined; })(),
          contactEmail: (() => { const v = pick(j, "contactEmail", "email"); return v ? String(v) : undefined; })(),
          address:      address || undefined,
          locationId:   linkedLocationId,
          locationName: linkedLocationName ?? csvLocName,
          territory: (() => { const v = pick(j, "territory", "region", "area"); return v ? String(v) : undefined; })(),
          source:    (() => { const v = pick(j, "source", "jobSource", "leadSource"); return v ? String(v) : undefined; })(),
          organizationId,
        });
        if (sfJobNum) jobIdMap.set(`sf:${sfJobNum}`, newJobId);
        const oldId = String(pick(j, "_id", "id", "jobId") ?? "");
        if (oldId) jobIdMap.set(oldId, newJobId);

        // Auto-invoice completed jobs only when no separate invoice sheet is being imported
        const jobRevenue = Number(pick(j, "revenue", "amount", "total", "totalAmount", "price", "value", "sales") ?? 0);
        const isCompleted = ["completed", "done", "closed", "finished"].includes(mapSFJobStatus(rawStatus));
        if (isCompleted && jobRevenue > 0 && !data.invoices?.length) {
          const sched = normDateStr(pick(j, "scheduledDate", "date", "scheduled", "serviceDate", "startDate"));
          const invNum = `MC-IMP-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 90000) + 10000)}`;
          await ctx.db.insert("invoices", {
            invoiceNumber: invNum,
            customerId: newCustId as Id<"customers">,
            jobId: newJobId,
            techId: newEmpId as Id<"employees"> | undefined,
            lineItems: [{ service: String(pick(j, "serviceType", "jobDescription", "description") ?? "Service"), quantity: 1, rate: jobRevenue, total: jobRevenue }],
            totalAmount: jobRevenue,
            status: "draft",
            generatedAt: sched ? new Date(sched).toISOString() : new Date().toISOString(),
            scheduledDate: sched,
            organizationId,
          });
        }
      }
      counts.jobs = data.jobs.length;
    }

    // ── OPEN JOBS ─────────────────────────────────────────────────────────────
    if (data.openJobs?.length) {
      for (const oj of data.openJobs) {
        await ctx.db.insert("openJobs", {
          title:        String(oj.title ?? "Open Job"),
          clientName:   String(oj.clientName ?? ""),
          clientAddress: oj.clientAddress ? String(oj.clientAddress) : undefined,
          zipCode:       oj.zipCode ? String(oj.zipCode) : undefined,
          certRequired:  String(oj.certRequired ?? "any"),
          priority:      String(oj.priority ?? "medium"),
          notes:         oj.notes ? String(oj.notes) : undefined,
          organizationId,
        });
      }
      counts.openJobs = data.openJobs.length;
    }

    // ── INVOICES (handles SF 07_Invoices_All_Sales.csv — one row per line item) ─
    if (data.invoices?.length) {
      // Group by Invoice Number: SF sends multiple rows per invoice (one per line item)
      const groups = new Map<string, Record<string, any>[]>();
      for (const raw of data.invoices) {
        const inv = normRow(raw);
        const invNum = String(pick(inv, "invoiceNumber", "invoiceNo", "number", "invoice", "invoiceId") ?? "");
        if (!invNum) continue;
        if (!groups.has(invNum)) groups.set(invNum, []);
        groups.get(invNum)!.push(inv);
      }

      for (const [invNum, rows] of groups) {
        const first   = rows[0];
        const sfAcct  = String(pick(first, "accountNumber", "sfAccountNumber", "acctNum") ?? "");
        const custName = pick(first, "customerName", "customer", "company") as string | undefined;
        const custKey  = custName ? `name:${String(custName).trim().toLowerCase()}` : "";
        const newCustId: Id<"customers"> | undefined =
          (sfAcct ? custIdMap.get(`sf:${sfAcct}`) : undefined) ??
          (custKey ? custIdMap.get(custKey) : undefined);
        if (!newCustId) continue;

        const sfJobNum  = String(pick(first, "jobNumber", "sfJobNumber") ?? "");
        const newJobId  = sfJobNum ? jobIdMap.get(`sf:${sfJobNum}`) : undefined;
        const techName  = pick(first, "technician", "techName") as string | undefined;
        const techKey   = techName ? `name:${String(techName).trim().toLowerCase()}` : "";
        const newTechId = techKey ? empIdMap.get(techKey) : undefined;

        // Build line items from ALL rows in the group
        const lineItems = rows.map(r => ({
          service:  String(pick(r, "lineItemName", "lineItem", "itemName", "service", "description", "item") ?? "Service"),
          quantity: Number(pick(r, "quantity", "qty") ?? 1),
          rate:     Number(pick(r, "rate", "unitRate", "price", "unitPrice") ?? 0),
          total:    Number(pick(r, "lineItemTotal", "lineTotal", "itemTotal", "amount") ?? 0),
          partNo:   (() => { const v = pick(r, "lineItemType", "sku", "partNo", "partNumber"); return v ? String(v) : undefined; })(),
        }));

        const grandTotal = Number(pick(first, "grandTotal", "total", "totalAmount", "amountDue") ?? 0);
        const taxTotal   = Number(pick(first, "taxTotal", "taxAmount", "totalTax") ?? 0);
        const genRaw     = pick(first, "invoiceDate", "generatedAt", "createdAt", "date");
        const generatedAt = genRaw
          ? (() => { const d = normDateStr(genRaw); return d ? new Date(d).toISOString() : new Date().toISOString(); })()
          : new Date().toISOString();
        const sfInvStatus = String(pick(first, "invoiceStatus", "status", "paymentStatus") ?? "draft");
        const pmtDate     = normDateStr(pick(first, "paymentDate", "datePaid")) ?? undefined;

        const newInvId = await ctx.db.insert("invoices", {
          invoiceNumber:  invNum,
          sfInvoiceNumber: invNum,
          sfJobNumber:    sfJobNum || undefined,
          customerId:     newCustId as Id<"customers">,
          jobId:          newJobId as Id<"jobs"> | undefined,
          techId:         newTechId as Id<"employees"> | undefined,
          lineItems:      lineItems.length ? lineItems : [{ service: "Service", quantity: 1, rate: grandTotal, total: grandTotal }],
          totalAmount:    grandTotal || lineItems.reduce((s, li) => s + li.total, 0),
          taxTotal:       taxTotal || undefined,
          status:         mapSFInvoiceStatus(sfInvStatus),
          generatedAt,
          scheduledDate:  normDateStr(pick(first, "invoiceDate", "date")) ?? undefined,
          dueDate:        normDateStr(pick(first, "dueDate", "due")) ?? undefined,
          paymentMethod:  (() => { const v = pick(first, "paymentMethod", "payment"); return v ? String(v) : undefined; })(),
          paymentDate:    pmtDate,
          paymentsApplied: (() => { const v = pick(first, "paymentsApplied", "amountPaid", "paid"); return v !== undefined && v !== "" ? Number(v) : undefined; })(),
          totalDue:       (() => { const v = pick(first, "totalDue", "balance", "amountDue", "outstanding"); return v !== undefined && v !== "" ? Number(v) : undefined; })(),
          paidAt: (() => {
            const st = mapSFInvoiceStatus(sfInvStatus);
            return (st === "paid" || pmtDate) ? (pmtDate ? new Date(pmtDate).toISOString() : generatedAt) : undefined;
          })(),
          organizationId,
        });
        invIdMap.set(`sf:${invNum}`, newInvId);
      }
      counts.invoices = groups.size;
    }

    // ── EQUIPMENT (handles SF 08_Equipment.csv — fire extinguisher tracking) ──
    if (data.equipment?.length) {
      for (const raw of data.equipment) {
        const eq     = normRow(raw);
        const sfAcct = String(pick(eq, "accountNumber", "sfAccountNumber", "acctNum") ?? "");
        const custName = pick(eq, "customerName", "customer", "company") as string | undefined;
        const custKey  = custName ? `name:${String(custName).trim().toLowerCase()}` : "";
        const newCustId: Id<"customers"> | undefined =
          (sfAcct ? custIdMap.get(`sf:${sfAcct}`) : undefined) ??
          (custKey ? custIdMap.get(custKey) : undefined);
        if (!newCustId) continue;

        await ctx.db.insert("equipment", {
          customerId:   newCustId as Id<"customers">,
          customerName: custName ? String(custName) : undefined,
          locationName: (() => { const v = pick(eq, "locationName", "siteName", "location"); return v ? String(v) : undefined; })(),
          locationAddress: (() => { const v = pick(eq, "locationAddress", "address", "siteAddress"); return v ? String(v) : undefined; })(),
          equipmentType:   String(pick(eq, "equipmentType", "type", "equipment") ?? "Fire Extinguisher"),
          agentType:       (() => { const v = pick(eq, "agentType", "agent", "chemical"); return v ? String(v) : undefined; })(),
          size:            (() => { const v = pick(eq, "size", "capacity"); return v ? String(v) : undefined; })(),
          pressureType:    (() => { const v = pick(eq, "pressureType", "pressure"); return v ? String(v) : undefined; })(),
          manufacturer:    (() => { const v = pick(eq, "manufacturer", "make", "brand", "mfg"); return v ? String(v) : undefined; })(),
          modelNumber:     (() => { const v = pick(eq, "modelNumber", "model"); return v ? String(v) : undefined; })(),
          serialNumber:    (() => { const v = pick(eq, "serialNumber", "serial", "serialNo"); return v ? String(v) : undefined; })(),
          manufactureDate:    normDateStr(pick(eq, "manufactureDate", "mfgDate", "dateManufactured")) ?? undefined,
          lastInspectionDate: normDateStr(pick(eq, "lastInspectionDate", "lastInspected", "lastService")) ?? undefined,
          nextInspectionDue:  normDateStr(pick(eq, "nextInspectionDue", "nextInspection", "nextService", "dueDate")) ?? undefined,
          last6YearService:   normDateStr(pick(eq, "last6YearService", "last6Year", "sixYear")) ?? undefined,
          lastHydroTest:      normDateStr(pick(eq, "lastHydroTest", "hydroTest", "hydro")) ?? undefined,
          condition:          (() => { const v = pick(eq, "condition", "state"); return v ? String(v) : undefined; })(),
          floorLocationDetail:(() => { const v = pick(eq, "floorLocationDetail", "floor", "floorLocation", "location"); return v ? String(v) : undefined; })(),
          barcode:            (() => { const v = pick(eq, "barcode", "barcodeNumber", "scanCode"); return v ? String(v) : undefined; })(),
          notes:              (() => { const v = pick(eq, "notes", "comments"); return v ? String(v) : undefined; })(),
          sfEquipmentId:      (() => { const v = pick(eq, "equipmentId", "sfEquipmentId", "equipmentNo"); return v ? String(v) : undefined; })(),
        });
      }
      counts.equipment = data.equipment.length;
    }

    // ── PAYMENTS (handles SF 10_Payment_History.csv — updates invoices) ────────
    if (data.payments?.length) {
      let updated = 0;
      for (const raw of data.payments) {
        const p = normRow(raw);
        const sfInvNum = String(pick(p, "invoiceNumber", "invoiceNo", "invoice") ?? "");
        if (!sfInvNum) continue;
        const existingId = invIdMap.get(`sf:${sfInvNum}`);
        if (!existingId) continue;
        const pmtAmount = Number(pick(p, "paymentAmount", "amount", "paid") ?? 0);
        const pmtMethod = (() => { const v = pick(p, "paymentMethod", "method", "type"); return v ? String(v) : undefined; })();
        const pmtDate   = normDateStr(pick(p, "paymentDate", "date")) ?? undefined;
        const patch: Record<string, any> = {};
        if (pmtAmount > 0) patch.paymentsApplied = pmtAmount;
        if (pmtMethod)     patch.paymentMethod    = pmtMethod;
        if (pmtDate)       patch.paymentDate       = pmtDate;
        if (pmtDate)       patch.paidAt            = new Date(pmtDate).toISOString();
        if (pmtAmount > 0) patch.status            = "paid";
        await ctx.db.patch(existingId, patch);
        updated++;
      }
      counts.payments = updated;
    }

    // ── ESTIMATES (handles SF 05_Estimates.csv) ───────────────────────────────
    if (data.estimates?.length) {
      for (const raw of data.estimates) {
        const est    = normRow(raw);
        const sfAcct = String(pick(est, "accountNumber", "sfAccountNumber", "acctNum") ?? "");
        const custName = pick(est, "customerName", "customer", "company") as string | undefined;
        const custKey  = custName ? `name:${String(custName).trim().toLowerCase()}` : "";
        const newCustId: Id<"customers"> | undefined =
          (sfAcct ? custIdMap.get(`sf:${sfAcct}`) : undefined) ??
          (custKey ? custIdMap.get(custKey) : undefined);
        if (!newCustId) continue;
        const sfTechId  = String(pick(est, "technicianId", "sfTechnicianId") ?? "");
        const techName  = pick(est, "technician", "techName") as string | undefined;
        const techKey   = techName ? `name:${String(techName).trim().toLowerCase()}` : "";
        const newEmpId: Id<"employees"> | undefined =
          (sfTechId ? empIdMap.get(`sf:${sfTechId}`) : undefined) ??
          (techKey ? empIdMap.get(techKey) : undefined);
        const total = Number(pick(est, "grandTotal", "estimatedTotal", "total", "amount") ?? 0);
        const desc  = String(pick(est, "description", "notes", "jobDescription") ?? "Service");
        await ctx.db.insert("estimates", {
          customerId:     newCustId as Id<"customers">,
          customerName:   String(custName ?? ""),
          assignedToId:   newEmpId as Id<"employees"> | undefined,
          assignedToName: techName ? String(techName) : undefined,
          status: mapSFEstimateStatus(String(pick(est, "status", "state") ?? "pending")),
          lineItems: [{ id: "1", service: desc, description: desc, qty: 1, unitPrice: total }],
          taxPct:    Number(pick(est, "taxPct", "taxRate", "tax") ?? 0),
          validUntil: normDateStr(pick(est, "expirationDate", "validUntil", "expiration")) ?? undefined,
          sentDate:   normDateStr(pick(est, "createdDate", "sentDate", "date")) ?? undefined,
          notes: (() => { const v = pick(est, "notes", "comments"); return v ? String(v) : undefined; })(),
        });
      }
      counts.estimates = data.estimates.length;
    }

    // ── VANS ──────────────────────────────────────────────────────────────────
    if (data.vans?.length) {
      for (const van of data.vans) {
        const oldEmpId = van.assignedEmployeeId ? String(van.assignedEmployeeId) : null;
        const newEmpId = oldEmpId ? (empIdMap.get(oldEmpId) ?? undefined) : undefined;
        await ctx.db.insert("vans", {
          name:         String(van.name ?? "Van"),
          licensePlate: String(van.licensePlate ?? ""),
          make:  String(van.make  ?? "Ford"),
          model: String(van.model ?? "Transit"),
          year:  Number(van.year  ?? new Date().getFullYear()),
          color: String(van.color ?? "White"),
          assignedEmployeeId: newEmpId as Id<"employees"> | undefined,
          gpsTrackerId:   van.gpsTrackerId   ? String(van.gpsTrackerId)   : undefined,
          gpsTrackerSerial: van.gpsTrackerSerial ? String(van.gpsTrackerSerial) : undefined,
          gpsTrackerModel:  van.gpsTrackerModel  ? String(van.gpsTrackerModel)  : undefined,
          lat:     van.lat  != null ? Number(van.lat)  : undefined,
          lng:     van.lng  != null ? Number(van.lng)  : undefined,
          speed:   Number(van.speed   ?? 0),
          heading: Number(van.heading ?? 0),
          status:  String(van.status  ?? "active"),
          notes:   van.notes ? String(van.notes) : undefined,
        });
      }
      counts.vans = data.vans.length;
    }

    // ── TIME-OFF REQUESTS ─────────────────────────────────────────────────────
    if (data.timeOffRequests?.length) {
      for (const tor of data.timeOffRequests) {
        const oldEmpId = tor.employeeId ? String(tor.employeeId) : null;
        const newEmpId = oldEmpId ? (empIdMap.get(oldEmpId) ?? undefined) : undefined;
        if (!newEmpId) continue;
        await ctx.db.insert("timeOffRequests", {
          employeeId:    newEmpId as Id<"employees">,
          requestedDate: String(tor.requestedDate ?? new Date().toISOString().slice(0, 10)),
          endDate:       tor.endDate     ? String(tor.endDate)     : undefined,
          type:          String(tor.type ?? "vacation"),
          reason:        tor.reason      ? String(tor.reason)      : undefined,
          notes:         tor.notes       ? String(tor.notes)       : undefined,
          status:        String(tor.status ?? "pending"),
          denialReason:  tor.denialReason ? String(tor.denialReason) : undefined,
          reviewedBy:    tor.reviewedBy   ? String(tor.reviewedBy)   : undefined,
          reviewNote:    tor.reviewNote   ? String(tor.reviewNote)   : undefined,
        });
      }
      counts.timeOffRequests = data.timeOffRequests.length;
    }

    // ── RECURRING SCHEDULES ───────────────────────────────────────────────────
    if (data.recurringSchedules?.length) {
      for (const rs of data.recurringSchedules) {
        const oldCustId = String(rs.customerId ?? "");
        const newCustId = custIdMap.get(oldCustId) ?? rs.customerId;
        if (!newCustId) continue;
        const oldEmpId = rs.employeeId ? String(rs.employeeId) : null;
        const newEmpId = oldEmpId ? (empIdMap.get(oldEmpId) ?? undefined) : undefined;
        await ctx.db.insert("recurringSchedules", {
          customerId:     newCustId as Id<"customers">,
          employeeId:     newEmpId as Id<"employees"> | undefined,
          serviceType:    String(rs.serviceType ?? "inspection"),
          intervalType:   String(rs.intervalType ?? "monthly"),
          customDays:     rs.customDays != null ? Number(rs.customDays) : undefined,
          startDate:      String(rs.startDate ?? new Date().toISOString().slice(0, 10)),
          nextOccurrence: String(rs.nextOccurrence ?? new Date().toISOString().slice(0, 10)),
          status:  String(rs.status  ?? "active"),
          revenue: Number(rs.revenue ?? 0),
          notes:   rs.notes ? String(rs.notes) : undefined,
        });
      }
      counts.recurringSchedules = data.recurringSchedules.length;
    }

    // ── SERVICE REQUESTS ──────────────────────────────────────────────────────
    if (data.serviceRequests?.length) {
      for (const sr of data.serviceRequests) {
        const oldCustId = String(sr.customerId ?? "");
        const newCustId = custIdMap.get(oldCustId) ?? sr.customerId;
        if (!newCustId) continue;
        await ctx.db.insert("serviceRequests", {
          customerId:  newCustId as Id<"customers">,
          serviceType: String(sr.serviceType ?? "inspection"),
          urgency:     String(sr.urgency ?? "standard"),
          description: sr.description ? String(sr.description) : undefined,
          status:      String(sr.status ?? "pending"),
        });
      }
      counts.serviceRequests = data.serviceRequests.length;
    }

    // ── PRODUCTS (handles SF 03_Products.csv) ────────────────────────────────
    if (data.products?.length) {
      for (const raw of data.products) {
        const p = normRow(raw);
        const name = String(pick(p, "name", "productName", "itemName", "item", "description") ?? "Product");
        const priceRaw = pick(p, "price", "unitPrice", "retailPrice", "salesPrice", "rate");
        const costRaw  = pick(p, "cost", "unitCost", "purchaseCost", "costPrice");
        const taxableRaw = pick(p, "taxable", "isTaxable", "tax");
        await ctx.db.insert("products", {
          name,
          productNumber: (() => { const v = pick(p, "productNumber", "itemNumber", "sku", "code", "partNumber"); return v ? String(v) : undefined; })(),
          description:   (() => { const v = pick(p, "description", "details", "notes", "memo"); return v ? String(v) : undefined; })(),
          category:      (() => { const v = pick(p, "category", "type", "productType", "class"); return v ? String(v) : undefined; })(),
          price:         priceRaw !== undefined && priceRaw !== "" ? Number(priceRaw) : undefined,
          cost:          costRaw  !== undefined && costRaw  !== "" ? Number(costRaw)  : undefined,
          taxable:       taxableRaw !== undefined ? !falsy(taxableRaw) : undefined,
          unit:          (() => { const v = pick(p, "unit", "uom", "unitOfMeasure", "uomName"); return v ? String(v) : undefined; })(),
          isActive:      (() => { const v = pick(p, "isActive", "active", "status"); return v !== undefined ? !falsy(v) : true; })(),
          notes:         (() => { const v = pick(p, "notes", "privateNotes", "comments"); return v ? String(v) : undefined; })(),
          organizationId,
        });
      }
      counts.products = data.products.length;
    }

    // ── SERVICES (handles SF 04_Services.csv) ────────────────────────────────
    if (data.services?.length) {
      for (const raw of data.services) {
        const s = normRow(raw);
        const name = String(pick(s, "name", "serviceName", "serviceType", "description", "title") ?? "Service");
        const priceRaw = pick(s, "price", "rate", "unitPrice", "salesPrice", "defaultRate");
        const costRaw  = pick(s, "cost", "unitCost", "laborCost");
        const taxableRaw = pick(s, "taxable", "isTaxable", "tax");
        await ctx.db.insert("services", {
          name,
          serviceCode:   (() => { const v = pick(s, "serviceCode", "code", "sku", "itemCode", "itemNumber"); return v ? String(v) : undefined; })(),
          description:   (() => { const v = pick(s, "description", "details", "notes", "memo"); return v ? String(v) : undefined; })(),
          category:      (() => { const v = pick(s, "category", "type", "serviceType", "class"); return v ? String(v) : undefined; })(),
          price:         priceRaw !== undefined && priceRaw !== "" ? Number(priceRaw) : undefined,
          cost:          costRaw  !== undefined && costRaw  !== "" ? Number(costRaw)  : undefined,
          taxable:       taxableRaw !== undefined ? !falsy(taxableRaw) : undefined,
          duration:      (() => { const v = pick(s, "duration", "durationHours", "hours", "estimatedHours"); return v !== undefined && v !== "" ? Number(v) : undefined; })(),
          isActive:      (() => { const v = pick(s, "isActive", "active", "status"); return v !== undefined ? !falsy(v) : true; })(),
          notes:         (() => { const v = pick(s, "notes", "privateNotes", "comments"); return v ? String(v) : undefined; })(),
          organizationId,
        });
      }
      counts.services = data.services.length;
    }

    return { success: true, imported: counts };
  },
});

// Deletes every document that has no organizationId across all org-scoped tables.
// This permanently removes all "demo" data. Run once from the Convex dashboard.
export const clearDemoData = mutation({
  args: {},
  handler: async (ctx) => {
    const tables = [
      "employees", "customers", "jobs", "openJobs",
      "invoices", "activityFeed", "estimates",
      "recurringSchedules", "vans", "serviceRequests",
    ] as const;

    let total = 0;
    for (const table of tables) {
      const rows = await (ctx.db.query as any)(table).collect();
      for (const row of rows) {
        if (!row.organizationId) {
          await ctx.db.delete(row._id);
          total++;
        }
      }
    }
    return { deleted: total };
  },
});
