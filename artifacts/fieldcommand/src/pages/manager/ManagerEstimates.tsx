import { useState } from "react";
import { useListEstimates } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { format } from "date-fns";
import { Loader2, Plus, Search } from "lucide-react";

export function ManagerEstimates() {
  const [search, setSearch] = useState("");
  const { data: estimates, isLoading } = useListEstimates();

  const filteredEstimates = estimates?.filter(e => 
    e.customerName.toLowerCase().includes(search.toLowerCase()) ||
    e.techName.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6 h-full flex flex-col">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-mono font-bold tracking-tight text-primary uppercase">Estimates</h1>
        <Button className="font-mono uppercase tracking-wider"><Plus className="w-4 h-4 mr-2" /> New Estimate</Button>
      </div>

      <div className="flex gap-4 items-center bg-card p-4 rounded-lg border shadow-sm">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Search estimates..." 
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
                  <TableHead className="font-mono uppercase text-xs">ID</TableHead>
                  <TableHead className="font-mono uppercase text-xs">Customer</TableHead>
                  <TableHead className="font-mono uppercase text-xs">Technician</TableHead>
                  <TableHead className="font-mono uppercase text-xs">Created</TableHead>
                  <TableHead className="font-mono uppercase text-xs">Valid Until</TableHead>
                  <TableHead className="font-mono uppercase text-xs text-right">Total</TableHead>
                  <TableHead className="font-mono uppercase text-xs text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredEstimates?.map((est) => (
                  <TableRow key={est.id} className="hover:bg-muted/30 cursor-pointer">
                    <TableCell className="font-mono text-xs text-muted-foreground">EST-{est.id.toString().padStart(4, '0')}</TableCell>
                    <TableCell className="font-medium">{est.customerName}</TableCell>
                    <TableCell>{est.techName}</TableCell>
                    <TableCell>{format(new Date(est.created), 'MMM d, yyyy')}</TableCell>
                    <TableCell>{format(new Date(est.validUntil), 'MMM d, yyyy')}</TableCell>
                    <TableCell className="text-right font-mono">${est.total.toLocaleString()}</TableCell>
                    <TableCell className="text-right">
                      <Badge variant={
                        est.status === 'accepted' ? 'default' : 
                        est.status === 'declined' ? 'destructive' : 
                        est.status === 'sent' ? 'secondary' : 'outline'
                      } className="uppercase text-[10px]">
                        {est.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
                {!filteredEstimates?.length && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-12 text-muted-foreground font-mono text-sm">
                      No matching estimates found.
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
