import { useState } from "react";
import { useListJobs, useListEmployees, useListCustomers } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";
import { Loader2, Plus, Search, MapPin } from "lucide-react";

export function ManagerJobs() {
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState("");

  const { data: jobs, isLoading } = useListJobs(
    statusFilter !== "all" ? { status: statusFilter } : undefined,
    { query: { queryKey: ["jobs", statusFilter] } }
  );

  const filteredJobs = jobs?.filter(j => 
    j.customerName.toLowerCase().includes(search.toLowerCase()) || 
    j.serviceType.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6 h-full flex flex-col">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-mono font-bold tracking-tight text-primary uppercase">Dispatch Board</h1>
        <Button className="font-mono uppercase tracking-wider"><Plus className="w-4 h-4 mr-2" /> New Job</Button>
      </div>

      <div className="flex gap-4 items-center bg-card p-4 rounded-lg border shadow-sm">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Search jobs..." 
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
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="in_progress">In Progress</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="return">Return Required</SelectItem>
            <SelectItem value="emergency">Emergency</SelectItem>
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
                  <TableHead className="font-mono uppercase text-xs">Service</TableHead>
                  <TableHead className="font-mono uppercase text-xs">Schedule</TableHead>
                  <TableHead className="font-mono uppercase text-xs">Tech</TableHead>
                  <TableHead className="font-mono uppercase text-xs">Status</TableHead>
                  <TableHead className="font-mono uppercase text-xs text-right">Revenue</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredJobs?.map((job) => (
                  <TableRow key={job.id} className="hover:bg-muted/30 cursor-pointer transition-colors">
                    <TableCell className="font-mono text-xs text-muted-foreground">#{job.id.toString().padStart(4, '0')}</TableCell>
                    <TableCell className="font-medium">{job.customerName}</TableCell>
                    <TableCell>{job.serviceType}</TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="text-sm">{format(new Date(job.scheduledDate), 'MMM d, yyyy')}</span>
                        <span className="text-xs text-muted-foreground">{job.scheduledTime}</span>
                      </div>
                    </TableCell>
                    <TableCell>{job.techName || <span className="text-muted-foreground italic">Unassigned</span>}</TableCell>
                    <TableCell>
                      <Badge variant={
                        job.status === 'completed' ? 'default' : 
                        job.status === 'emergency' ? 'destructive' : 
                        job.status === 'in_progress' ? 'secondary' : 'outline'
                      } className="uppercase text-[10px] tracking-wider">
                        {job.status.replace('_', ' ')}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono">${job.revenue.toLocaleString()}</TableCell>
                  </TableRow>
                ))}
                {!filteredJobs?.length && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-12 text-muted-foreground font-mono text-sm">
                      No matching records found.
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
