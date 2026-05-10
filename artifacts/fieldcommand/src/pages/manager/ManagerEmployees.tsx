import { useListEmployees } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Loader2, Plus, UserPlus } from "lucide-react";

export function ManagerEmployees() {
  const { data: employees, isLoading } = useListEmployees();

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-mono font-bold tracking-tight text-primary uppercase">Personnel</h1>
        <Button className="font-mono uppercase tracking-wider"><UserPlus className="w-4 h-4 mr-2" /> Add Employee</Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex h-32 items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
          ) : (
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead className="font-mono uppercase text-xs">Name</TableHead>
                  <TableHead className="font-mono uppercase text-xs">Role</TableHead>
                  <TableHead className="font-mono uppercase text-xs">Certifications</TableHead>
                  <TableHead className="font-mono uppercase text-xs">Utilization</TableHead>
                  <TableHead className="font-mono uppercase text-xs">Shop Days</TableHead>
                  <TableHead className="font-mono uppercase text-xs text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {employees?.map((emp) => (
                  <TableRow key={emp.id} className="hover:bg-muted/30">
                    <TableCell>
                      <div className="font-medium">{emp.name}</div>
                      <div className="text-xs text-muted-foreground">{emp.email}</div>
                    </TableCell>
                    <TableCell className="capitalize text-sm">{emp.role}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="uppercase text-[10px] bg-secondary/50">
                        {emp.certType}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-2 bg-muted rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-primary" 
                            style={{ width: `${emp.utilizationPct}%` }}
                          />
                        </div>
                        <span className="font-mono text-xs">{emp.utilizationPct}%</span>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-sm">
                      {emp.shopDaysUsedYtd} / {emp.shopDaysAllowed}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant={emp.status === 'active' ? 'default' : 'destructive'} className="uppercase text-[10px]">
                        {emp.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
