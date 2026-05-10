import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import PortalSelector from "@/pages/PortalSelector";
import { AcceptInvite } from "@/pages/AcceptInvite";

// Layout
import { PortalLayout } from "@/components/layout/PortalLayout";

// Manager Pages
import { ManagerDashboard } from "@/pages/manager/ManagerDashboard";
import { ManagerJobs } from "@/pages/manager/ManagerJobs";
import { ManagerEstimates } from "@/pages/manager/ManagerEstimates";
import { ManagerInvoices } from "@/pages/manager/ManagerInvoices";
import { ManagerCustomers } from "@/pages/manager/ManagerCustomers";
import { ManagerEmployees } from "@/pages/manager/ManagerEmployees";
import { ManagerMessages } from "@/pages/manager/ManagerMessages";
import { ManagerTimeoff } from "@/pages/manager/ManagerTimeoff";
import { ManagerProfitability } from "@/pages/manager/ManagerProfitability";
import { ManagerInvites } from "@/pages/manager/ManagerInvites";

// Supervisor Pages
import { SupervisorDashboard } from "@/pages/supervisor/SupervisorDashboard";
import { SupervisorJobs } from "@/pages/supervisor/SupervisorJobs";
import { SupervisorMessages } from "@/pages/supervisor/SupervisorMessages";

// Tech Pages
import { TechDashboard } from "@/pages/technician/TechDashboard";
import { TechTimeoff } from "@/pages/technician/TechTimeoff";
import { TechMessages } from "@/pages/technician/TechMessages";

// Customer Pages
import { CustomerDashboard } from "@/pages/customer/CustomerDashboard";
import { CustomerInvoices } from "@/pages/customer/CustomerInvoices";
import { CustomerJobs } from "@/pages/customer/CustomerJobs";
import { CustomerMessages } from "@/pages/customer/CustomerMessages";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    }
  }
});

function Router() {
  return (
    <Switch>
      <Route path="/" component={PortalSelector} />
      <Route path="/accept-invite/:token" component={AcceptInvite} />
      
      {/* Manager Routes */}
      <Route path="/manager">
        <PortalLayout><ManagerDashboard /></PortalLayout>
      </Route>
      <Route path="/manager/jobs">
        <PortalLayout><ManagerJobs /></PortalLayout>
      </Route>
      <Route path="/manager/estimates">
        <PortalLayout><ManagerEstimates /></PortalLayout>
      </Route>
      <Route path="/manager/invoices">
        <PortalLayout><ManagerInvoices /></PortalLayout>
      </Route>
      <Route path="/manager/customers">
        <PortalLayout><ManagerCustomers /></PortalLayout>
      </Route>
      <Route path="/manager/employees">
        <PortalLayout><ManagerEmployees /></PortalLayout>
      </Route>
      <Route path="/manager/messages">
        <PortalLayout><ManagerMessages /></PortalLayout>
      </Route>
      <Route path="/manager/timeoff">
        <PortalLayout><ManagerTimeoff /></PortalLayout>
      </Route>
      <Route path="/manager/profitability">
        <PortalLayout><ManagerProfitability /></PortalLayout>
      </Route>
      <Route path="/manager/invites">
        <PortalLayout><ManagerInvites /></PortalLayout>
      </Route>

      {/* Supervisor Routes */}
      <Route path="/supervisor">
        <PortalLayout><SupervisorDashboard /></PortalLayout>
      </Route>
      <Route path="/supervisor/jobs">
        <PortalLayout><SupervisorJobs /></PortalLayout>
      </Route>
      <Route path="/supervisor/messages">
        <PortalLayout><SupervisorMessages /></PortalLayout>
      </Route>

      {/* Tech Routes */}
      <Route path="/technician">
        <PortalLayout><TechDashboard /></PortalLayout>
      </Route>
      <Route path="/technician/timeoff">
        <PortalLayout><TechTimeoff /></PortalLayout>
      </Route>
      <Route path="/technician/messages">
        <PortalLayout><TechMessages /></PortalLayout>
      </Route>

      {/* Customer Routes */}
      <Route path="/customer">
        <PortalLayout><CustomerDashboard /></PortalLayout>
      </Route>
      <Route path="/customer/invoices">
        <PortalLayout><CustomerInvoices /></PortalLayout>
      </Route>
      <Route path="/customer/jobs">
        <PortalLayout><CustomerJobs /></PortalLayout>
      </Route>
      <Route path="/customer/messages">
        <PortalLayout><CustomerMessages /></PortalLayout>
      </Route>

      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
