import { useState } from "react";
import { useLocation } from "wouter";
import { useListEmployees, useListCustomers } from "@workspace/api-client-react";
import { setSession, Role } from "@/lib/session";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";

export default function PortalSelector() {
  const [, setLocation] = useLocation();
  const [role, setRole] = useState<Role | "">("");
  const [selectedId, setSelectedId] = useState<string>("");

  const { data: employees, isLoading: loadingEmployees } = useListEmployees({
    query: { enabled: role === "supervisor" || role === "technician" }
  });

  const { data: customers, isLoading: loadingCustomers } = useListCustomers({
    query: { enabled: role === "customer" }
  });

  const handleEnter = () => {
    if (!role) return;

    if (role === "manager") {
      setSession({
        role: "manager",
        userId: 0,
        userName: "System Manager"
      });
      setLocation("/manager");
      return;
    }

    if (!selectedId) return;

    if (role === "supervisor" || role === "technician") {
      const emp = employees?.find(e => e.id === parseInt(selectedId));
      if (!emp) return;
      setSession({
        role: role as Role,
        employeeId: emp.id,
        userId: emp.id,
        userName: emp.name
      });
      setLocation(`/${role}`);
    } else if (role === "customer") {
      const cust = customers?.find(c => c.id === parseInt(selectedId));
      if (!cust) return;
      setSession({
        role: "customer",
        customerId: cust.id,
        userId: cust.id,
        userName: cust.name
      });
      setLocation("/customer");
    }
  };

  const isSubmitDisabled = !role || (role !== "manager" && !selectedId);

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
      <div className="mb-8 text-center">
        <h1 className="text-4xl font-mono font-bold tracking-tight text-primary">FieldCommand</h1>
        <p className="text-muted-foreground mt-2 font-mono text-sm uppercase tracking-widest">Initialization Protocol</p>
      </div>

      <Card className="w-full max-w-md shadow-xl border-border bg-card">
        <CardHeader>
          <CardTitle>Access Terminal</CardTitle>
          <CardDescription>Select identity vector to establish secure connection.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label>Access Role</Label>
            <div className="grid grid-cols-2 gap-2">
              {(["manager", "supervisor", "technician", "customer"] as Role[]).map((r) => (
                <Button
                  key={r}
                  variant={role === r ? "default" : "outline"}
                  className="capitalize"
                  onClick={() => { setRole(r); setSelectedId(""); }}
                >
                  {r}
                </Button>
              ))}
            </div>
          </div>

          {(role === "supervisor" || role === "technician") && (
            <div className="space-y-2">
              <Label>Select Employee Identity</Label>
              {loadingEmployees ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin"/> Authenticating personnel database...</div>
              ) : (
                <Select value={selectedId} onValueChange={setSelectedId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select personnel" />
                  </SelectTrigger>
                  <SelectContent>
                    {employees?.map(emp => (
                      <SelectItem key={emp.id} value={emp.id.toString()}>{emp.name} ({emp.role})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          )}

          {role === "customer" && (
            <div className="space-y-2">
              <Label>Select Client Identity</Label>
              {loadingCustomers ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin"/> Syncing client manifests...</div>
              ) : (
                <Select value={selectedId} onValueChange={setSelectedId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select client account" />
                  </SelectTrigger>
                  <SelectContent>
                    {customers?.map(cust => (
                      <SelectItem key={cust.id} value={cust.id.toString()}>{cust.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          )}

          <Button 
            className="w-full font-mono uppercase tracking-wider" 
            size="lg" 
            disabled={isSubmitDisabled}
            onClick={handleEnter}
          >
            Initialize Session
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
