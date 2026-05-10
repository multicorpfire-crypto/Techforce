import { useState } from "react";
import { useListInvoices } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";
import { Loader2, Plus, Search } from "lucide-react";

export function ManagerInvoices() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const { data: invoices, isLoading } = useListInvoices(
    statusFilter !== "all" ? { status: statusFilter } : undefined,
    { query: { queryKey: ["invoices", statusFilter] } }
  );

  const filteredInvoices = invoices?.filter(i => 
    i.customerName.toLowerCase().includes(search.toLowerCase()) ||
    i.techName.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6 h-full flex flex-col">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-mono font-bold tracking-tight text-primary uppercase">Invoices</h1>
        <Button className="font-mono uppercase tracking-wider"><Plus className="w-4 h-4 mr-2" /> New Invoice</Button>
      </div>

      <div className="flex gap-4 items-center bg-card p-4 rounded-lg border shadow-sm">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Search invoices..." 
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="sent">Sent</SelectItem>
            <SelectItem value="paid">Paid</SelectItem>
            <SelectItem value="overdue">Overdue</SelectItem>
          </SelectContent>
        </Select>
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
                  <TableHead className="font-mono uppercase text-xs">Issued</TableHead>
                  <TableHead className="font-mono uppercase text-xs">Due</TableHead>
                  <TableHead className="font-mono uppercase text-xs text-right">Total</TableHead>
                  <TableHead className="font-mono uppercase text-xs text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredInvoices?.map((inv) => (
                  <TableRow key={inv.id} className="hover:bg-muted/30 cursor-pointer">
                    <TableCell className="font-mono text-xs text-muted-foreground">INV-{inv.id.toString().padStart(4, '0')}</TableCell>
                    <TableCell className="font-medium">{inv.customerName}</TableCell>
                    <TableCell>{inv.techName}</TableCell>
                    <TableCell>{format(new Date(inv.issued), 'MMM d, yyyy')}</TableCell>
                    <TableCell>{format(new Date(inv.due), 'MMM d, yyyy')}</TableCell>
                    <TableCell className="text-right font-mono">${inv.total.toLocaleString()}</TableCell>
                    <TableCell className="text-right">
                      <Badge variant={
                        inv.status === 'paid' ? 'default' : 
                        inv.status === 'overdue' ? 'destructive' : 
                        inv.status === 'sent' ? 'secondary' : 'outline'
                      } className="uppercase text-[10px]">
                        {inv.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
                {!filteredInvoices?.length && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-12 text-muted-foreground font-mono text-sm">
                      No matching invoices found.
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
