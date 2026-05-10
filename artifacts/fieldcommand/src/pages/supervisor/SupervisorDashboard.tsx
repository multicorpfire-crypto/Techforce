import { useGetUpcomingJobs, useListActivity } from "@workspace/api-client-react";
import { useSession } from "@/lib/session";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, Briefcase, Clock, AlertTriangle } from "lucide-react";
import { format } from "date-fns";

export function SupervisorDashboard() {
  const session = useSession();
  const { data: upcoming, isLoading: loadingUpcoming } = useGetUpcomingJobs();
  const { data: activity, isLoading: loadingActivity } = useListActivity({ query: { limit: 15 } });

  const todaysJobs = upcoming?.filter(j => {
    const today = new Date().toISOString().split('T')[0];
    return j.scheduledDate.startsWith(today);
  }) || [];

  const returns = upcoming?.filter(j => j.status === 'return' || j.status === 'reschedule') || [];

  if (loadingUpcoming || loadingActivity) {
    return <div className="flex h-full items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-mono font-bold tracking-tight text-primary uppercase">Sector Command</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Active Deployments</CardTitle>
            <Briefcase className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{todaysJobs.length}</div>
            <p className="text-xs text-muted-foreground">Jobs scheduled for today</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Returns / Reschedules</CardTitle>
            <AlertTriangle className={`h-4 w-4 ${returns.length > 0 ? 'text-destructive' : 'text-muted-foreground'}`} />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${returns.length > 0 ? 'text-destructive' : ''}`}>{returns.length}</div>
            <p className="text-xs text-muted-foreground">Require immediate attention</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Current Status</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-lg font-bold text-primary">All Systems Nominal</div>
            <p className="text-xs text-muted-foreground">Last updated just now</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Today's Schedule</CardTitle>
            <CardDescription>All field operations for the current shift</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {todaysJobs.map(job => (
                <div key={job.id} className="flex items-center justify-between p-4 border rounded-md bg-card">
                  <div>
                    <p className="font-medium">{job.customerName}</p>
                    <p className="text-sm text-muted-foreground">{job.serviceType} • {job.techName || 'Unassigned'}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-sm">{job.scheduledTime}</p>
                    <Badge variant={
                      job.status === 'completed' ? 'default' : 
                      job.status === 'in_progress' ? 'secondary' : 'outline'
                    } className="mt-1 uppercase text-[10px]">
                      {job.status.replace('_', ' ')}
                    </Badge>
                  </div>
                </div>
              ))}
              {!todaysJobs.length && <p className="text-sm text-muted-foreground font-mono">No operations scheduled.</p>}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Field Activity Feed</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {activity?.map(act => (
                <div key={act.id} className="flex gap-3 text-sm">
                  <div className="mt-0.5">
                    <Clock className="h-4 w-4 text-primary" />
                  </div>
                  <div>
                    <p className="text-foreground"><span className="font-medium">{act.actorName}</span> {act.description}</p>
                    <p className="text-xs text-muted-foreground">{format(new Date(act.createdAt), 'MMM d, h:mm a')}</p>
                  </div>
                </div>
              ))}
              {!activity?.length && <p className="text-sm text-muted-foreground font-mono">No recent activity.</p>}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
