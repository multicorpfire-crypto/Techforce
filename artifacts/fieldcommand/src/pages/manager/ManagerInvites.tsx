import { useState } from "react";
import { useListInvites, useCreateInvite, getListInvitesQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { format } from "date-fns";
import { Loader2, Send } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

export function ManagerInvites() {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"supervisor" | "technician" | "customer" | "">("");
  
  const { data: invites, isLoading } = useListInvites();
  const createInvite = useCreateInvite();
  const queryClient = useQueryClient();

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !role) return;

    createInvite.mutate({
      data: { email, role: role as any }
    }, {
      onSuccess: () => {
        setEmail("");
        setRole("");
        queryClient.invalidateQueries({ queryKey: getListInvitesQueryKey() });
      }
    });
  };

  return (
    <div className="space-y-6 h-full flex flex-col">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-mono font-bold tracking-tight text-primary uppercase">System Access</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="md:col-span-1 h-fit">
          <CardHeader>
            <CardTitle>Generate Access Token</CardTitle>
            <CardDescription>Issue a new portal invitation.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleInvite} className="space-y-4">
              <div className="space-y-2">
                <Label>Recipient Email</Label>
                <Input 
                  type="email" 
                  required 
                  placeholder="tech@example.com" 
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Role Assignment</Label>
                <Select value={role} onValueChange={(v: any) => setRole(v)} required>
                  <SelectTrigger>
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="supervisor">Supervisor</SelectItem>
                    <SelectItem value="technician">Technician</SelectItem>
                    <SelectItem value="customer">Customer</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button type="submit" className="w-full font-mono uppercase tracking-wider" disabled={createInvite.isPending || !email || !role}>
                {createInvite.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
                Issue Token
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="md:col-span-2 flex flex-col">
          <CardHeader className="pb-2">
            <CardTitle>Issued Tokens</CardTitle>
          </CardHeader>
          <CardContent className="p-0 flex-1 overflow-auto">
            {isLoading ? (
              <div className="flex h-32 items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
            ) : (
              <Table>
                <TableHeader className="bg-muted/50 sticky top-0 z-10">
                  <TableRow>
                    <TableHead className="font-mono uppercase text-xs">Email</TableHead>
                    <TableHead className="font-mono uppercase text-xs">Role</TableHead>
                    <TableHead className="font-mono uppercase text-xs">Issued</TableHead>
                    <TableHead className="font-mono uppercase text-xs text-right">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invites?.map((invite) => (
                    <TableRow key={invite.id} className="hover:bg-muted/30">
                      <TableCell className="font-medium text-sm">{invite.email}</TableCell>
                      <TableCell className="capitalize text-xs">{invite.role}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{format(new Date(invite.createdAt), 'MMM d, yyyy')}</TableCell>
                      <TableCell className="text-right">
                        <Badge variant={
                          invite.status === 'accepted' ? 'default' : 
                          invite.status === 'expired' ? 'destructive' : 'secondary'
                        } className="uppercase text-[10px]">
                          {invite.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                  {!invites?.length && (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center py-12 text-muted-foreground font-mono text-sm">
                        No invitations issued.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
