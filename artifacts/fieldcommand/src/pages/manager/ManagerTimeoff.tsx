import { useState } from "react";
import { useListTimeoff, useReviewTimeoff } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { format } from "date-fns";
import { Loader2, Check, X } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { getListTimeoffQueryKey } from "@workspace/api-client-react";

export function ManagerTimeoff() {
  const { data: timeoff, isLoading } = useListTimeoff({ query: { status: "pending" } });
  const reviewTimeoff = useReviewTimeoff();
  const queryClient = useQueryClient();

  const handleReview = (id: number, decision: "approved" | "denied") => {
    reviewTimeoff.mutate({
      params: { id },
      data: { decision }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListTimeoffQueryKey() });
      }
    });
  };

  return (
    <div className="space-y-6 h-full flex flex-col">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-mono font-bold tracking-tight text-primary uppercase">Time-Off Requests</h1>
      </div>

      <Card className="flex-1 overflow-hidden flex flex-col">
        <CardContent className="p-0 flex-1 overflow-auto">
          {isLoading ? (
            <div className="flex h-32 items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
          ) : (
            <Table>
              <TableHeader className="bg-muted/50 sticky top-0 z-10">
                <TableRow>
                  <TableHead className="font-mono uppercase text-xs">Employee</TableHead>
                  <TableHead className="font-mono uppercase text-xs">Type</TableHead>
                  <TableHead className="font-mono uppercase text-xs">Dates</TableHead>
                  <TableHead className="font-mono uppercase text-xs">Reason</TableHead>
                  <TableHead className="font-mono uppercase text-xs text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {timeoff?.map((req) => (
                  <TableRow key={req.id} className="hover:bg-muted/30">
                    <TableCell className="font-medium">{req.employeeName}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="uppercase text-[10px] bg-secondary/50">
                        {req.type.replace('_', ' ')}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">
                        {format(new Date(req.startDate), 'MMM d')} - {format(new Date(req.endDate), 'MMM d, yyyy')}
                      </div>
                    </TableCell>
                    <TableCell className="max-w-xs truncate text-sm">{req.reason}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button 
                          size="sm" 
                          variant="outline" 
                          className="bg-green-500/10 text-green-600 hover:bg-green-500/20 hover:text-green-700 border-green-500/20"
                          onClick={() => handleReview(req.id, "approved")}
                          disabled={reviewTimeoff.isPending}
                        >
                          <Check className="w-4 h-4 mr-1" /> Approve
                        </Button>
                        <Button 
                          size="sm" 
                          variant="outline" 
                          className="bg-destructive/10 text-destructive hover:bg-destructive/20 border-destructive/20"
                          onClick={() => handleReview(req.id, "denied")}
                          disabled={reviewTimeoff.isPending}
                        >
                          <X className="w-4 h-4 mr-1" /> Deny
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {!timeoff?.length && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-12 text-muted-foreground font-mono text-sm">
                      No pending time-off requests.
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
