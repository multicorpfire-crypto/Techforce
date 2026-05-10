import { useState } from "react";
import { useListCustomers } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Loader2, Plus, Search, Building2 } from "lucide-react";

export function ManagerCustomers() {
  const [search, setSearch] = useState("");
  const { data: customers, isLoading } = useListCustomers();

  const filteredCustomers = customers?.filter(c => 
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.contact.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6 h-full flex flex-col">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-mono font-bold tracking-tight text-primary uppercase">Clients</h1>
        <Button className="font-mono uppercase tracking-wider"><Plus className="w-4 h-4 mr-2" /> Add Client</Button>
      </div>

      <div className="flex gap-4 items-center bg-card p-4 rounded-lg border shadow-sm">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Search clients..." 
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <Card className="flex-1 overflow-hidden flex flex-col">
        <CardContent className="p-0 flex-1 overflow-auto">
          {isLoading ? (
            <div className="flex h-32 items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
          ) : (
            <Table>
              <TableHeader className="bg-muted/50 sticky top-0 z-10">
                <TableRow>
                  <TableHead className="font-mono uppercase text-xs">Client</TableHead>
                  <TableHead className="font-mono uppercase text-xs">Type</TableHead>
                  <TableHead className="font-mono uppercase text-xs">Contact</TableHead>
                  <TableHead className="font-mono uppercase text-xs">Jobs</TableHead>
                  <TableHead className="font-mono uppercase text-xs">YTD Revenue</TableHead>
                  <TableHead className="font-mono uppercase text-xs text-right">Contract</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredCustomers?.map((cust) => (
                  <TableRow key={cust.id} className="hover:bg-muted/30 cursor-pointer">
                    <TableCell>
                      <div className="font-medium flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-muted-foreground" />
                        {cust.name}
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">{cust.address}</div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="uppercase text-[10px] bg-secondary/50">
                        {cust.type.replace('_', ' ')}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">{cust.contact}</div>
                      <div className="text-xs text-muted-foreground">{cust.email}</div>
                    </TableCell>
                    <TableCell className="font-mono">{cust.jobCount}</TableCell>
                    <TableCell className="font-mono">${cust.revenueYtd.toLocaleString()}</TableCell>
                    <TableCell className="text-right">
                      <Badge variant={
                        cust.contractStatus === 'active' ? 'default' : 
                        cust.contractStatus === 'expiring' ? 'destructive' : 'secondary'
                      } className="uppercase text-[10px]">
                        {cust.contractStatus}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
                {!filteredCustomers?.length && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-12 text-muted-foreground font-mono text-sm">
                      No matching clients found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
