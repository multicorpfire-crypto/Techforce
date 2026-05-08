import { useNavigate } from "react-router-dom";
import { useState } from "react";
import {
  Award,
  Calendar,
  ChevronDown,
  ChevronUp,
  DollarSign,
  Pencil,
  Phone,
  Plus,
  TrendingUp,
  Users,
  Wrench,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { employees, employeeWeekSchedules, type Employee } from "@/lib/mockData";
import { useAuth } from "@/contexts/AuthContext";

// ─── localStorage override helpers ───────────────────────────────────────────
const OVERRIDES_KEY = "tfpro_emp_overrides";

function loadOverrides(): Record<string, Partial<Employee>> {
  try { return JSON.parse(localStorage.getItem(OVERRIDES_KEY) ?? "{}"); }
  catch { return {}; }
}

function saveOverride(id: string, data: Partial<Employee>) {
  const all = loadOverrides();
  all[id] = { ...all[id], ...data };
  localStorage.setItem(OVERRIDES_KEY, JSON.stringify(all));
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getStatusBadge(status: string) {
  if (status === "on-job") return <Badge variant="default" className="bg-emerald-600 text-[10px]">On Job</Badge>;
  if (status === "shop")   return <Badge variant="default" className="bg-red-600 text-[10px]">Shop Day</Badge>;
  if (status === "off")    return <Badge variant="secondary" className="text-[10px]">Off</Badge>;
  return <Badge variant="outline" className="text-[10px]">Available</Badge>;
}

function getDayBg(type: string) {
  if (type === "billable") return "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-300";
  if (type === "shop")     return "bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 font-bold";
  if (type === "training") return "bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300";
  return "bg-muted text-muted-foreground";
}

// ─── Edit dialog ─────────────────────────────────────────────────────────────

function EditEmployeeDialog({
  emp,
  onSave,
  onClose,
}: {
  emp: Employee;
  onSave: (id: string, data: Partial<Employee>) => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState({
    name:     emp.name,
    phone:    emp.phone,
    role:     emp.role,
    certs:    emp.certs.join(", "),
    hireDate: emp.hireDate,
    salary:   String(emp.salary),
    billRate: String(emp.billRate),
  });

  function setField(k: string, v: string) {
    setForm(prev => ({ ...prev, [k]: v }));
  }

  function handleSave() {
    onSave(emp.id, {
      name:     form.name.trim() || emp.name,
      phone:    form.phone.trim() || emp.phone,
      role:     form.role.trim() || emp.role,
      certs:    form.certs.split(",").map(c => c.trim()).filter(Boolean),
      hireDate: form.hireDate || emp.hireDate,
      salary:   Number(form.salary) || emp.salary,
      billRate: Number(form.billRate) || emp.billRate,
    });
  }

  return (
    <Dialog open onOpenChange={open => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Pencil className="size-4 text-primary" />
            Edit Employee — {emp.name}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Full Name</Label>
              <Input value={form.name} onChange={e => setField("name", e.target.value)} />
            </div>
            <div>
              <Label className="text-xs">Phone</Label>
              <Input value={form.phone} onChange={e => setField("phone", e.target.value)} />
            </div>
          </div>
          <div>
            <Label className="text-xs">Role / Title</Label>
            <Input value={form.role} onChange={e => setField("role", e.target.value)} />
          </div>
          <div>
            <Label className="text-xs">Certifications (comma-separated)</Label>
            <Input value={form.certs} onChange={e => setField("certs", e.target.value)} placeholder="MD Suppression, NICET II" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Hire Date</Label>
              <Input type="date" value={form.hireDate} onChange={e => setField("hireDate", e.target.value)} />
            </div>
            <div>
              <Label className="text-xs">Annual Salary ($)</Label>
              <Input type="number" value={form.salary} onChange={e => setField("salary", e.target.value)} />
            </div>
          </div>
          <div>
            <Label className="text-xs">Bill Rate ($/day)</Label>
            <Input type="number" value={form.billRate} onChange={e => setField("billRate", e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button onClick={handleSave}>Save Changes</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Add Employee dialog ──────────────────────────────────────────────────────

function AddEmployeeDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add New Employee</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div><Label className="text-xs">Full Name</Label><Input placeholder="John Smith" /></div>
            <div><Label className="text-xs">Phone</Label><Input placeholder="(410) 555-0000" /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label className="text-xs">Role</Label><Input placeholder="Suppression Lead" /></div>
            <div><Label className="text-xs">Annual Salary</Label><Input type="number" placeholder="55000" /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label className="text-xs">Bill Rate ($/day)</Label><Input type="number" placeholder="900" /></div>
            <div><Label className="text-xs">Certifications</Label><Input placeholder="MD Suppression, NICET II" /></div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button onClick={onClose}>Add Employee</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function EmployeesPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isManager = user?.role === "manager";

  const [expandedId, setExpandedId]     = useState<string | null>(null);
  const [addOpen, setAddOpen]           = useState(false);
  const [editTarget, setEditTarget]     = useState<Employee | null>(null);
  const [overrides, setOverrides]       = useState<Record<string, Partial<Employee>>>(() => loadOverrides());

  // Merge localStorage overrides onto base mock data
  const mergedEmployees = employees.map(e => ({ ...e, ...overrides[e.id] } as Employee));

  const avgUtil        = Math.round(mergedEmployees.reduce((s, e) => s + e.utilization, 0) / mergedEmployees.length);
  const totalRevenue   = mergedEmployees.reduce((s, e) => s + e.revenueYTD, 0);

  function handleSaveEdit(id: string, data: Partial<Employee>) {
    saveOverride(id, data);
    setOverrides(loadOverrides());
    setEditTarget(null);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
            <Users className="size-6 text-primary shrink-0" />
            Employees
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {mergedEmployees.length} technicians · Multicorp Fire Protection Services
          </p>
        </div>
        {isManager && (
          <Button size="sm" className="gap-1.5 self-start sm:self-auto" onClick={() => setAddOpen(true)}>
            <Plus className="size-3.5" /> Add Employee
          </Button>
        )}
      </div>

      {/* Summary Stats */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Active Techs</span>
              <Award className="size-4 text-primary" />
            </div>
            <div className="text-xl font-extrabold">{mergedEmployees.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Avg Utilization</span>
              <TrendingUp className="size-4 text-emerald-600" />
            </div>
            <div className="text-xl font-extrabold">{avgUtil}%</div>
          </CardContent>
        </Card>
        {isManager && (
          <>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Revenue YTD</span>
                  <DollarSign className="size-4 text-emerald-600" />
                </div>
                <div className="text-xl font-extrabold">${(totalRevenue / 1000).toFixed(0)}K</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">On Job Today</span>
                  <Calendar className="size-4 text-blue-600" />
                </div>
                <div className="text-xl font-extrabold">{mergedEmployees.filter(e => e.status === "on-job").length}</div>
              </CardContent>
            </Card>
          </>
        )}
        {!isManager && (
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">On Job Today</span>
                <Calendar className="size-4 text-blue-600" />
              </div>
              <div className="text-xl font-extrabold">{mergedEmployees.filter(e => e.status === "on-job").length}</div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Employee Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {mergedEmployees.map(emp => {
          const netProfit  = emp.revenueYTD - (emp.salary * 0.4);
          const utilColor  = emp.utilization >= 90 ? "text-emerald-600" : emp.utilization >= 85 ? "text-amber-600" : "text-red-600";
          const weekSched  = employeeWeekSchedules.find(s => s.techId === emp.id);
          const isExpanded = expandedId === emp.id;

          return (
            <Card key={emp.id} className="hover:shadow-md transition-shadow overflow-hidden">
              {/* Utilization stripe */}
              <div className={`h-1 ${emp.utilization >= 90 ? "bg-emerald-500" : emp.utilization >= 85 ? "bg-amber-500" : "bg-red-500"}`} />

              <CardHeader className="pb-2 pt-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="size-12 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary">
                      {emp.avatar}
                    </div>
                    <div>
                      <CardTitle className="text-base">{emp.name}</CardTitle>
                      <CardDescription className="text-xs">{emp.role}</CardDescription>
                      <div className="flex items-center gap-1 mt-1 text-[10px] text-muted-foreground">
                        <Phone className="size-3" /> {emp.phone}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    {getStatusBadge(emp.status)}
                    {isManager && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 px-2 text-[10px] gap-1 text-muted-foreground hover:text-primary"
                        onClick={() => setEditTarget(emp)}
                      >
                        <Pencil className="size-3" /> Edit
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                {/* Certifications */}
                <div className="flex flex-wrap gap-1.5">
                  {emp.certs.map(cert => (
                    <Badge key={cert} variant="outline" className="text-[10px] px-2 py-0.5 text-primary border-primary/30 font-medium">
                      {cert}
                    </Badge>
                  ))}
                  <span className="text-[10px] text-muted-foreground ml-1 self-center">
                    Since {new Date(emp.hireDate).getFullYear()}
                  </span>
                </div>

                {/* Revenue & Profit — managers only */}
                {isManager && (
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="bg-emerald-50 dark:bg-emerald-900/20 rounded-lg p-2.5">
                      <div className="text-[10px] text-emerald-600 font-medium">Revenue YTD</div>
                      <div className="text-sm font-extrabold text-emerald-700 dark:text-emerald-400">${(emp.revenueYTD / 1000).toFixed(0)}K</div>
                    </div>
                    <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-2.5">
                      <div className="text-[10px] text-blue-600 font-medium">Net Profit</div>
                      <div className="text-sm font-extrabold text-blue-700 dark:text-blue-400">${(netProfit / 1000).toFixed(0)}K</div>
                    </div>
                    <div className="bg-muted rounded-lg p-2.5">
                      <div className="text-[10px] text-muted-foreground font-medium">Bill Rate</div>
                      <div className="text-sm font-extrabold">${emp.billRate.toLocaleString()}</div>
                    </div>
                  </div>
                )}

                {/* Utilization */}
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-muted-foreground">Utilization</span>
                    <span className={`font-bold ${utilColor}`}>{emp.utilization}%</span>
                  </div>
                  <Progress value={emp.utilization} className="h-2.5" />
                </div>

                {/* Weekly Schedule (collapsible) */}
                {weekSched && (
                  <div>
                    <button
                      className="flex items-center gap-1.5 text-xs font-semibold text-primary w-full justify-between hover:underline"
                      onClick={() => setExpandedId(isExpanded ? null : emp.id)}
                    >
                      <span className="flex items-center gap-1"><Wrench className="size-3" /> This Week's Schedule</span>
                      {isExpanded ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
                    </button>
                    {isExpanded && (
                      <div className="mt-2 space-y-2">
                        <div className="grid grid-cols-5 gap-1">
                          {weekSched.days.map((day, di) => (
                            <div
                              key={di}
                              className={`rounded-lg px-1 py-2 text-center ${getDayBg(day.type)}`}
                            >
                              <div className="text-[9px] opacity-60 mb-0.5">{day.label}</div>
                              <div className="text-xs font-bold">
                                {day.type === "shop" ? "SHOP" : day.type === "training" ? "Train" : day.type === "off" ? "Off" : "●"}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Footer — managers only */}
                {isManager && (
                  <div className="flex items-center justify-between text-xs text-muted-foreground pt-1 border-t">
                    <span>Salary: ${(emp.salary / 1000).toFixed(0)}K/yr</span>
                    <span
                      className="text-primary font-medium cursor-pointer hover:underline"
                      onClick={() => navigate(`/employees`)}
                    >
                      This month: ${emp.revenueThisMonth.toLocaleString()}
                    </span>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Dialogs */}
      <AddEmployeeDialog open={addOpen} onClose={() => setAddOpen(false)} />

      {editTarget && (
        <EditEmployeeDialog
          emp={editTarget}
          onSave={handleSaveEdit}
          onClose={() => setEditTarget(null)}
        />
      )}
    </div>
  );
}
