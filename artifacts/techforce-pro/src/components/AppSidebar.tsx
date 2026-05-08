import {
  BarChart3,
  Briefcase,
  Building2,
  Calculator,
  CalendarDays,
  CalendarOff,
  ClipboardList,
  DollarSign,
  FileText,
  Flame,
  LayoutDashboard,
  Link as LinkIcon,
  LogOut,
  MessageSquare,
  Moon,
  Navigation,
  Settings,
  Shield,
  Sun,
  TrendingUp,
  UserCircle,
  Users,
  Box,
  Zap,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { Avatar, AvatarFallback } from "./ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "./ui/sidebar";

const managerMainNav = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/schedule", label: "Schedule", icon: CalendarDays },
  { href: "/jobs", label: "Jobs", icon: Briefcase },
  { href: "/open-jobs", label: "Open Jobs & AI Scheduling", icon: Zap },
];

const managerManageNav = [
  { href: "/employees", label: "Employees", icon: Users },
  { href: "/customers", label: "Customers", icon: Building2 },
  { href: "/invoices", label: "Invoices", icon: FileText },
  { href: "/shop-calculator", label: "Shop Calculator", icon: Calculator },
  { href: "/profitability", label: "P&L Engine", icon: TrendingUp },
  { href: "/time-off", label: "Time-Off & Shop Days", icon: CalendarOff },
  { href: "/reports", label: "Reports", icon: BarChart3 },
  { href: "/pricing", label: "Pricing & Contracts", icon: DollarSign },
  { href: "/catalogs", label: "Catalogs", icon: Box },
  { href: "/gps-tracking", label: "GPS Tracking", icon: Navigation },
];

const managerAdminNav = [
  { href: "/invites", label: "Portal Invites", icon: LinkIcon },
  { href: "/enquiries", label: "Enquiries", icon: MessageSquare },
  { href: "/settings", label: "Settings", icon: Settings },
];

const supervisorNav = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/schedule", label: "Schedule", icon: CalendarDays },
  { href: "/supervisor", label: "Supervisor Portal", icon: Shield },
  { href: "/jobs", label: "Jobs", icon: Briefcase },
  { href: "/gps-tracking", label: "GPS Tracking", icon: Navigation },
];

const technicianNav = [
  { href: "/tech-portal", label: "My Schedule", icon: ClipboardList },
  { href: "/time-off", label: "Time-Off & Shop Days", icon: CalendarOff },
  { href: "/settings", label: "Settings", icon: Settings },
];

const customerNav = [
  { href: "/customer-portal", label: "My Portal", icon: UserCircle },
];

function NavLink({
  href,
  label,
  icon: Icon,
  isActive,
}: {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  isActive: boolean;
}) {
  const { setOpenMobile } = useSidebar();
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={isActive}>
        <Link to={href} onClick={() => setOpenMobile(false)}>
          <Icon className="size-4" />
          <span>{label}</span>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

function SidebarHeaderContent() {
  const { setOpenMobile } = useSidebar();
  return (
    <SidebarHeader className="border-b border-sidebar-border">
      <Link
        to="/dashboard"
        onClick={() => setOpenMobile(false)}
        className="flex items-center gap-2.5 px-2 py-1 font-semibold text-lg"
      >
        <div className="size-8 rounded-lg bg-primary flex items-center justify-center">
          <Flame className="size-4 text-primary-foreground" />
        </div>
        <div className="flex flex-col">
          <span className="text-sm font-bold leading-tight">TechForce Pro</span>
          <span className="text-[10px] text-muted-foreground leading-tight">Multicorp Fire Protection</span>
        </div>
      </Link>
    </SidebarHeader>
  );
}

function SidebarNav() {
  const location = useLocation();
  const { user } = useAuth();
  const role = user?.role ?? "manager";

  if (role === "manager") {
    return (
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Operations</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {managerMainNav.map(item => (
                <NavLink key={item.href} href={item.href} label={item.label} icon={item.icon} isActive={location.pathname === item.href} />
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>Management</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {managerManageNav.map(item => (
                <NavLink key={item.href} href={item.href} label={item.label} icon={item.icon} isActive={location.pathname === item.href} />
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>Admin</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {managerAdminNav.map(item => (
                <NavLink key={item.href} href={item.href} label={item.label} icon={item.icon} isActive={location.pathname === item.href} />
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    );
  }

  if (role === "supervisor") {
    return (
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Supervisor</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {supervisorNav.map(item => (
                <NavLink key={item.href} href={item.href} label={item.label} icon={item.icon} isActive={location.pathname === item.href} />
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    );
  }

  if (role === "technician") {
    return (
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Technician</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {technicianNav.map(item => (
                <NavLink key={item.href} href={item.href} label={item.label} icon={item.icon} isActive={location.pathname === item.href} />
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    );
  }

  return (
    <SidebarContent>
      <SidebarGroup>
        <SidebarGroupLabel>Customer Portal</SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu>
            {customerNav.map(item => (
              <NavLink key={item.href} href={item.href} label={item.label} icon={item.icon} isActive={location.pathname === item.href} />
            ))}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    </SidebarContent>
  );
}

function SidebarUserMenu() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme, switchable } = useTheme();
  const { setOpenMobile } = useSidebar();
  const navigate = useNavigate();

  const initials = (user?.name ?? "U").split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();
  const roleLabel = user?.role === "manager" ? "Manager / Admin"
    : user?.role === "supervisor" ? "Supervisor"
    : user?.role === "technician" ? "Technician"
    : "Customer";

  function handleLogout() {
    logout();
    navigate("/");
    setOpenMobile(false);
  }

  return (
    <SidebarFooter className="border-t border-sidebar-border">
      <SidebarMenu>
        <SidebarMenuItem>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <SidebarMenuButton size="lg">
                <Avatar className="size-8">
                  <AvatarFallback className="bg-primary text-primary-foreground text-sm font-medium">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <div className="flex flex-col items-start text-left">
                  <span className="text-sm font-medium truncate">{user?.name ?? "User"}</span>
                  <span className="text-xs text-muted-foreground truncate">{roleLabel}</span>
                </div>
              </SidebarMenuButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="start" className="w-[--radix-dropdown-menu-trigger-width]">
              <DropdownMenuItem asChild>
                <Link to="/settings" onClick={() => setOpenMobile(false)}>
                  <Settings className="size-4" />
                  Settings
                </Link>
              </DropdownMenuItem>
              {switchable && (
                <DropdownMenuItem onClick={toggleTheme}>
                  {theme === "light" ? <Moon className="size-4" /> : <Sun className="size-4" />}
                  {theme === "light" ? "Dark mode" : "Light mode"}
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleLogout} className="text-destructive focus:text-destructive focus:bg-destructive/10">
                <LogOut className="size-4" />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuItem>
      </SidebarMenu>
    </SidebarFooter>
  );
}

export function AppSidebar() {
  return (
    <Sidebar>
      <SidebarHeaderContent />
      <SidebarNav />
      <SidebarUserMenu />
    </Sidebar>
  );
}
