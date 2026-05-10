import { useGetCustomerInvoices } from "@workspace/api-client-react";
import { useSession } from "@/lib/session";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { format } from "date-fns";
import { Loader2 } from "lucide-react";

export function CustomerInvoices() {
  const session = useSession();
  const { data: invoices, isLoading } = useGetCustomerInvoices(session?.customerId || 0, {
    query: { enabled: !!session?.customerId }
  });

  return (
    <div className="space-y-6 h-full flex flex-col max-w-5xl mx-auto">
      <div>
        <h1 className="text-3xl font-mono font-bold tracking-tight text-primary uppercase">Billing & Invoices</h1>
      </div>

      <Card className="flex-1 overflow-hidden flex flex-col shadow-md border-t-4 border-t-primary">
        <CardContent className="p-0 flex-1 overflow-auto">
          {isLoading ? (
            <div className="flex h-32 items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
          ) : (
            <Table>
              <TableHeader className="bg-muted/50 sticky top-0 z-10">
                <TableRow>
                  <TableHead className="font-mono uppercase text-xs">Invoice #</TableHead>
                  <TableHead className="font-mono uppercase text-xs">Issued</TableHead>
                  <TableHead className="font-mono uppercase text-xs">Due</TableHead>
                  <TableHead className="font-mono uppercase text-xs text-right">Amount</TableHead>
                  <TableHead className="font-mono uppercase text-xs text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices?.map((inv) => (
                  <TableRow key={inv.id} className="hover:bg-muted/30">
                    <TableCell className="font-mono font-medium">INV-{inv.id.toString().padStart(4, '0')}</TableCell>
                    <TableCell className="text-muted-foreground">{format(new Date(inv.issued), 'MMM d, yyyy')}</TableCell>
                    <TableCell className="text-muted-foreground">{format(new Date(inv.due), 'MMM d, yyyy')}</TableCell>
                    <TableCell className="text-right font-mono font-medium">${inv.total.toLocaleString()}</TableCell>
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
                {!invoices?.length && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-12 text-muted-foreground font-mono text-sm">
                      No invoices found on your account.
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
