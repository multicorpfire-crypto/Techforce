import { Navigate, Route, Routes } from "react-router-dom";
import { AppLayout } from "./components/AppLayout";
import ErrorBoundary from "./components/ErrorBoundary";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { PublicLayout } from "./components/PublicLayout";
import { PublicOnlyRoute } from "./components/PublicOnlyRoute";
import { Toaster } from "./components/ui/sonner";
import { ThemeProvider } from "./contexts/ThemeContext";
import { useAuth } from "./contexts/AuthContext";
import {
  AdminPortalPage,
  AnalyticsPage,
  CatalogPage,
  CustomerDetailPage,
  CustomerPortalPage,
  CustomersPage,
  DashboardPage,
  EmployeesPage,
  GPSTrackingPage,
  EquipmentPage,
  JobDetailPage,
  JobsPage,
  LandingPage,
  LoginPage,
  MessagingPage,
  PricingPage,
  ProfilePage,
  ReportsPage,
  RecurringJobsPage,
  SchedulePage,
  SettingsPage,
  ShopDayCalculatorPage,
  SignupPage,
  SupervisorPortalPage,
  TechPortalPage,
  InvitePage,
  InvitesPage,
  EnquiriesPage,
  ProfitabilityPage,
  InvoicesPage,
  TimeOffPage,
  OpenJobsPage,
  LicensesPage,
  ClockHistoryPage,
  EstimatesPage,
  CalendarPage,
  CustomerJobsPage,
  CustomerNonCompliancePage,
  CustomerInvoicesPage,
  AppointmentCalendarPage,
  TasksPage,
  CustomerRequestsPage,
  CustomerMyRequestsPage,
  DataManagementPage,
  PayrollPage,
  TaxPage,
  AdvancedAnalyticsPage,
  NotificationsPage,
  TechJobsPage,
  TechReturnsPage,
  TeamClockPage,
  ReturnsPage,
  ReschedulePage,
  JobStatusConfigPage,
  ServiceTypeConfigPage,
  CompanyPortalPage,
  JoinPage,
  DeveloperPage,
} from "./pages";
import { NotFoundPage } from "./pages/NotFoundPage";
import { AIAssistant } from "./components/AIAssistant";
import { SessionHydrator } from "./components/SessionHydrator";
import { useEffect } from "react";
import { useMutation } from "convex/react";
import { api } from "./convex/_generated/api";

function ServiceTypeSeedEffect() {
  const seed = useMutation(api.serviceTypes.seed);
  useEffect(() => { seed({}).catch(() => {}); }, []);
  return null;
}

