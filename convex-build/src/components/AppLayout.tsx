import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import {
  LayoutDashboard, Users, Building2, Briefcase, FileText, ListTodo,
  Calendar, Clock, Truck, CheckSquare, CalendarDays, RefreshCw,
  Database, TrendingUp, LogOut, Flame, MessageSquare, ClipboardList,
} from "lucide-react";
import { cn } from "../lib/utils";

type NavItem = { label: string; href: string; icon: React.ElementType; roles?: string[] };

const NAV: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Employees", href: "/employees", icon: Users, roles: ["manager"] },
  { label: "Customers", href: "/customers", icon: Building2, roles: ["manager"] },
  { label: "Jobs", href: "/jobs", icon: Briefcase },
  { label: "Open Jobs", href: "/open-jobs", icon: ListTodo, roles: ["manager"] },
  { label: "Schedule", href: "/schedule", icon: Calendar },
  { label: "Invoices", href: "/invoices", icon: FileText, roles: ["manager"] },
  { label: "Appointments", href: "/appointments", icon: CalendarDays },
  { label: "Tasks", href: "/tasks", icon: CheckSquare },
  { label: "Time Off", href: "/time-off", icon: Clock },
  { label: "Fleet / GPS", href: "/vans", icon: Truck, roles: ["manager"] },
  { label: "Recurring Jobs", href: "/recurring", icon: RefreshCw, roles: ["manager"] },
  { label: "P&L Engine", href: "/profitability", icon: TrendingUp, roles: ["manager"] },
  { label: "Data Management", href: "/data-management", icon: Database, roles: ["manager"] },
  { label: "AI Messages", href: "/messages", icon: MessageSquare },
];

export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const visibleNav = NAV.filter(item =>
    !item.roles || (user && item.roles.includes(user.role))
  );

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className="w-56 bg-white border-r flex flex-col shrink-0">
        <div className="flex items-center gap-2 px-4 py-4 border-b">
          <div className="size-8 bg-red-600 rounded-lg flex items-center justify-center">
            <Flame className="size-4 text-white" />
          </div>
          <div>
            <p className="text-sm font-bold leading-tight">TechForce Pro</p>
            <p className="text-[10px] text-gray-500 leading-tight">Multicorp Fire Protection</p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto py-2 px-2">
          {visibleNav.map(item => (
            <NavLink
              key={item.href}
              to={item.href}
              className={({ isActive }) => cn(
                "flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm mb-0.5 transition-colors",
                isActive
                  ? "bg-red-50 text-red-700 font-medium"
                  : "text-gray-600 hover:bg-gray-100"
              )}
            >
              <item.icon className="size-4 shrink-0" />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t">
          <div className="flex items-center gap-2 mb-2 px-2">
            <div className="size-7 rounded-full bg-red-100 flex items-center justify-center text-xs font-bold text-red-700">
              {user?.name?.split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2)}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium truncate">{user?.name}</p>
              <p className="text-[10px] text-gray-500 capitalize">{user?.role}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-gray-500 hover:bg-gray-100 transition-colors"
          >
            <LogOut className="size-4" /> Sign out
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-auto">
        <div className="p-6 min-h-full">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
