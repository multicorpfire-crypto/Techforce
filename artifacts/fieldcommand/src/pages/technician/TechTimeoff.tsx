import { useState } from "react";
import { useListTimeoff, useCreateTimeoff, getListTimeoffQueryKey } from "@workspace/api-client-react";
import { useSession } from "@/lib/session";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";
import { Loader2, Calendar } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

export function TechTimeoff() {
  const session = useSession();
  const [type, setType] = useState<"time_off" | "shop_day">("time_off");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");

  const { data: requests, isLoading } = useListTimeoff({ 
    query: { 
      employeeId: session?.employeeId,
      enabled: !!session?.employeeId 
    } 
  });
  
  const createRequest = useCreateTimeoff();
  const queryClient = useQueryClient();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!startDate || !endDate || !reason) return;

    createRequest.mutate({
      data: { type, startDate, endDate, reason }
    }, {
      onSuccess: () => {
        setStartDate("");
        setEndDate("");
        setReason("");
        queryClient.invalidateQueries({ queryKey: getListTimeoffQueryKey() });
      }
    });
  };

  return (
    <div className="space-y-6 h-full flex flex-col max-w-4xl mx-auto">
      <div>
        <h1 className="text-3xl font-mono font-bold tracking-tight text-primary uppercase">Absence Request</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Submit Form</CardTitle>
            <CardDescription>File a new absence or shop day request.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>Request Type</Label>
                <Select value={type} onValueChange={(v: any) => setType(v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="time_off">Standard Time Off</SelectItem>
                    <SelectItem value="shop_day">Shop Day (Non-Field)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Start Date</Label>
                  <Input 
                    type="date" 
                    required 
                    value={startDate}
                    onChange={e => setStartDate(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>End Date</Label>
                  <Input 
                    type="date" 
                    required 
                    value={endDate}
                    onChange={e => setEndDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Reason / Notes</Label>
                <Textarea 
                  required 
                  className="resize-none" 
                  rows={3}
                  value={reason}
                  onChange={e => setReason(e.target.value)}
                />
              </div>

              <Button type="submit" className="w-full font-mono uppercase tracking-wider" disabled={createRequest.isPending}>
                {createRequest.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Submit Request"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="flex flex-col">
          <CardHeader className="pb-2">
            <CardTitle>Submission History</CardTitle>
          </CardHeader>
          <CardContent className="p-0 flex-1 overflow-auto">
            {isLoading ? (
              <div className="flex h-32 items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
            ) : (
              <div className="divide-y">
                {requests?.map((req) => (
                  <div key={req.id} className="p-4">
                    <div className="flex justify-between items-start mb-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="uppercase text-[10px] bg-secondary/50">
                          {req.type.replace('_', ' ')}
                        </Badge>
                        <span className="text-sm font-mono">
                          {format(new Date(req.startDate), 'MMM d')} - {format(new Date(req.endDate), 'MMM d')}
                        </span>
                      </div>
                      <Badge variant={
                        req.status === 'approved' ? 'default' : 
                        req.status === 'denied' ? 'destructive' : 'secondary'
                      } className="uppercase text-[10px]">
                        {req.status}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">{req.reason}</p>
                    {req.reviewNote && (
                      <div className="mt-2 p-2 bg-muted/50 rounded text-xs border-l-2 border-l-primary">
                        <span className="font-semibold uppercase tracking-wider text-[10px]">Command Response:</span> {req.reviewNote}
                      </div>
                    )}
                  </div>
                ))}
                {!requests?.length && (
                  <div className="p-8 text-center text-muted-foreground font-mono text-sm">
                    No prior requests on file.
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
