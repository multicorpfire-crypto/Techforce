import { Link, useLocation } from "wouter";
import { useSession, clearSession } from "@/lib/session";
import { Button } from "@/components/ui/button";
import { LogOut, LayoutDashboard, Briefcase, FileText, Users, DollarSign, MessageSquare, CalendarOff, LineChart, Send } from "lucide-react";

interface SidebarProps {
  role: string;
}

export function PortalLayout({ children }: { children: React.ReactNode }) {
  const session = useSession();
  const [, setLocation] = useLocation();

  if (!session) {
    setLocation("/");
    return null;
  }

  const handleLogout = () => {
    clearSession();
    setLocation("/");
  };

  const navLinks = {
    manager: [
      { href: "/manager", label: "Dashboard", icon: LayoutDashboard },
      { href: "/manager/jobs", label: "Jobs", icon: Briefcase },
      { href: "/manager/estimates", label: "Estimates", icon: FileText },
      { href: "/manager/invoices", label: "Invoices", icon: DollarSign },
      { href: "/manager/customers", label: "Customers", icon: Users },
      { href: "/manager/employees", label: "Employees", icon: Users },
      { href: "/manager/messages", label: "Messages", icon: MessageSquare },
      { href: "/manager/timeoff", label: "Time-Off", icon: CalendarOff },
      { href: "/manager/profitability", label: "Profitability", icon: LineChart },
      { href: "/manager/invites", label: "Invites", icon: Send },
    ],
    supervisor: [
      { href: "/supervisor", label: "Dashboard", icon: LayoutDashboard },
      { href: "/supervisor/jobs", label: "Jobs", icon: Briefcase },
      { href: "/supervisor/messages", label: "Messages", icon: MessageSquare },
    ],
    technician: [
      { href: "/technician", label: "My Schedule", icon: CalendarOff },
      { href: "/technician/timeoff", label: "Time Off", icon: CalendarOff },
      { href: "/technician/messages", label: "Messages", icon: MessageSquare },
    ],
    customer: [
      { href: "/customer", label: "Dashboard", icon: LayoutDashboard },
      { href: "/customer/invoices", label: "Invoices", icon: DollarSign },
      { href: "/customer/jobs", label: "Service History", icon: Briefcase },
      { href: "/customer/messages", label: "Messages", icon: MessageSquare },
    ],
  };

  const links = navLinks[session.role as keyof typeof navLinks] || [];

  return (
    <div className="flex h-screen w-full bg-background overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 border-r border-sidebar-border bg-sidebar text-sidebar-foreground flex flex-col">
        <div className="h-16 flex items-center px-6 border-b border-sidebar-border">
          <div className="font-mono text-xl font-bold tracking-tight text-primary">FieldCommand</div>
        </div>
        <div className="flex-1 overflow-y-auto py-4">
          <nav className="space-y-1 px-3">
            {links.map((link) => (
              <Link key={link.href} href={link.href}>
                <div className="flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md hover:bg-sidebar-accent hover:text-sidebar-accent-foreground cursor-pointer transition-colors">
                  <link.icon className="h-4 w-4" />
                  {link.label}
                </div>
              </Link>
            ))}
          </nav>
        </div>
        <div className="p-4 border-t border-sidebar-border">
          <div className="flex items-center justify-between mb-4">
            <div className="flex flex-col">
              <span className="text-sm font-semibold truncate max-w-[140px]">{session.userName}</span>
              <span className="text-xs text-sidebar-foreground/60 capitalize">{session.role}</span>
            </div>
            <Button variant="ghost" size="icon" onClick={handleLogout} className="text-sidebar-foreground hover:text-white">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto p-6 md:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
