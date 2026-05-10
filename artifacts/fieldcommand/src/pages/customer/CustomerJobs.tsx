import { useGetCustomerJobs } from "@workspace/api-client-react";
import { useSession } from "@/lib/session";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { format } from "date-fns";
import { Loader2 } from "lucide-react";

export function CustomerJobs() {
  const session = useSession();
  const { data: jobs, isLoading } = useGetCustomerJobs(session?.customerId || 0, {
    query: { enabled: !!session?.customerId }
  });

  return (
    <div className="space-y-6 h-full flex flex-col max-w-5xl mx-auto">
      <div>
        <h1 className="text-3xl font-mono font-bold tracking-tight text-primary uppercase">Service History</h1>
      </div>

      <Card className="flex-1 overflow-hidden flex flex-col shadow-md border-t-4 border-t-primary">
        <CardContent className="p-0 flex-1 overflow-auto">
          {isLoading ? (
            <div className="flex h-32 items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
          ) : (
            <Table>
              <TableHeader className="bg-muted/50 sticky top-0 z-10">
                <TableRow>
                  <TableHead className="font-mono uppercase text-xs">Date</TableHead>
                  <TableHead className="font-mono uppercase text-xs">Service</TableHead>
                  <TableHead className="font-mono uppercase text-xs">Technician</TableHead>
                  <TableHead className="font-mono uppercase text-xs text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {jobs?.map((job) => (
                  <TableRow key={job.id} className="hover:bg-muted/30">
                    <TableCell>
                      <div className="font-medium">{format(new Date(job.scheduledDate), 'MMM d, yyyy')}</div>
                      <div className="text-xs text-muted-foreground font-mono">{job.scheduledTime}</div>
                    </TableCell>
                    <TableCell className="font-medium">{job.serviceType}</TableCell>
                    <TableCell className="text-muted-foreground">{job.techName || 'Pending Assignment'}</TableCell>
                    <TableCell className="text-right">
                      <Badge variant={
                        job.status === 'completed' ? 'default' : 
                        job.status === 'in_progress' ? 'secondary' : 'outline'
                      } className="uppercase text-[10px]">
                        {job.status.replace('_', ' ')}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
                {!jobs?.length && (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center py-12 text-muted-foreground font-mono text-sm">
                      No service history found.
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
