import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  Users, Building2, Briefcase, CalendarDays, FileText,
  BarChart3, MapPin, Settings2, TrendingUp, Receipt,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { user } = useAuth();

  const isManager    = user?.role === "manager";
  const isSupervisor = user?.role === "supervisor";
  const showMgmt     = isManager || isSupervisor;

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setOpen(prev => !prev);
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  const orgId = user?.organizationId as any;
  const employees = (useQuery(api.employees.list, { organizationId: orgId }) ?? []) as any[];
  const customers  = (useQuery(api.customers.list, { organizationId: orgId }) ?? []) as any[];
  const jobs       = (useQuery(api.jobs.list, { organizationId: orgId })      ?? []) as any[];

  const go = useCallback((path: string) => {
    navigate(path);
    setOpen(false);
  }, [navigate]);

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput placeholder="Search employees, customers, jobs, pages…" />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>

        <CommandGroup heading="Pages">
          {showMgmt && (
            <CommandItem onSelect={() => go("/dashboard")}>
              <BarChart3 className="mr-2 size-4 text-red-500" />Dashboard
            </CommandItem>
          )}
          <CommandItem onSelect={() => go("/employees")}>
            <Users className="mr-2 size-4 text-blue-500" />Employees
          </CommandItem>
          <CommandItem onSelect={() => go("/customers")}>
            <Building2 className="mr-2 size-4 text-emerald-500" />Customers
          </CommandItem>
          <CommandItem onSelect={() => go("/jobs")}>
            <Briefcase className="mr-2 size-4 text-amber-500" />Jobs
          </CommandItem>
          {showMgmt && (
            <CommandItem onSelect={() => go("/schedule")}>
              <CalendarDays className="mr-2 size-4 text-purple-500" />Schedule
            </CommandItem>
          )}
          {isManager && (
            <CommandItem onSelect={() => go("/invoices")}>
              <FileText className="mr-2 size-4 text-orange-500" />Invoices
            </CommandItem>
          )}
          {isManager && (
            <CommandItem onSelect={() => go("/profitability")}>
              <TrendingUp className="mr-2 size-4 text-emerald-500" />Profitability
            </CommandItem>
          )}
          {isManager && (
            <CommandItem onSelect={() => go("/gps-tracking")}>
              <MapPin className="mr-2 size-4 text-red-500" />GPS Tracking
            </CommandItem>
          )}
          {isManager && (
            <CommandItem onSelect={() => go("/payroll")}>
              <Receipt className="mr-2 size-4 text-gray-500" />Payroll
            </CommandItem>
          )}
          {isManager && (
            <CommandItem onSelect={() => go("/settings")}>
              <Settings2 className="mr-2 size-4 text-gray-500" />Settings
            </CommandItem>
          )}
        </CommandGroup>

        {employees.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Employees">
              {employees.slice(0, 8).map((emp: any) => (
                <CommandItem
                  key={emp._id}
                  value={`emp ${emp.name} ${emp.role ?? ""}`}
                  onSelect={() => go("/employees")}
                >
                  <Users className="mr-2 size-4 text-blue-400" />
                  <span className="font-medium">{emp.name}</span>
                  <span className="ml-auto text-xs text-muted-foreground capitalize">
                    {(emp.role ?? "").replace(/_/g, " ")}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        {customers.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Customers">
              {customers.slice(0, 8).map((cust: any) => (
                <CommandItem
                  key={cust._id}
                  value={`cust ${cust.name} ${cust.city ?? ""}`}
                  onSelect={() => go(`/customers/${cust._id}`)}
                >
                  <Building2 className="mr-2 size-4 text-emerald-400" />
                  <span className="font-medium">{cust.name}</span>
                  {cust.city && (
                    <span className="ml-auto text-xs text-muted-foreground">{cust.city}</span>
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        {jobs.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Recent Jobs">
              {jobs.slice(0, 6).map((job: any) => (
                <CommandItem
                  key={job._id}
                  value={`job ${job.customerName ?? ""} ${job.serviceType ?? ""} ${job.status ?? ""}`}
                  onSelect={() => go(`/jobs/${job._id}`)}
                >
                  <Briefcase className="mr-2 size-4 text-amber-400" />
                  <span className="font-medium">{job.customerName}</span>
                  <span className="ml-1 text-xs text-muted-foreground">
                    · {(job.serviceType ?? "Service").replace(/_/g, " ")}
                  </span>
                  <span className="ml-auto text-xs text-muted-foreground capitalize">{job.status}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
      </CommandList>
    </CommandDialog>
  );
}
