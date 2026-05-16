import type { Doc } from "@/convex/_generated/dataModel";

/** Job document as returned by api.jobs.list (includes joined names). */
export type ConvexJob = Doc<"jobs"> & {
  customerName: string;
  employeeName: string | null;
};

/** Customer document as returned by api.customers.list. */
export type ConvexCustomer = Doc<"customers">;

/** Invoice document as returned by api.invoices.list (includes joined names). */
export type ConvexInvoice = Doc<"invoices"> & {
  customerName: string;
  techName: string | null;
};

/** Employee document as returned by api.employees.list. */
export type ConvexEmployee = Doc<"employees">;

/** Service-request document as returned by api.serviceRequests.list. */
export type ConvexServiceRequest = Doc<"serviceRequests"> & {
  customerName: string;
};

/** Recurring schedule document as returned by api.recurringSchedules.list. */
export type ConvexRecurringSchedule = Doc<"recurringSchedules">;

/** Time-off request document as returned by api.timeoff.list. */
export type ConvexTimeOff = Doc<"timeOffRequests">;
