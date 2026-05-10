import { Router, type IRouter } from "express";
import healthRouter from "./health";

// FieldCommand routes (registered first — these are the primary API)
import fcInvitesRouter from "./fc-invites";
import fcDashboardRouter from "./fc-dashboard";
import fcActivityRouter from "./fc-activity";
import fcProfitabilityRouter from "./fc-profitability";
import fcJobsRouter from "./fc-jobs";
import fcEmployeesRouter from "./fc-employees";
import fcCustomersRouter from "./fc-customers";
import fcEstimatesRouter from "./fc-estimates";
import fcInvoicesRouter from "./fc-invoices";
import fcSchedulesRouter from "./fc-schedules";
import fcMessagesRouter from "./fc-messages";
import fcTimeoffRouter from "./fc-timeoff";

// TechForce Pro legacy routes (prefixed to avoid conflicts)
import legacyEmployeesRouter from "./employees";
import legacyCustomersRouter from "./customers";
import legacyJobsRouter from "./jobs";
import openJobsRouter from "./open-jobs";
import legacySchedulesRouter from "./schedules";
import legacyTimeOffRouter from "./timeoff";
import legacyInvoicesRouter from "./invoices";
import dashboardRouter from "./dashboard";

const router: IRouter = Router();

// Health
router.use(healthRouter);

// ─── FieldCommand Routes ─────────────────────────────────────────────────────
// Auth & invites
router.use(fcInvitesRouter);
// Dashboard & analytics
router.use(fcDashboardRouter);
router.use(fcActivityRouter);
router.use(fcProfitabilityRouter);
// Jobs — dispatch must be before /:id
router.use(fcJobsRouter);
// Employees, customers, estimates, invoices
router.use(fcEmployeesRouter);
router.use(fcCustomersRouter);
router.use(fcEstimatesRouter);
router.use(fcInvoicesRouter);
// Schedules, messaging, time off
router.use(fcSchedulesRouter);
router.use(fcMessagesRouter);
router.use(fcTimeoffRouter);

// ─── TechForce Pro Legacy Routes (under /tfp prefix) ─────────────────────────
const tfp = Router();
tfp.use(dashboardRouter);
tfp.use(legacyEmployeesRouter);
tfp.use(legacyCustomersRouter);
tfp.use(legacyJobsRouter);
tfp.use(openJobsRouter);
tfp.use(legacySchedulesRouter);
tfp.use(legacyTimeOffRouter);
tfp.use(legacyInvoicesRouter);
router.use("/tfp", tfp);

export default router;
