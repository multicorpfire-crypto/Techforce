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
  AnalyticsPage,
  CatalogPage,
  CustomerDetailPage,
  CustomerPortalPage,
  CustomersPage,
  DashboardPage,
  EmployeesPage,
  GPSTrackingPage,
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
} from "./pages";
import { AIAssistant } from "./components/AIAssistant";

// Guard: supervisors cannot access financial/accounting pages
function ManagerOnly({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  if (user?.role === "supervisor") {
    return <Navigate to="/supervisor" replace />;
  }
  return <>{children}</>;
}

// Guard: supervisors should see their own portal, not the manager dashboard
function DashboardRoute() {
  const { user } = useAuth();
  if (user?.role === "supervisor") return <Navigate to="/supervisor" replace />;
  return <DashboardPage />;
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light" switchable>
        <Toaster />
        <Routes>
          {/* Invite link — public, no auth needed */}
          <Route path="/invite" element={<InvitePage />} />

          {/* Public pages */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<LandingPage />} />
            <Route element={<PublicOnlyRoute />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
            </Route>
          </Route>

          {/* Protected pages */}
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              {/* Universal — all roles */}
              <Route path="/messages" element={<MessagingPage />} />
              <Route path="/profile"  element={<ProfilePage />} />
              <Route path="/settings" element={<SettingsPage />} />

              {/* Operations */}
              <Route path="/dashboard" element={<DashboardRoute />} />
              <Route path="/schedule"  element={<SchedulePage />} />
              <Route path="/estimates" element={<ManagerOnly><EstimatesPage /></ManagerOnly>} />
              <Route path="/jobs"      element={<JobsPage />} />
              <Route path="/jobs/:id"  element={<JobDetailPage />} />
              <Route path="/open-jobs"       element={<OpenJobsPage />} />
              <Route path="/recurring-jobs" element={<RecurringJobsPage />} />
              <Route path="/calendar"       element={<CalendarPage />} />
              <Route path="/appointments"   element={<AppointmentCalendarPage />} />

              {/* Management — financial pages restricted from supervisors */}
              <Route path="/employees"        element={<EmployeesPage />} />
              <Route path="/customers"        element={<CustomersPage />} />
              <Route path="/customers/:id"    element={<CustomerDetailPage />} />
              <Route path="/catalogs"         element={<CatalogPage />} />
              <Route path="/gps-tracking"     element={<GPSTrackingPage />} />
              <Route path="/time-off"         element={<TimeOffPage />} />

              {/* Financial — supervisors redirected to dashboard */}
              <Route path="/invoices"         element={<ManagerOnly><InvoicesPage /></ManagerOnly>} />
              <Route path="/shop-calculator"  element={<ManagerOnly><ShopDayCalculatorPage /></ManagerOnly>} />
              <Route path="/profitability"    element={<ManagerOnly><ProfitabilityPage /></ManagerOnly>} />
              <Route path="/reports"          element={<ManagerOnly><ReportsPage /></ManagerOnly>} />
              <Route path="/pricing"          element={<ManagerOnly><PricingPage /></ManagerOnly>} />

              {/* Admin */}
              <Route path="/analytics"  element={<ManagerOnly><AnalyticsPage /></ManagerOnly>} />
              <Route path="/invites"    element={<InvitesPage />} />
              <Route path="/enquiries"  element={<EnquiriesPage />} />

              {/* Licenses & Clock History */}
              <Route path="/licenses"       element={<LicensesPage />} />
              <Route path="/clock-history"  element={<ClockHistoryPage />} />

              {/* Role-specific portals */}
              <Route path="/tech-portal"      element={<TechPortalPage />} />
              <Route path="/supervisor"       element={<SupervisorPortalPage />} />
              <Route path="/customer-portal"           element={<CustomerPortalPage />} />
              <Route path="/customer-jobs"             element={<CustomerJobsPage />} />
              <Route path="/customer-non-compliance"   element={<CustomerNonCompliancePage />} />
              <Route path="/customer-invoices"         element={<CustomerInvoicesPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
