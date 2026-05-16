export type NotificationLevel = "info" | "success" | "warning" | "error";
export type NotificationCategory = "job" | "schedule" | "customer" | "invoice" | "system" | "alert";

export interface Notification {
  id: string;
  type: NotificationLevel;
  category: NotificationCategory;
  title: string;
  message: string;
  timestamp: Date;
  read: boolean;
  actionUrl?: string;
  actionLabel?: string;
}

export interface NotificationPreference {
  category: NotificationCategory;
  enabled: boolean;
  inApp: boolean;
  email: boolean;
  sms: boolean;
}

export function createNotification(
  category: NotificationCategory,
  type: NotificationLevel,
  title: string,
  message: string,
  actionUrl?: string,
  actionLabel?: string
): Notification {
  return {
    id: `notif-${Date.now()}-${Math.random()}`,
    type,
    category,
    title,
    message,
    timestamp: new Date(),
    read: false,
    actionUrl,
    actionLabel,
  };
}

type SmartNotificationEvent =
  | { type: "job-completed";    jobId: number; customerName: string; revenue: string | number }
  | { type: "job-overdue";      jobId: number; dueDate: string }
  | { type: "schedule-conflict"; employeeName: string; date: string }
  | { type: "customer-inactive"; customerName: string; customerId: number; daysSinceJob: number }
  | { type: "invoice-unpaid";   invoiceNumber: string; invoiceId: number; daysOverdue: number; amount: string | number }
  | { type: "low-inventory";    itemName: string; quantity: number }
  | { type: "crew-available";   crewName: string };

export function generateSmartNotifications(event: SmartNotificationEvent): Notification[] {
  const notifications: Notification[] = [];

  switch (event.type) {
    case "job-completed":
      notifications.push(createNotification(
        "job", "success", "Job Completed",
        `Job #${event.jobId} for ${event.customerName} has been completed successfully.`,
        `/jobs/${event.jobId}`, "View Job"
      ));
      if (Number(event.revenue) > 1500) {
        notifications.push(createNotification(
          "alert", "success", "High-Value Job Completed",
          `High-value job completed worth $${event.revenue}. Revenue milestone reached!`,
          "/invoices", "View Invoices"
        ));
      }
      break;

    case "job-overdue":
      notifications.push(createNotification(
        "job", "error", "Job Overdue",
        `Job #${event.jobId} is now overdue (due: ${event.dueDate})`,
        `/jobs/${event.jobId}`, "Take Action"
      ));
      break;

    case "schedule-conflict":
      notifications.push(createNotification(
        "schedule", "warning", "Schedule Conflict",
        `Employee ${event.employeeName} has overlapping jobs scheduled for ${event.date}`,
        "/schedule", "Review Schedule"
      ));
      break;

    case "customer-inactive":
      notifications.push(createNotification(
        "customer", "warning", "Inactive Customer",
        `Customer ${event.customerName} hasn't had any jobs in ${event.daysSinceJob} days`,
        `/customers/${event.customerId}`, "Reach Out"
      ));
      break;

    case "invoice-unpaid":
      notifications.push(createNotification(
        "invoice", "warning", "Invoice Overdue",
        `Invoice #${event.invoiceNumber} is now ${event.daysOverdue} days overdue ($${event.amount})`,
        `/invoices/${event.invoiceId}`, "Send Reminder"
      ));
      break;

    case "low-inventory":
      notifications.push(createNotification(
        "system", "warning", "Low Inventory Alert",
        `${event.itemName} inventory is running low (${event.quantity} units remaining)`,
        "/inventory", "Reorder"
      ));
      break;

    case "crew-available":
      notifications.push(createNotification(
        "job", "info", "Crew Available",
        `Team ${event.crewName} is now available for assignments`,
        "/jobs", "Assign Jobs"
      ));
      break;
  }

  return notifications;
}

export function getNotificationIcon(level: NotificationLevel): string {
  switch (level) {
    case "success": return "CheckCircle2";
    case "error":   return "AlertCircle";
    case "warning": return "AlertTriangle";
    case "info":
    default:        return "Info";
  }
}

export function getNotificationColor(level: NotificationLevel): string {
  switch (level) {
    case "success": return "text-emerald-600 dark:text-emerald-400";
    case "error":   return "text-red-600 dark:text-red-400";
    case "warning": return "text-amber-600 dark:text-amber-400";
    case "info":
    default:        return "text-blue-600 dark:text-blue-400";
  }
}

export function formatNotificationTime(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}

export function filterNotifications(
  notifications: Notification[],
  category?: NotificationCategory,
  unreadOnly: boolean = false
): Notification[] {
  return notifications.filter(n => {
    if (unreadOnly && n.read) return false;
    if (category && n.category !== category) return false;
    return true;
  });
}

export function getNotificationSummary(notifications: Notification[]): {
  total: number;
  unread: number;
  byLevel: Record<NotificationLevel, number>;
  byCategory: Record<NotificationCategory, number>;
} {
  const summary = {
    total: notifications.length,
    unread: notifications.filter(n => !n.read).length,
    byLevel: { info: 0, success: 0, warning: 0, error: 0 } as Record<NotificationLevel, number>,
    byCategory: { job: 0, schedule: 0, customer: 0, invoice: 0, system: 0, alert: 0 } as Record<NotificationCategory, number>,
  };
  notifications.forEach(n => {
    summary.byLevel[n.type]++;
    summary.byCategory[n.category]++;
  });
  return summary;
}
