import { useGetDashboardSummary, useGetRevenueByService, useGetJobsByStatus, useGetUpcomingJobs, useListActivity, useGetEmployeeRoi } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, Briefcase, DollarSign, Users, Clock, AlertTriangle, FileText, CheckCircle2 } from "lucide-react";
import { format } from "date-fns";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell } from "recharts";

export function ManagerDashboard() {
  const { data: summary, isLoading: loadingSummary } = useGetDashboardSummary();
  const { data: revenue, isLoading: loadingRevenue } = useGetRevenueByService();
  const { data: jobsStatus, isLoading: loadingStatus } = useGetJobsByStatus();
  const { data: upcoming, isLoading: loadingUpcoming } = useGetUpcomingJobs();
  const { data: activity, isLoading: loadingActivity } = useListActivity({ limit: 10 });
  const { data: roi, isLoading: loadingRoi } = useGetEmployeeRoi();

  if (loadingSummary) {
    return <div className="flex h-full items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  const COLORS = ['hsl(var(--chart-1))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))', 'hsl(var(--chart-5))'];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-mono font-bold tracking-tight text-primary uppercase">Command Center</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Revenue (30d)</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${summary?.revenue30d.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">Outstanding: ${summary?.outstanding.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Active Jobs</CardTitle>
            <Briefcase className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary?.jobsToday}</div>
            <p className="text-xs text-muted-foreground">Scheduled for today</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Techs Deployed</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary?.techsActive}</div>
            <p className="text-xs text-muted-foreground">{summary?.utilization}% utilization rate</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Critical Action</CardTitle>
            <AlertTriangle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">{summary?.overdueInvoices}</div>
            <p className="text-xs text-muted-foreground">Overdue Invoices</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Revenue by Service</CardTitle>
          </CardHeader>
          <CardContent className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={revenue}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="serviceType" style={{ fontSize: '12px' }} />
                <YAxis style={{ fontSize: '12px' }} tickFormatter={(value) => `$${value}`} />
                <Tooltip formatter={(value: number) => `$${value}`} />
                <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Job Status Distribution</CardTitle>
          </CardHeader>
          <CardContent className="h-[300px] flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={jobsStatus}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={5}
                  dataKey="count"
                  nameKey="status"
                >
                  {jobsStatus?.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Upcoming Deployments</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {upcoming?.map(job => (
                <div key={job.id} className="flex items-center justify-between p-4 border rounded-md">
                  <div>
                    <p className="font-medium">{job.customerName}</p>
                    <p className="text-sm text-muted-foreground">{job.serviceType} • {job.techName || 'Unassigned'}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-sm">{format(new Date(job.scheduledDate), 'MMM d')} at {job.scheduledTime}</p>
                    <Badge variant={job.priority === 'critical' ? 'destructive' : 'default'} className="mt-1 uppercase text-[10px]">
                      {job.priority}
                    </Badge>
                  </div>
                </div>
              ))}
              {!upcoming?.length && <p className="text-sm text-muted-foreground">No upcoming jobs.</p>}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {activity?.map(act => (
                <div key={act.id} className="flex gap-3 text-sm">
                  <div className="mt-0.5">
                    {act.type === 'job' && <Briefcase className="h-4 w-4 text-primary" />}
                    {act.type === 'estimate' && <FileText className="h-4 w-4 text-secondary-foreground" />}
                    {act.type === 'invoice' && <DollarSign className="h-4 w-4 text-chart-3" />}
                    {!['job', 'estimate', 'invoice'].includes(act.type) && <Clock className="h-4 w-4 text-muted-foreground" />}
                  </div>
                  <div>
                    <p className="text-foreground"><span className="font-medium">{act.actorName}</span> {act.description}</p>
                    <p className="text-xs text-muted-foreground">{format(new Date(act.createdAt), 'MMM d, h:mm a')}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

    </div>
  );
}
