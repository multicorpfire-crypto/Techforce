import { useState } from "react";
import { useGetEmployeeSchedule, useUpdateJob, getGetEmployeeScheduleQueryKey } from "@workspace/api-client-react";
import { useSession } from "@/lib/session";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, MapPin, Clock, CheckCircle2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";

export function TechDashboard() {
  const session = useSession();
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  
  // session.employeeId is guaranteed to exist for technician
  const { data: schedule, isLoading } = useGetEmployeeSchedule(session?.employeeId || 0, { 
    query: { 
      enabled: !!session?.employeeId,
      date 
    } 
  });
  
  const updateJob = useUpdateJob();
  const queryClient = useQueryClient();

  const handleStatusUpdate = (jobId: number, status: string) => {
    updateJob.mutate({
      params: { id: jobId },
      data: { status }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetEmployeeScheduleQueryKey(session?.employeeId || 0) });
      }
    });
  };

  return (
    <div className="space-y-6 h-full flex flex-col max-w-3xl mx-auto">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-mono font-bold tracking-tight text-primary uppercase">Field Manifest</h1>
        <p className="text-muted-foreground font-mono text-sm">Operative: {session?.userName}</p>
      </div>

      <div className="flex gap-2 p-1 bg-muted/50 rounded-lg">
        {[-1, 0, 1, 2, 3].map(offset => {
          const d = new Date();
          d.setDate(d.getDate() + offset);
          const dateStr = d.toISOString().split('T')[0];
          const isSelected = date === dateStr;
          
          return (
            <Button
              key={dateStr}
              variant={isSelected ? "default" : "ghost"}
              className="flex-1 flex flex-col h-auto py-2"
              onClick={() => setDate(dateStr)}
            >
              <span className="text-xs font-normal uppercase">{format(d, 'EEE')}</span>
              <span className="font-mono text-lg">{format(d, 'd')}</span>
            </Button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto space-y-4">
        {isLoading ? (
          <div className="flex h-32 items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
        ) : (
          schedule?.map((entry) => (
            <Card key={entry.id} className="border-border">
              <CardHeader className="py-4 border-b bg-card flex flex-row items-start justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Clock className="w-4 h-4 text-primary" />
                    <span className="font-mono font-bold text-lg">{entry.startTime}</span>
                  </div>
                  <CardTitle className="text-xl">{entry.customerName}</CardTitle>
                </div>
                <Badge variant={entry.status === 'completed' ? 'default' : 'outline'} className="uppercase text-[10px]">
                  {entry.status?.replace('_', ' ')}
                </Badge>
              </CardHeader>
              <CardContent className="pt-4">
                <div className="space-y-4">
                  <div>
                    <p className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-1">Service Required</p>
                    <p>{entry.serviceType}</p>
                  </div>
                  
                  <div className="pt-4 border-t">
                    <p className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-2">Update Status</p>
                    <Select 
                      value={entry.status} 
                      onValueChange={(v) => handleStatusUpdate(entry.jobId, v)}
                      disabled={updateJob.isPending}
                    >
                      <SelectTrigger className="w-full font-mono uppercase tracking-wider h-12">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="in_progress">In Progress</SelectItem>
                        <SelectItem value="completed">Completed</SelectItem>
                        <SelectItem value="return">Return Needed</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
        {!schedule?.length && !isLoading && (
          <div className="text-center py-12 text-muted-foreground font-mono border-2 border-dashed border-border rounded-xl">
            No active manifests for this cycle.
          </div>
        )}
      </div>
    </div>
  );
}
