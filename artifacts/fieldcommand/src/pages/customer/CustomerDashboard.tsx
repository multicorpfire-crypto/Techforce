import { useGetCustomerJobs, useGetCustomerInvoices } from "@workspace/api-client-react";
import { useSession } from "@/lib/session";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader2, Clock, FileText, ArrowRight } from "lucide-react";
import { format } from "date-fns";
import { Link } from "wouter";

export function CustomerDashboard() {
  const session = useSession();
  
  const { data: jobs, isLoading: loadingJobs } = useGetCustomerJobs(session?.customerId || 0, {
    query: { enabled: !!session?.customerId }
  });
  
  const { data: invoices, isLoading: loadingInvoices } = useGetCustomerInvoices(session?.customerId || 0, {
    query: { enabled: !!session?.customerId }
  });

  const upcomingJobs = jobs?.filter(j => ['pending', 'in_progress'].includes(j.status)) || [];
  const openInvoices = invoices?.filter(i => ['sent', 'overdue'].includes(i.status)) || [];

  if (loadingJobs || loadingInvoices) {
    return <div className="flex h-full items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      <div className="flex justify-between items-center border-b pb-4">
        <div>
          <h1 className="text-3xl font-mono font-bold tracking-tight text-primary uppercase">Client Portal</h1>
          <p className="text-muted-foreground">{session?.userName}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="border-t-4 border-t-primary shadow-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-primary" />
              Upcoming Service
            </CardTitle>
            <CardDescription>Scheduled visits and deployments</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {upcomingJobs.slice(0, 3).map(job => (
                <div key={job.id} className="p-4 bg-muted/30 rounded-lg border">
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="font-semibold">{job.serviceType}</h3>
                    <Badge variant="outline" className="uppercase text-[10px]">{job.status.replace('_', ' ')}</Badge>
                  </div>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground font-mono">
                    <span>{format(new Date(job.scheduledDate), 'MMM d, yyyy')}</span>
                    <span>{job.scheduledTime}</span>
                  </div>
                </div>
              ))}
              {!upcomingJobs.length && (
                <p className="text-sm text-muted-foreground font-mono py-4">No upcoming service scheduled.</p>
              )}
              
              <Link href="/customer/jobs">
                <Button variant="ghost" className="w-full justify-between mt-2 font-mono uppercase tracking-wider text-xs">
                  View Full History <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>

        <Card className="border-t-4 border-t-destructive shadow-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-destructive" />
              Action Required
            </CardTitle>
            <CardDescription>Open invoices and estimates</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {openInvoices.slice(0, 3).map(inv => (
                <div key={inv.id} className="p-4 bg-muted/30 rounded-lg border flex justify-between items-center">
                  <div>
                    <h3 className="font-mono text-sm font-semibold">INV-{inv.id.toString().padStart(4, '0')}</h3>
                    <p className="text-xs text-muted-foreground">Due {format(new Date(inv.due), 'MMM d, yyyy')}</p>
                  </div>
                  <div className="text-right">
                    <div className="font-bold">${inv.total.toLocaleString()}</div>
                    <Badge variant={inv.status === 'overdue' ? 'destructive' : 'secondary'} className="uppercase text-[10px] mt-1">
                      {inv.status}
                    </Badge>
                  </div>
                </div>
              ))}
              {!openInvoices.length && (
                <p className="text-sm text-muted-foreground font-mono py-4">All accounts settled. No open invoices.</p>
              )}
              
              <Link href="/customer/invoices">
                <Button variant="ghost" className="w-full justify-between mt-2 font-mono uppercase tracking-wider text-xs">
                  View All Billing <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
