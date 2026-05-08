// ─── License types & localStorage helpers ────────────────────────────────

export interface License {
  id: string;
  empId: string;
  type: string;
  licenseNumber: string;
  issuedBy: string;
  issueDate: string;    // YYYY-MM-DD
  expiryDate: string;   // YYYY-MM-DD
  notes?: string;
}

const LICENSES_KEY   = "tfpro_licenses";
const SEEDED_KEY     = "tfpro_licenses_seeded";

// Today: May 8 2026 → "within 2 months" = expiry before Jul 8 2026
const SEED: License[] = [
  // Sarah Johnson (1) — expiring Jun 30 ⚠️
  { id: "L-001", empId: "1", type: "MD Fire Suppression License",   licenseNumber: "FSL-2019-5541",  issuedBy: "State of Maryland", issueDate: "2024-07-01", expiryDate: "2026-06-30", notes: "" },
  { id: "L-002", empId: "1", type: "NICET Level III Certification", licenseNumber: "NICET-III-38821", issuedBy: "NICET",             issueDate: "2022-06-15", expiryDate: "2026-09-15", notes: "" },
  // Derek Williams (2)
  { id: "L-003", empId: "2", type: "MD Sprinkler Fitter License",   licenseNumber: "SF-2020-4410",   issuedBy: "State of Maryland", issueDate: "2024-12-01", expiryDate: "2026-12-01", notes: "" },
  { id: "L-004", empId: "2", type: "NICET Level II Certification",  licenseNumber: "NICET-II-29103",  issuedBy: "NICET",             issueDate: "2023-08-20", expiryDate: "2027-08-20", notes: "" },
  // Marcus Taylor (3)
  { id: "L-005", empId: "3", type: "MD Portable Extinguisher License", licenseNumber: "EXT-2021-7712", issuedBy: "State of Maryland", issueDate: "2024-10-15", expiryDate: "2026-10-15", notes: "" },
  // James Rodriguez (4) — expiring Jul 5 ⚠️
  { id: "L-006", empId: "4", type: "MD Apprentice Fire Protection", licenseNumber: "APP-2024-1103",  issuedBy: "State of Maryland", issueDate: "2024-07-05", expiryDate: "2026-07-05", notes: "First renewal cycle" },
  // Kevin Park (5)
  { id: "L-007", empId: "5", type: "MD Portable Extinguisher License", licenseNumber: "EXT-2022-9921", issuedBy: "State of Maryland", issueDate: "2025-04-01", expiryDate: "2027-04-01", notes: "" },
  { id: "L-008", empId: "5", type: "MD Exit Light Inspector Cert",  licenseNumber: "ELI-2022-3304",  issuedBy: "State of Maryland", issueDate: "2024-11-01", expiryDate: "2026-11-01", notes: "" },
  // Angela Davis (6)
  { id: "L-009", empId: "6", type: "MD Fire Suppression License",   licenseNumber: "FSL-2020-8877",  issuedBy: "State of Maryland", issueDate: "2025-03-01", expiryDate: "2027-03-01", notes: "" },
  { id: "L-010", empId: "6", type: "NICET Level II Certification",  licenseNumber: "NICET-II-44512", issuedBy: "NICET",             issueDate: "2024-09-01", expiryDate: "2026-09-01", notes: "" },
];

export function seedLicensesIfNeeded(): void {
  if (localStorage.getItem(SEEDED_KEY)) return;
  localStorage.setItem(LICENSES_KEY, JSON.stringify(SEED));
  localStorage.setItem(SEEDED_KEY, "1");
}

export function loadLicenses(): License[] {
  try {
    const raw = localStorage.getItem(LICENSES_KEY);
    return raw ? (JSON.parse(raw) as License[]) : [];
  } catch { return []; }
}

export function saveLicenses(licenses: License[]): void {
  localStorage.setItem(LICENSES_KEY, JSON.stringify(licenses));
}

export function getLicensesForEmp(empId: string): License[] {
  return loadLicenses().filter(l => l.empId === empId);
}

export function upsertLicense(license: License): void {
  const all = loadLicenses();
  const idx = all.findIndex(l => l.id === license.id);
  if (idx >= 0) all[idx] = license; else all.push(license);
  saveLicenses(all);
}

export function deleteLicense(id: string): void {
  saveLicenses(loadLicenses().filter(l => l.id !== id));
}

export function generateLicenseId(): string {
  return `L-${Date.now()}-${Math.floor(Math.random() * 9999)}`;
}

// ─── Expiry helpers ────────────────────────────────────────────────────────

export function daysUntilExpiry(expiryDate: string): number {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const exp   = new Date(expiryDate); exp.setHours(0, 0, 0, 0);
  return Math.round((exp.getTime() - today.getTime()) / 86400000);
}

export type ExpiryStatus = "expired" | "critical" | "warning" | "ok";

export function getExpiryStatus(expiryDate: string): ExpiryStatus {
  const d = daysUntilExpiry(expiryDate);
  if (d < 0)   return "expired";
  if (d <= 30) return "critical";
  if (d <= 60) return "warning";
  return "ok";
}

export function getExpiringLicenses(empId?: string): License[] {
  const all = empId ? getLicensesForEmp(empId) : loadLicenses();
  return all.filter(l => getExpiryStatus(l.expiryDate) !== "ok");
}
