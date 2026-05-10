import { useState, useEffect } from "react";
import { Link2, Copy, CheckCheck, UserCircle, Shield, Wrench, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { generateInviteToken } from "./InvitePage";
import type { Role } from "@/contexts/AuthContext";
import { getEmployees, getCustomers, type ApiEmployee, type ApiCustomer } from "@/lib/api";

function getBase(): string {
  return `${window.location.origin}${import.meta.env.BASE_URL ?? "/"}`.replace(/\/$/, "");
}

function buildLink(role: Role, id: string, name: string, days = 30): string {
  const token = generateInviteToken({ role, id, name, daysValid: days });
  return `${getBase()}/invite?token=${token}`;
}

function CopyableLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  function copy() {
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }
  return (
    <div className="flex gap-2 mt-2">
      <Input value={url} readOnly className="text-xs font-mono h-8 bg-muted" />
      <Button size="sm" variant="outline" className="h-8 px-3 shrink-0" onClick={copy}>
        {copied ? <CheckCheck className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
      </Button>
      <Button size="sm" variant="outline" className="h-8 px-3 shrink-0" asChild>
        <a href={url} target="_blank" rel="noreferrer"><ExternalLink className="size-3.5" /></a>
      </Button>
    </div>
  );
}

function EmptyState({ icon, message }: { icon: React.ReactNode; message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-10 text-center text-muted-foreground gap-2">
      <div className="opacity-30">{icon}</div>
      <p className="text-sm">{message}</p>
    </div>
  );
}

export function InvitesPage() {
  const [employees, setEmployees] = useState<ApiEmployee[]>([]);
  const [customers, setCustomers] = useState<ApiCustomer[]>([]);

  useEffect(() => {
    getEmployees().then(setEmployees).catch(() => {});
    getCustomers().then(setCustomers).catch(() => {});
  }, []);

  const supervisorLink = buildLink("supervisor", "supervisor", "Supervisor");

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
          <Link2 className="size-6 text-primary shrink-0" />
          Portal Invite Links
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Share these links with your team. Each link is pre-configured for their role — no account creation needed.
        </p>
      </div>

      <Tabs defaultValue="technicians">
        <TabsList>
          <TabsTrigger value="technicians" className="gap-1.5">
            <Wrench className="size-3.5" /> Technicians
          </TabsTrigger>
          <TabsTrigger value="supervisors" className="gap-1.5">
            <Shield className="size-3.5" /> Supervisors
          </TabsTrigger>
          <TabsTrigger value="customers" className="gap-1.5">
            <UserCircle className="size-3.5" /> Customers
          </TabsTrigger>
        </TabsList>

        {/* Technicians */}
        <TabsContent value="technicians" className="space-y-3 mt-4">
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-sm text-amber-700 dark:text-amber-300">
            💡 Each link logs the technician directly into their personal schedule portal. Links expire in 30 days.
          </div>
          {employees.length === 0 ? (
            <EmptyState
              icon={<Wrench className="size-8" />}
              message="No employees yet. Add employees to generate technician invite links."
            />
          ) : (
            employees.map(emp => (
              <Card key={emp.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="size-10 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary text-sm">
                        {emp.name.split(" ").map((n: string) => n[0]).join("").slice(0, 2)}
                      </div>
                      <div>
                        <CardTitle className="text-base">{emp.name}</CardTitle>
                        <CardDescription className="text-xs">{emp.role}</CardDescription>
                      </div>
                    </div>
                    <Badge variant="outline" className="text-[10px]">
                      {emp.isActive ? "active" : "inactive"}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <CopyableLink url={buildLink("technician", String(emp.id), emp.name)} />
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        {/* Supervisors */}
        <TabsContent value="supervisors" className="space-y-3 mt-4">
          <div className="rounded-xl border border-blue-500/30 bg-blue-500/5 p-3 text-sm text-blue-700 dark:text-blue-300">
            💡 Supervisor links provide access to the live schedule, GPS tracking, and team overview.
          </div>
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                  <Shield className="size-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <CardTitle className="text-base">Supervisor Portal</CardTitle>
                  <CardDescription className="text-xs">Share this link with any field supervisor</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <CopyableLink url={supervisorLink} />
            </CardContent>
          </Card>
          {employees
            .filter(e => e.role?.toLowerCase().includes("lead") || e.role?.toLowerCase().includes("suppression"))
            .map(emp => (
              <Card key={emp.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-center gap-3">
                    <div className="size-10 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary text-sm">
                      {emp.name.split(" ").map((n: string) => n[0]).join("").slice(0, 2)}
                    </div>
                    <div>
                      <CardTitle className="text-base">{emp.name} (Supervisor)</CardTitle>
                      <CardDescription className="text-xs">{emp.role}</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <CopyableLink url={buildLink("supervisor", String(emp.id), emp.name)} />
                </CardContent>
              </Card>
            ))}
        </TabsContent>

        {/* Customers */}
        <TabsContent value="customers" className="space-y-3 mt-4">
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 text-sm text-emerald-700 dark:text-emerald-300">
            💡 Customer links provide read-only access to their service history, upcoming visits, and invoices.
          </div>
          {customers.length === 0 ? (
            <EmptyState
              icon={<UserCircle className="size-8" />}
              message="No customers yet. Add customers to generate portal invite links."
            />
          ) : (
            customers.map(cust => (
              <Card key={cust.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="size-10 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center font-bold text-amber-700 dark:text-amber-300">
                        {cust.name.charAt(0)}
                      </div>
                      <div>
                        <CardTitle className="text-base">{cust.name}</CardTitle>
                        <CardDescription className="text-xs">{cust.facilityType} · {cust.contactName}</CardDescription>
                      </div>
                    </div>
                    <Badge variant={cust.isActive ? "default" : "secondary"} className={`text-[10px] ${cust.isActive ? "bg-emerald-600" : ""}`}>
                      {cust.isActive ? "active" : "inactive"}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <CopyableLink url={buildLink("customer", String(cust.id), cust.name)} />
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
