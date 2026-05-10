import { useState } from "react";
import { useParams, useLocation } from "wouter";
import { useAcceptInvite } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import { setSession } from "@/lib/session";

export function AcceptInvite() {
  const params = useParams<{ token: string }>();
  const [, setLocation] = useLocation();
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const accept = useAcceptInvite();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !password || !params.token) return;

    accept.mutate({
      token: params.token,
      data: { name, password }
    }, {
      onSuccess: (sessionUser) => {
        setSession({
          role: sessionUser.role,
          userId: sessionUser.id,
          userName: sessionUser.name,
          employeeId: sessionUser.employeeId || undefined,
          customerId: sessionUser.customerId || undefined,
        });
        
        // Route to the appropriate portal
        if (sessionUser.role === 'manager') setLocation("/manager");
        else if (sessionUser.role === 'supervisor') setLocation("/supervisor");
        else if (sessionUser.role === 'technician') setLocation("/technician");
        else if (sessionUser.role === 'customer') setLocation("/customer");
        else setLocation("/");
      },
      onError: (err: any) => {
        setError(err.message || "Failed to accept invite. Token may be expired.");
      }
    });
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
      <div className="mb-8 text-center">
        <h1 className="text-4xl font-mono font-bold tracking-tight text-primary">FieldCommand</h1>
        <p className="text-muted-foreground mt-2 font-mono text-sm uppercase tracking-widest">Portal Registration</p>
      </div>

      <Card className="w-full max-w-md shadow-xl border-border bg-card">
        <CardHeader>
          <CardTitle>Activate Account</CardTitle>
          <CardDescription>Enter your details to initialize your portal access.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3 bg-destructive/10 text-destructive text-sm rounded border border-destructive/20 font-mono">
                {error}
              </div>
            )}
            
            <div className="space-y-2">
              <Label>Full Name / Company Name</Label>
              <Input 
                required 
                placeholder="John Doe" 
                value={name}
                onChange={e => setName(e.target.value)}
              />
            </div>
            
            <div className="space-y-2">
              <Label>Secure Password</Label>
              <Input 
                required 
                type="password" 
                value={password}
                onChange={e => setPassword(e.target.value)}
              />
            </div>

            <Button 
              type="submit"
              className="w-full font-mono uppercase tracking-wider mt-4" 
              size="lg" 
              disabled={accept.isPending || !name || !password}
            >
              {accept.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Initialize Access
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
