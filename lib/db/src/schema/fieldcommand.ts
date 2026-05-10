import {
  pgTable,
  serial,
  text,
  integer,
  decimal,
  boolean,
  timestamp,
  date,
  jsonb,
} from "drizzle-orm/pg-core";

// ── FC EMPLOYEES ─────────────────────────────────────────────────────────────
export const fcEmployeesTable = pgTable("fc_employees", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email"),
  phone: text("phone"),
  role: text("role").notNull().default("technician"),
  certType: text("cert_type").notNull().default("helper"),
  salary: decimal("salary", { precision: 10, scale: 2 }).notNull().default("0"),
  billableRate: decimal("billable_rate", { precision: 10, scale: 2 }).notNull().default("0"),
  shopDaysAllowed: integer("shop_days_allowed").notNull().default(5),
  shopDaysUsedYtd: integer("shop_days_used_ytd").notNull().default(0),
  utilizationPct: decimal("utilization_pct", { precision: 5, scale: 2 }).notNull().default("0"),
  status: text("status").notNull().default("active"),
  hireDate: date("hire_date"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type FcEmployee = typeof fcEmployeesTable.$inferSelect;

// ── FC CUSTOMERS ─────────────────────────────────────────────────────────────
export const fcCustomersTable = pgTable("fc_customers", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  type: text("type").notNull().default("Commercial"),
  contact: text("contact").notNull(),
  phone: text("phone").notNull(),
  email: text("email"),
  address: text("address").notNull(),
  contractStatus: text("contract_status").notNull().default("active"),
  contractExpiry: date("contract_expiry"),
  revenueYtd: decimal("revenue_ytd", { precision: 10, scale: 2 }).notNull().default("0"),
  jobCount: integer("job_count").notNull().default(0),
  extinguisherRate: decimal("extinguisher_rate", { precision: 10, scale: 2 }),
  suppressionRate: decimal("suppression_rate", { precision: 10, scale: 2 }),
  sprinklerRate: decimal("sprinkler_rate", { precision: 10, scale: 2 }),
  exitLightRate: decimal("exit_light_rate", { precision: 10, scale: 2 }),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type FcCustomer = typeof fcCustomersTable.$inferSelect;

// ── FC JOBS ──────────────────────────────────────────────────────────────────
export const fcJobsTable = pgTable("fc_jobs", {
  id: serial("id").primaryKey(),
  customerId: integer("customer_id").notNull(),
  employeeId: integer("employee_id"),
  serviceType: text("service_type").notNull(),
  description: text("description"),
  scheduledDate: date("scheduled_date").notNull(),
  scheduledTime: text("scheduled_time").notNull().default("09:00"),
  status: text("status").notNull().default("pending"),
  priority: text("priority").notNull().default("medium"),
  revenue: decimal("revenue", { precision: 10, scale: 2 }).notNull().default("0"),
  certRequired: text("cert_required").notNull().default("any"),
  recurring: boolean("recurring").notNull().default(false),
  recurringInterval: text("recurring_interval"),
  notes: text("notes"),
  completedAt: timestamp("completed_at"),
  invoiceId: integer("invoice_id"),
  estimateId: integer("estimate_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type FcJob = typeof fcJobsTable.$inferSelect;

// ── FC ESTIMATES ─────────────────────────────────────────────────────────────
export const fcEstimatesTable = pgTable("fc_estimates", {
  id: serial("id").primaryKey(),
  customerId: integer("customer_id").notNull(),
  contact: text("contact"),
  techName: text("tech_name").notNull(),
  status: text("status").notNull().default("draft"),
  created: date("created").notNull(),
  validUntil: date("valid_until").notNull(),
  sentDate: date("sent_date"),
  acceptedDate: date("accepted_date"),
  lineItems: jsonb("line_items")
    .$type<Array<{ id: number; service: string; description: string; qty: number; unitPrice: number; total: number }>>()
    .notNull()
    .default([]),
  subtotal: decimal("subtotal", { precision: 10, scale: 2 }).notNull().default("0"),
  taxPct: decimal("tax_pct", { precision: 5, scale: 2 }).notNull().default("6"),
  total: decimal("total", { precision: 10, scale: 2 }).notNull().default("0"),
  notes: text("notes"),
  convertedJobId: integer("converted_job_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type FcEstimate = typeof fcEstimatesTable.$inferSelect;

// ── FC INVOICES ──────────────────────────────────────────────────────────────
export const fcInvoicesTable = pgTable("fc_invoices", {
  id: serial("id").primaryKey(),
  customerId: integer("customer_id").notNull(),
  techName: text("tech_name").notNull(),
  jobId: integer("job_id"),
  estimateId: integer("estimate_id"),
  status: text("status").notNull().default("draft"),
  issued: date("issued").notNull(),
  due: date("due").notNull(),
  paidDate: date("paid_date"),
  paymentMethod: text("payment_method"),
  lineItems: jsonb("line_items")
    .$type<Array<{ id: number; service: string; description: string; qty: number; unitPrice: number; total: number }>>()
    .notNull()
    .default([]),
  subtotal: decimal("subtotal", { precision: 10, scale: 2 }).notNull().default("0"),
  taxPct: decimal("tax_pct", { precision: 5, scale: 2 }).notNull().default("6"),
  total: decimal("total", { precision: 10, scale: 2 }).notNull().default("0"),
  notes: text("notes"),
  reminderSent: boolean("reminder_sent").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type FcInvoice = typeof fcInvoicesTable.$inferSelect;

// ── FC MESSAGES / THREADS ────────────────────────────────────────────────────
export const fcThreadsTable = pgTable("fc_threads", {
  id: serial("id").primaryKey(),
  participant1Id: integer("participant1_id").notNull(),
  participant1Name: text("participant1_name").notNull(),
  participant1Role: text("participant1_role").notNull(),
  participant2Id: integer("participant2_id").notNull(),
  participant2Name: text("participant2_name").notNull(),
  participant2Role: text("participant2_role").notNull(),
  lastMessage: text("last_message").notNull().default(""),
  lastMessageAt: timestamp("last_message_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type FcThread = typeof fcThreadsTable.$inferSelect;

export const fcMessagesTable = pgTable("fc_messages", {
  id: serial("id").primaryKey(),
  threadId: integer("thread_id").notNull(),
  senderId: integer("sender_id").notNull(),
  senderName: text("sender_name").notNull(),
  senderRole: text("sender_role").notNull(),
  recipientId: integer("recipient_id").notNull(),
  recipientName: text("recipient_name").notNull(),
  body: text("body").notNull(),
  read: boolean("read").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type FcMessage = typeof fcMessagesTable.$inferSelect;

// ── FC TIME OFF ──────────────────────────────────────────────────────────────
export const fcTimeoffTable = pgTable("fc_timeoff", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull(),
  type: text("type").notNull().default("time_off"),
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  status: text("status").notNull().default("pending"),
  reason: text("reason").notNull(),
  reviewedBy: text("reviewed_by"),
  reviewNote: text("review_note"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type FcTimeoff = typeof fcTimeoffTable.$inferSelect;

// ── FC INVITES ───────────────────────────────────────────────────────────────
export const fcInvitesTable = pgTable("fc_invites", {
  id: serial("id").primaryKey(),
  email: text("email").notNull(),
  role: text("role").notNull(),
  status: text("status").notNull().default("pending"),
  token: text("token").notNull(),
  linkedId: integer("linked_id"),
  linkedName: text("linked_name"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type FcInvite = typeof fcInvitesTable.$inferSelect;

// ── FC ACTIVITY ──────────────────────────────────────────────────────────────
export const fcActivityTable = pgTable("fc_activity", {
  id: serial("id").primaryKey(),
  type: text("type").notNull(),
  description: text("description").notNull(),
  actorName: text("actor_name").notNull(),
  actorRole: text("actor_role").notNull(),
  linkedId: integer("linked_id"),
  linkedType: text("linked_type"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type FcActivity = typeof fcActivityTable.$inferSelect;

// ── FC PORTAL USERS ──────────────────────────────────────────────────────────
export const fcPortalUsersTable = pgTable("fc_portal_users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull(),
  employeeId: integer("employee_id"),
  customerId: integer("customer_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type FcPortalUser = typeof fcPortalUsersTable.$inferSelect;
