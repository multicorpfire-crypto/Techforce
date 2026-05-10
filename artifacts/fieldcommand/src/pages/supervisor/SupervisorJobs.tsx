import { useState } from "react";
import { useGetDispatchBoard, useUpdateJob, getGetDispatchBoardQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Calendar, Search } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

export function SupervisorJobs() {
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const { data: dispatchBoard, isLoading } = useGetDispatchBoard({ query: { date } });
  const updateJob = useUpdateJob();
  const queryClient = useQueryClient();

  const handleStatusUpdate = (jobId: number, status: string) => {
    updateJob.mutate({
      params: { id: jobId },
      data: { status }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetDispatchBoardQueryKey() });
      }
    });
  };

  return (
    <div className="space-y-6 h-full flex flex-col">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-mono font-bold tracking-tight text-primary uppercase">Field Dispatch</h1>
      </div>

      <div className="flex gap-4 items-center bg-card p-4 rounded-lg border shadow-sm">
        <div className="relative flex-1 max-w-xs">
          <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input 
            type="date"
            className="pl-9 font-mono"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto space-y-6">
        {isLoading ? (
          <div className="flex h-32 items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
        ) : (
          dispatchBoard?.map((row) => (
            <Card key={row.employeeId} className="border-l-4 border-l-primary">
              <CardHeader className="py-3 bg-muted/30 flex flex-row items-center justify-between border-b">
                <div className="flex items-center gap-3">
                  <CardTitle className="text-lg">{row.techName}</CardTitle>
                  <Badge variant="outline" className="uppercase text-[10px]">{row.certType}</Badge>
                </div>
                <div className="font-mono text-sm text-muted-foreground">
                  {row.jobs.length} jobs assigned
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {row.jobs.length > 0 ? (
                  <div className="divide-y">
                    {row.jobs.map(job => (
                      <div key={job.id} className="p-4 flex items-center justify-between hover:bg-muted/10 transition-colors">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-mono font-bold text-sm">{job.scheduledTime}</span>
                            <span className="font-medium">{job.customerName}</span>
                          </div>
                          <p className="text-sm text-muted-foreground">{job.serviceType}</p>
                        </div>
                        
                        <div className="flex items-center gap-4">
                          <Badge variant={
                            job.priority === 'critical' ? 'destructive' : 'outline'
                          } className="uppercase text-[10px]">
                            {job.priority}
                          </Badge>
                          
                          <Select 
                            value={job.status} 
                            onValueChange={(v) => handleStatusUpdate(job.id, v)}
                            disabled={updateJob.isPending}
                          >
                            <SelectTrigger className="w-[140px] h-8 text-xs font-mono uppercase">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="pending">Pending</SelectItem>
                              <SelectItem value="in_progress">In Progress</SelectItem>
                              <SelectItem value="completed">Completed</SelectItem>
                              <SelectItem value="return">Return</SelectItem>
                              <SelectItem value="reschedule">Reschedule</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-6 text-center text-muted-foreground text-sm font-mono">
                    No assignments for this cycle.
                  </div>
                )}
              </CardContent>
            </Card>
          ))
        )}
        {!dispatchBoard?.length && !isLoading && (
          <div className="text-center py-12 text-muted-foreground font-mono">
            No technicians deployed on this date.
          </div>
        )}
      </div>
    </div>
  );
}