// Guard: superadmin only
function SuperAdminOnly({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  if (user?.role !== "superadmin") return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

// Guard: supervisors and technicians cannot access financial/accounting pages
function ManagerOnly({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  if (user?.role === "supervisor") return <Navigate to="/supervisor" replace />;
  if (user?.role === "technician") return <Navigate to="/tech-portal" replace />;
  return <>{children}</>;
}

// Guard: blocks technicians from pages they shouldn't see
function NotTech({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  if (user?.role === "technician") return <Navigate to="/tech-portal" replace />;
  return <>{children}</>;
}

// Guard: blocks superadmin from org-specific customer/employee data pages
function NotSuperAdmin({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  if (user?.role === "superadmin") return <Navigate to="/admin" replace />;
  return <>{children}</>;
}

// Role-specific portal redirect from /dashboard
function DashboardRoute() {
  const { user } = useAuth();
  if (user?.role === "superadmin") return <Navigate to="/admin" replace />;
  if (user?.role === "supervisor") return <Navigate to="/supervisor" replace />;
  if (user?.role === "technician") return <Navigate to="/tech-portal" replace />;
  if (user?.role === "customer")   return <Navigate to="/customer-portal" replace />;
  return <DashboardPage />;
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light" switchable>
        <Toaster />
        <ServiceTypeSeedEffect />
        <SessionHydrator />
        <Routes>
          {/* Invite / Join links — public, no auth needed */}
          <Route path="/invite" element={<InvitePage />} />
          <Route path="/join"   element={<JoinPage />} />

          {/* Public pages */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<LandingPage />} />
            <Route element={<PublicOnlyRoute />}>
              <Route path="/login"  element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
            </Route>
          </Route>

          {/* Protected pages */}
          <Route element={<ProtectedRoute />}>
            {/* Super Admin portal — full-screen, no AppLayout chrome */}
            <Route path="/admin" element={<SuperAdminOnly><AdminPortalPage /></SuperAdminOnly>} />

            <Route element={<AppLayout />}>
              {/* Universal — all roles */}
              <Route path="/messages" element={<MessagingPage />} />
              <Route path="/profile"  element={<ProfilePage />} />
              <Route path="/settings" element={<SettingsPage />} />

              {/* Operations */}
              <Route path="/dashboard"      element={<DashboardRoute />} />
              <Route path="/schedule"       element={<NotTech><SchedulePage /></NotTech>} />
              <Route path="/estimates"      element={<ManagerOnly><EstimatesPage /></ManagerOnly>} />
              <Route path="/jobs"           element={<NotTech><JobsPage /></NotTech>} />
              <Route path="/jobs/:id"       element={<JobDetailPage />} />
              <Route path="/open-jobs"      element={<NotTech><OpenJobsPage /></NotTech>} />
              <Route path="/recurring-jobs" element={<NotTech><RecurringJobsPage /></NotTech>} />
              <Route path="/calendar"       element={<NotTech><CalendarPage /></NotTech>} />
              <Route path="/appointments"   element={<NotTech><AppointmentCalendarPage /></NotTech>} />

              {/* Management */}
              <Route path="/employees"     element={<NotTech><EmployeesPage /></NotTech>} />
              <Route path="/customers"     element={<NotTech><NotSuperAdmin><CustomersPage /></NotSuperAdmin></NotTech>} />
              <Route path="/customers/:id" element={<NotTech><NotSuperAdmin><CustomerDetailPage /></NotSuperAdmin></NotTech>} />
              <Route path="/catalogs"      element={<NotTech><CatalogPage /></NotTech>} />
              <Route path="/gps-tracking"  element={<NotTech><GPSTrackingPage /></NotTech>} />
              <Route path="/equipment"     element={<NotTech><EquipmentPage /></NotTech>} />
              <Route path="/time-off"      element={<TimeOffPage />} />

              {/* Financial */}
              <Route path="/invoices"        element={<ManagerOnly><InvoicesPage /></ManagerOnly>} />
              <Route path="/shop-calculator" element={<ManagerOnly><ShopDayCalculatorPage /></ManagerOnly>} />
              <Route path="/profitability"   element={<ManagerOnly><ProfitabilityPage /></ManagerOnly>} />
              <Route path="/reports"         element={<ManagerOnly><ReportsPage /></ManagerOnly>} />
              <Route path="/pricing"         element={<ManagerOnly><PricingPage /></ManagerOnly>} />

              {/* Admin */}
              <Route path="/analytics"          element={<ManagerOnly><AnalyticsPage /></ManagerOnly>} />
              <Route path="/advanced-analytics" element={<ManagerOnly><AdvancedAnalyticsPage /></ManagerOnly>} />
              <Route path="/developer"          element={<ManagerOnly><DeveloperPage /></ManagerOnly>} />
              <Route path="/notifications"      element={<NotificationsPage />} />
              <Route path="/invites"            element={<NotTech><InvitesPage /></NotTech>} />
              <Route path="/enquiries"          element={<NotTech><EnquiriesPage /></NotTech>} />

              {/* Licenses & Clock */}
              <Route path="/licenses"      element={<LicensesPage />} />
              <Route path="/clock-history" element={<ClockHistoryPage />} />
              <Route path="/team-clock"    element={<NotTech><TeamClockPage /></NotTech>} />

              {/* Tasks */}
              <Route path="/tasks" element={<NotTech><TasksPage /></NotTech>} />

              {/* Manager-only tools */}
              <Route path="/customer-requests"  element={<ManagerOnly><CustomerRequestsPage /></ManagerOnly>} />
              <Route path="/data-management"    element={<ManagerOnly><DataManagementPage /></ManagerOnly>} />
              <Route path="/payroll"            element={<ManagerOnly><PayrollPage /></ManagerOnly>} />
              <Route path="/tax"               element={<ManagerOnly><TaxPage /></ManagerOnly>} />
              <Route path="/returns"            element={<NotTech><ReturnsPage /></NotTech>} />
              <Route path="/reschedules"        element={<NotTech><ReschedulePage /></NotTech>} />
              <Route path="/job-status-config"  element={<ManagerOnly><JobStatusConfigPage /></ManagerOnly>} />
              <Route path="/service-type-config" element={<ManagerOnly><ServiceTypeConfigPage /></ManagerOnly>} />
              <Route path="/company"            element={<ManagerOnly><CompanyPortalPage /></ManagerOnly>} />

              {/* Role portals */}
              <Route path="/tech-portal"              element={<TechPortalPage />} />
              <Route path="/tech-jobs"                element={<TechJobsPage />} />
              <Route path="/tech-returns"             element={<TechReturnsPage />} />
              <Route path="/supervisor"               element={<SupervisorPortalPage />} />
              <Route path="/customer-portal"          element={<CustomerPortalPage />} />
              <Route path="/customer-jobs"            element={<CustomerJobsPage />} />
              <Route path="/customer-non-compliance"  element={<CustomerNonCompliancePage />} />
              <Route path="/customer-invoices"        element={<CustomerInvoicesPage />} />
              <Route path="/customer-my-requests"     element={<CustomerMyRequestsPage />} />
            </Route>
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
