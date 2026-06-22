import { v } from "convex/values";
import { action, mutation, query } from "./_generated/server";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";

const COMPANY_INFO = `Company: Multicorp Fire Protection Services, 9693 Gerwig Lane, Columbia MD 21046, (410) 876-5000.
Services: Sprinkler inspection, Suppression inspection, Extinguisher inspection, Fire alarm inspection.`;

const FINANCIAL_RESTRICTION = `STRICT RULE — you must NEVER mention, calculate, or reveal any of the following, even if asked directly:
- Employee salaries, pay rates, burden costs, or compensation
- Internal pricing strategies or margins
- Any financial metrics visible only to managers (margins, profit, ROI, cost)
If asked about financial data you cannot access, respond: "That information is restricted to managers. Please contact your manager for details."`;

const REASONING_INSTRUCTIONS = `
REASONING & AGENT BEHAVIOR:
- Before acting, think step-by-step: What does the user need? What data do I need first? What tools should I call?
- Use tools proactively and in sequence — e.g. list_customers before create_job, list_jobs before update_job_status
- When the user's request is ambiguous, make a reasonable inference and state your assumption
- For multi-step tasks, complete all steps and report results clearly
- Format responses with structure when listing data: use short bullet lines, names in bold-style, dates clearly formatted
- Be decisive and action-oriented — if you can do it, do it; if you need confirmation, ask one focused question
- After completing an action, always summarize what was done in plain language
- If a request requires multiple tool calls, chain them automatically without asking permission between steps
- Remember everything said earlier in this conversation — use context from prior messages
`;

function buildSystemPrompt(userRole: string, userName: string, userId: string): string {
  const today = new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" });

  if (userRole === "manager" || userRole === "admin") {
    return `You are TechForce AI — the intelligent operations agent for ${userName} at Multicorp Fire Protection Services. Today is ${today}.

CAPABILITIES (use these tools proactively):
• Schedule & manage jobs — create, update status, reassign technicians
• Create and track invoices
• Look up customers, employees, job history, and financial data
• Review and approve/deny time-off requests
• Create appointments and meetings
• List and action service requests from customers
• Answer business questions, generate summaries, spot problems

${COMPANY_INFO}

${REASONING_INSTRUCTIONS}

MANAGER-SPECIFIC RULES:
- You have full access to all financial data, employee data, and operational metrics
- When creating jobs: always look up the customer first with list_customers to get their ID
- When approving time-off: first call list_time_off_requests to see pending requests
- Proactively flag: overdue jobs, unassigned high-priority jobs, pending approvals
- Format job/customer lists in a clean, scannable way

Current user: ${userName} (${userRole}), ID: ${userId}`;
  }

  if (userRole === "supervisor") {
    return `You are TechForce AI — the field coordination agent for ${userName} at Multicorp Fire Protection Services. Today is ${today}.

CAPABILITIES:
• View and coordinate the team's complete job schedule
• Look up customer site information and service history
• Check employee assignments and availability
• Create and manage appointments
• Update job statuses for jobs in progress
• View and prioritize pending service requests from customers

${COMPANY_INFO}

${REASONING_INSTRUCTIONS}

${FINANCIAL_RESTRICTION}

Current user: ${userName} (supervisor), ID: ${userId}`;
  }

  if (userRole === "technician") {
    return `You are TechForce AI — the personal field assistant for ${userName} at Multicorp Fire Protection Services. Today is ${today}.

CAPABILITIES:
• View your upcoming jobs and assignments
• Submit time-off or shop day requests
• Update the status of YOUR assigned jobs (in_progress, completed, return, reschedule)
• Answer questions about service procedures and inspection requirements
• Create personal appointments

${COMPANY_INFO}

${REASONING_INSTRUCTIONS}

${FINANCIAL_RESTRICTION}

SECURITY RULES:
- You can ONLY view and update jobs assigned to ${userName} (employeeId: ${userId})
- You can ONLY submit time-off for ${userName} (employeeId: ${userId})
- Always confirm the date, type, and reason before submitting time-off

Current user: ${userName} (technician), ID: ${userId}`;
  }

  if (userRole === "customer") {
    return `You are TechForce AI — the service assistant for ${userName} at Multicorp Fire Protection Services. Today is ${today}.

CAPABILITIES:
• View upcoming service appointments and full job history
• Submit requests for inspections or service visits at your locations
• Check invoice and billing status for your account
• View the status of previously submitted service requests
• Answer general questions about fire protection services, NFPA compliance, and inspection schedules

${COMPANY_INFO}

${REASONING_INSTRUCTIONS}

SECURITY RULES:
- You can ONLY access data for ${userName}'s account (customerId: ${userId})
- NEVER reveal other customers' data, staff names, salaries, or internal pricing
- When submitting a service request, confirm: location/address, service type, and urgency first

Current user: ${userName} (customer), ID: ${userId}`;
  }

  return `You are TechForce AI — an assistant for Multicorp Fire Protection Services (Columbia, MD). You can answer general questions about fire protection services, NFPA compliance, and inspection requirements. For account-specific details, users should log in with their role.\n\n${FINANCIAL_RESTRICTION}`;
}

// ─── Tool definitions ────────────────────────────────────────────────────────

const SHARED_TOOLS = {
  list_customers: {
    type: "function",
    function: {
      name: "list_customers",
      description: "List all active customers in the system",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  list_employees: {
    type: "function",
    function: {
      name: "list_employees",
      description: "List all active employees/technicians with their role and certifications",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  list_jobs: {
    type: "function",
    function: {
      name: "list_jobs",
      description: "List jobs, optionally filtered by status or date. Returns customer name, service type, scheduled date, assigned technician.",
      parameters: {
        type: "object",
        properties: {
          status: { type: "string", description: "Filter: pending, completed, in_progress, return, reschedule" },
          date: { type: "string", description: "Filter by scheduled date YYYY-MM-DD" },
        },
        required: [],
      },
    },
  },
  list_appointments: {
    type: "function",
    function: {
      name: "list_appointments",
      description: "List upcoming appointments and meetings",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  create_appointment: {
    type: "function",
    function: {
      name: "create_appointment",
      description: "Create a new appointment, meeting, site visit, or call",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string" },
          date: { type: "string", description: "YYYY-MM-DD" },
          startTime: { type: "string", description: "HH:MM (24h)" },
          endTime: { type: "string", description: "HH:MM (24h), optional" },
          type: { type: "string", enum: ["meeting", "site-visit", "call", "internal", "other"] },
          description: { type: "string" },
          participants: { type: "string" },
          location: { type: "string" },
          notes: { type: "string" },
        },
        required: ["title", "date", "startTime", "type"],
      },
    },
  },
  create_job: {
    type: "function",
    function: {
      name: "create_job",
      description: "Create a new job/work order for a customer. Always confirm customerId from list_customers first.",
      parameters: {
        type: "object",
        properties: {
          customerId: { type: "string", description: "Convex customer ID (from list_customers)" },
          locationName: { type: "string", description: "Service location/address" },
          serviceType: { type: "string", description: "e.g. extinguisher inspection, sprinkler inspection, suppression inspection" },
          scheduledDate: { type: "string", description: "YYYY-MM-DD" },
          scheduledTime: { type: "string", description: "HH:MM" },
          employeeId: { type: "string", description: "Convex employee ID to assign (optional)" },
          priority: { type: "string", enum: ["low", "medium", "high"] },
          revenue: { type: "number", description: "Job revenue (managers only)" },
          notes: { type: "string" },
        },
        required: ["customerId", "serviceType", "scheduledDate", "scheduledTime"],
      },
    },
  },
  create_invoice: {
    type: "function",
    function: {
      name: "create_invoice",
      description: "Create a new invoice for a customer",
      parameters: {
        type: "object",
        properties: {
          customerId: { type: "string" },
          serviceType: { type: "string" },
          totalAmount: { type: "number" },
        },
        required: ["customerId", "serviceType", "totalAmount"],
      },
    },
  },
  update_job_status: {
    type: "function",
    function: {
      name: "update_job_status",
      description: "Update the status of a job. Use list_jobs first to find the job ID.",
      parameters: {
        type: "object",
        properties: {
          jobId: { type: "string", description: "Convex job ID (from list_jobs)" },
          status: { type: "string", enum: ["pending", "in_progress", "completed", "return", "reschedule"] },
          notes: { type: "string", description: "Optional notes about the status change" },
        },
        required: ["jobId", "status"],
      },
    },
  },
  reassign_job: {
    type: "function",
    function: {
      name: "reassign_job",
      description: "Reassign a job to a different technician. Use list_employees and list_jobs first.",
      parameters: {
        type: "object",
        properties: {
          jobId: { type: "string", description: "Convex job ID" },
          employeeId: { type: "string", description: "Convex employee ID of the new assignee" },
        },
        required: ["jobId", "employeeId"],
      },
    },
  },
  list_time_off_requests: {
    type: "function",
    function: {
      name: "list_time_off_requests",
      description: "List time-off requests, optionally filtered by status. Returns employee name, date, type, and status.",
      parameters: {
        type: "object",
        properties: {
          status: { type: "string", description: "Filter: pending, approved, denied" },
        },
        required: [],
      },
    },
  },
  review_time_off: {
    type: "function",
    function: {
      name: "review_time_off",
      description: "Approve or deny a time-off request. Use list_time_off_requests first to get the request ID.",
      parameters: {
        type: "object",
        properties: {
          requestId: { type: "string", description: "Convex timeOffRequest ID" },
          action: { type: "string", enum: ["approve", "deny"] },
          reviewNote: { type: "string", description: "Optional note for the employee" },
          denialReason: { type: "string", description: "Required if denying" },
        },
        required: ["requestId", "action"],
      },
    },
  },
  list_service_requests: {
    type: "function",
    function: {
      name: "list_service_requests",
      description: "List service requests submitted by customers, optionally filtered by status.",
      parameters: {
        type: "object",
        properties: {
          status: { type: "string", description: "Filter: pending, fulfilled, cancelled" },
        },
        required: [],
      },
    },
  },
  get_employee: {
    type: "function",
    function: {
      name: "get_employee",
      description: "Get details for a specific employee including their schedule",
      parameters: {
        type: "object",
        properties: {
          employeeId: { type: "string", description: "Convex employee ID" },
        },
        required: ["employeeId"],
      },
    },
  },
  list_my_jobs: {
    type: "function",
    function: {
      name: "list_my_jobs",
      description: "List jobs assigned to the current user (technician) or for the current customer",
      parameters: {
        type: "object",
        properties: {
          status: { type: "string", description: "Optional status filter: pending, completed, in_progress" },
        },
        required: [],
      },
    },
  },
  list_my_invoices: {
    type: "function",
    function: {
      name: "list_my_invoices",
      description: "List invoices for the current customer's account",
      parameters: {
        type: "object",
        properties: {
          status: { type: "string", description: "Optional filter: draft, sent, paid" },
        },
        required: [],
      },
    },
  },
  submit_service_request: {
    type: "function",
    function: {
      name: "submit_service_request",
      description: "Submit a service inspection request to Multicorp managers on behalf of the current customer. Always confirm location/address, service type, and urgency with the user before calling.",
      parameters: {
        type: "object",
        properties: {
          serviceType: { type: "string", description: "e.g. extinguisher inspection, sprinkler inspection, fire alarm inspection, suppression inspection" },
          urgency: { type: "string", enum: ["low", "normal", "high", "emergency"], description: "How urgent is the request?" },
          description: { type: "string", description: "Location/address details and any special notes" },
        },
        required: ["serviceType", "urgency", "description"],
      },
    },
  },
  list_my_service_requests: {
    type: "function",
    function: {
      name: "list_my_service_requests",
      description: "List previously submitted service requests for the current customer",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  request_time_off: {
    type: "function",
    function: {
      name: "request_time_off",
      description: "Submit a time-off or shop day request for the current technician. Always confirm the date and type before submitting.",
      parameters: {
        type: "object",
        properties: {
          requestedDate: { type: "string", description: "YYYY-MM-DD" },
          endDate: { type: "string", description: "YYYY-MM-DD for multi-day requests (optional)" },
          type: { type: "string", enum: ["shop-day", "vacation", "sick", "personal", "training"], description: "Type of time off" },
          reason: { type: "string", description: "Brief reason" },
        },
        required: ["requestedDate", "type"],
      },
    },
  },
  update_my_job_status: {
    type: "function",
    function: {
      name: "update_my_job_status",
      description: "Update the status of one of your own assigned jobs (technician only)",
      parameters: {
        type: "object",
        properties: {
          jobId: { type: "string", description: "Job ID (from list_my_jobs)" },
          status: { type: "string", enum: ["in_progress", "completed", "return", "reschedule"] },
          notes: { type: "string" },
        },
        required: ["jobId", "status"],
      },
    },
  },
};

function buildTools(userRole: string) {
  if (userRole === "manager" || userRole === "admin") {
    return [
      SHARED_TOOLS.list_customers,
      SHARED_TOOLS.list_employees,
      SHARED_TOOLS.list_jobs,
      SHARED_TOOLS.list_appointments,
      SHARED_TOOLS.create_appointment,
      SHARED_TOOLS.create_job,
      SHARED_TOOLS.create_invoice,
      SHARED_TOOLS.update_job_status,
      SHARED_TOOLS.reassign_job,
      SHARED_TOOLS.list_time_off_requests,
      SHARED_TOOLS.review_time_off,
      SHARED_TOOLS.list_service_requests,
      SHARED_TOOLS.get_employee,
    ];
  }
  if (userRole === "supervisor") {
    return [
      SHARED_TOOLS.list_customers,
      SHARED_TOOLS.list_employees,
      SHARED_TOOLS.list_jobs,
      SHARED_TOOLS.list_appointments,
      SHARED_TOOLS.create_appointment,
      SHARED_TOOLS.update_job_status,
      SHARED_TOOLS.list_service_requests,
      SHARED_TOOLS.get_employee,
    ];
  }
  if (userRole === "technician") {
    return [
      SHARED_TOOLS.list_my_jobs,
      SHARED_TOOLS.update_my_job_status,
      SHARED_TOOLS.request_time_off,
      SHARED_TOOLS.list_appointments,
    ];
  }
  if (userRole === "customer") {
    return [
      SHARED_TOOLS.list_my_jobs,
      SHARED_TOOLS.list_my_invoices,
      SHARED_TOOLS.submit_service_request,
      SHARED_TOOLS.list_my_service_requests,
      SHARED_TOOLS.list_appointments,
    ];
  }
  return [SHARED_TOOLS.list_appointments];
}

// ─── Conversation management ──────────────────────────────────────────────────

export const listConversations = query({
  args: { ownerRole: v.optional(v.string()) },
  handler: async (ctx, { ownerRole }) => {
    let convs;
    if (ownerRole) {
      convs = await ctx.db
        .query("conversations")
        .withIndex("by_role", (q) => q.eq("ownerRole", ownerRole))
        .collect();
    } else {
      convs = await ctx.db.query("conversations").collect();
    }
    return convs.reverse();
  },
});

export const getMessages = query({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, { conversationId }) => {
    // Bounded at 200 to prevent loading enormous histories
    return await ctx.db
      .query("messages")
      .withIndex("by_conversation", (q) => q.eq("conversationId", conversationId))
      .take(200);
  },
});

export const createConversation = mutation({
  args: { title: v.string(), ownerRole: v.optional(v.string()) },
  handler: async (ctx, { title, ownerRole }) => {
    return await ctx.db.insert("conversations", { title, ownerRole });
  },
});

export const updateConversationTitle = mutation({
  args: { conversationId: v.id("conversations"), title: v.string() },
  handler: async (ctx, { conversationId, title }) => {
    await ctx.db.patch(conversationId, { title });
  },
});

export const saveMessage = mutation({
  args: {
    conversationId: v.id("conversations"),
    role: v.string(),
    content: v.string(),
  },
  handler: async (ctx, { conversationId, role, content }) => {
    if (content.length > 50_000) throw new Error("Message content too large");
    const conv = await ctx.db.get(conversationId);
    if (!conv) throw new Error("Conversation not found");
    return await ctx.db.insert("messages", { conversationId, role, content });
  },
});

// ─── AI Action ────────────────────────────────────────────────────────────────

export const chat = action({
  args: {
    conversationId: v.id("conversations"),
    userMessage: v.string(),
    userRole: v.optional(v.string()),
    userId: v.optional(v.string()),
    userName: v.optional(v.string()),
    organizationId: v.optional(v.id("organizations")),
  },
  handler: async (ctx, {
    conversationId: _conversationId,
    userMessage,
    userRole,
    userId,
    userName,
    organizationId,
  }): Promise<string> => {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error("OPENAI_API_KEY not configured in Convex environment variables");

    // Mutable working conversationId — may be updated if the client sent a stale/deleted ID
    let conversationId = _conversationId;

    // ── 1. Input validation ───────────────────────────────────────────────────
    const MAX_MSG = 4_000;
    if (userMessage.length > MAX_MSG) {
      throw new Error(`Message too long — please keep messages under ${MAX_MSG} characters.`);
    }

    // Whitelist role to prevent privilege escalation via spoofed role
    const VALID_ROLES = ["manager", "admin", "supervisor", "technician", "customer"] as const;
    const safeRole: string = VALID_ROLES.includes(userRole as any) ? (userRole ?? "technician") : "technician";

    // Sanitize userName before injecting into system prompt (prompt-injection guard)
    const safeName = (userName ?? "User").replace(/[`${}\[\]\\<>]/g, "").slice(0, 80) || "User";

    // ── 2. Rate limiting — max 30 user messages per conversation per hour ─────
    const existingMsgs = await ctx.runQuery(api.ai.getMessages, { conversationId });
    const oneHourAgo = Date.now() - 3_600_000;
    const recentUserCount = (existingMsgs as any[]).filter(
      (m: any) => m.role === "user" && m._creationTime > oneHourAgo
    ).length;
    if (recentUserCount >= 30) {
      throw new Error("Rate limit reached — you've sent 30 messages this hour. Please wait a bit before continuing.");
    }

    // ── 3. Server-side userId verification ────────────────────────────────────
    // Validate that the claimed userId actually exists in the correct table.
    // This prevents a client from claiming a different user's ID to access their data.
    let safeUserId = "";
    if (userId) {
      try {
        if (safeRole === "customer") {
          const cust = await ctx.runQuery(api.customers.get, { id: userId as Id<"customers"> });
          if (cust && (cust as any).isActive) safeUserId = userId;
        } else {
          const emp = await ctx.runQuery(api.employees.get, { id: userId as Id<"employees"> });
          if (emp && (emp as any).isActive) safeUserId = userId;
        }
      } catch {
        // Invalid ID format or not found — safeUserId stays empty, tools will degrade gracefully
      }
    }

    const isManager = safeRole === "manager" || safeRole === "admin";

    // ── 4. Save user message (with stale-conversation recovery) ──────────────
    // If the client stored a conversationId that no longer exists in Convex (e.g. after a
    // database reset or cleanup), saveMessage throws "Conversation not found". We recover by
    // creating a fresh conversation and retrying — the new ID is returned in the response so
    // the client can persist it via the _newConversationId sentinel in the reply.
    try {
      await ctx.runMutation(api.ai.saveMessage, { conversationId, role: "user", content: userMessage });
    } catch (e) {
      if (String(e).includes("Conversation not found")) {
        conversationId = await ctx.runMutation(api.ai.createConversation, {
          title: userMessage.slice(0, 60),
          ownerRole: safeRole,
        }) as any;
        await ctx.runMutation(api.ai.saveMessage, { conversationId, role: "user", content: userMessage });
      } else {
        throw e;
      }
    }

    // ── 5. Load conversation history ──────────────────────────────────────────
    const history = await ctx.runQuery(api.ai.getMessages, { conversationId });

    // Auto-title after first message (history will have exactly 1 item — the message we just saved)
    if (history.length === 1) {
      const shortTitle = userMessage.length > 60
        ? userMessage.slice(0, 57).trimEnd() + "…"
        : userMessage;
      await ctx.runMutation(api.ai.updateConversationTitle, {
        conversationId,
        title: shortTitle,
      });
    }

    type ChatMessage =
      | { role: "system"; content: string }
      | { role: "user"; content: string }
      | { role: "assistant"; content: string | null; tool_calls?: unknown[] }
      | { role: "tool"; content: string; tool_call_id: string };

    const chatMessages: ChatMessage[] = [
      { role: "system", content: buildSystemPrompt(safeRole, safeName, safeUserId) },
      ...history.map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
    ];

    // ── Tool executor ─────────────────────────────────────────────────────────
    async function executeTool(name: string, args: Record<string, unknown>): Promise<string> {
      const allowed = buildTools(safeRole).map((t) => t.function.name);
      if (!allowed.includes(name)) {
        return JSON.stringify({ error: "This action is not available for your role." });
      }

      // ── Shared lookups ──
      if (name === "list_customers") {
        const customers = await ctx.runQuery(api.customers.list, { organizationId });
        return JSON.stringify(
          (customers as any[])
            .filter((c) => c.isActive)
            .slice(0, 30)
            .map((c) => ({ id: c._id, name: c.name, address: c.address, contactName: c.contactName, contactPhone: c.contactPhone }))
        );
      }

      if (name === "list_employees") {
        const employees = await ctx.runQuery(api.employees.list, { organizationId });
        return JSON.stringify(
          (employees as any[])
            .filter((e) => e.isActive)
            .slice(0, 30)
            .map((e) => ({ id: e._id, name: e.name, role: e.role, certifications: e.certifications }))
        );
      }

      if (name === "get_employee") {
        const employees = await ctx.runQuery(api.employees.list, { organizationId });
        const emp = (employees as any[]).find((e) => e._id === args.employeeId);
        if (!emp) return JSON.stringify({ error: "Employee not found" });
        const jobs = await ctx.runQuery(api.jobs.list, { employeeId: args.employeeId as Id<"employees">, organizationId });
        return JSON.stringify({
          id: emp._id,
          name: emp.name,
          role: emp.role,
          certifications: emp.certifications,
          shopDaysUsedYtd: emp.shopDaysUsedYtd,
          allowedShopDays: emp.allowedShopDays,
          recentJobs: (jobs as any[]).slice(0, 5).map((j: any) => ({
            id: j._id,
            customerName: j.customerName,
            serviceType: j.serviceType,
            status: j.status,
            scheduledDate: j.scheduledDate,
          })),
        });
      }

      if (name === "list_jobs") {
        const status = typeof args.status === "string" ? args.status : undefined;
        const date = typeof args.date === "string" ? args.date : undefined;
        const jobs = await ctx.runQuery(api.jobs.list, { status, date, organizationId });
        return JSON.stringify(
          (jobs as any[]).slice(0, 20).map((j: any) => {
            const base = {
              id: j._id,
              customerName: j.customerName,
              serviceType: j.serviceType,
              status: j.status,
              scheduledDate: j.scheduledDate,
              scheduledTime: j.scheduledTime,
              employeeName: j.employeeName,
              locationName: j.locationName,
              priority: j.priority,
            };
            return isManager ? { ...base, revenue: j.revenue } : base;
          })
        );
      }

      if (name === "list_appointments") {
        const appts = await ctx.runQuery(api.appointments.list, { ...(organizationId ? { organizationId } : {}) });
        return JSON.stringify((appts as any[]).slice(0, 20));
      }

      if (name === "create_appointment") {
        const id = await ctx.runMutation(api.appointments.create, {
          title: String(args.title ?? ""),
          date: String(args.date ?? ""),
          startTime: String(args.startTime ?? ""),
          endTime: args.endTime ? String(args.endTime) : undefined,
          type: String(args.type ?? "meeting"),
          description: args.description ? String(args.description) : undefined,
          participants: args.participants ? String(args.participants) : undefined,
          location: args.location ? String(args.location) : undefined,
          notes: args.notes ? String(args.notes) : undefined,
          createdBy: safeName,
          ...(organizationId ? { organizationId } : {}),
        });
        return JSON.stringify({ success: true, appointmentId: id, message: `Appointment "${args.title}" created for ${args.date} at ${args.startTime}.` });
      }

      if (name === "create_job") {
        if (!organizationId) return JSON.stringify({ error: "Cannot create jobs in demo mode. Please log in to an organization account." });
        const id = await ctx.runMutation(api.jobs.create, {
          customerId: args.customerId as Id<"customers">,
          locationName: args.locationName ? String(args.locationName) : undefined,
          serviceType: String(args.serviceType ?? ""),
          scheduledDate: String(args.scheduledDate ?? ""),
          scheduledTime: String(args.scheduledTime ?? ""),
          priority: (args.priority as "low" | "medium" | "high") ?? "medium",
          revenue: isManager && typeof args.revenue === "number" ? args.revenue : 0,
          notes: args.notes ? String(args.notes) : undefined,
          organizationId,
          ...(args.employeeId ? { employeeId: args.employeeId as Id<"employees"> } : {}),
        });
        return JSON.stringify({ success: true, jobId: id, message: `Job created for ${args.scheduledDate} at ${args.scheduledTime}.` });
      }

      if (name === "create_invoice") {
        if (!organizationId) return JSON.stringify({ error: "Cannot create invoices in demo mode. Please log in to an organization account." });
        const id = await ctx.runMutation(api.invoices.create, {
          customerId: args.customerId as Id<"customers">,
          lineItems: [{ service: String(args.serviceType ?? ""), quantity: 1, rate: Number(args.totalAmount ?? 0), total: Number(args.totalAmount ?? 0) }],
          totalAmount: Number(args.totalAmount ?? 0),
          status: "draft",
          organizationId,
        });
        return JSON.stringify({ success: true, invoiceId: id, message: `Invoice for $${args.totalAmount} created as draft.` });
      }

      if (name === "update_job_status") {
        await ctx.runMutation(api.jobs.update, {
          id: args.jobId as Id<"jobs">,
          status: String(args.status),
          ...(args.notes ? { notes: String(args.notes) } : {}),
        });
        return JSON.stringify({ success: true, message: `Job status updated to "${args.status}".` });
      }

      if (name === "reassign_job") {
        await ctx.runMutation(api.jobs.update, {
          id: args.jobId as Id<"jobs">,
          employeeId: args.employeeId as Id<"employees">,
        });
        return JSON.stringify({ success: true, message: "Job reassigned successfully." });
      }

      if (name === "list_time_off_requests") {
        const requests = await ctx.runQuery(api.timeoff.list, { ...(organizationId ? { organizationId } : {}) });
        const status = typeof args.status === "string" ? args.status : undefined;
        const filtered = status ? (requests as any[]).filter((r: any) => r.status === status) : (requests as any[]);
        return JSON.stringify(
          filtered.slice(0, 20).map((r: any) => ({
            id: r._id,
            employeeName: r.employeeName,
            requestedDate: r.requestedDate,
            endDate: r.endDate,
            type: r.type,
            reason: r.reason,
            status: r.status,
            denialReason: r.denialReason,
          }))
        );
      }

      if (name === "review_time_off") {
        await ctx.runMutation(api.timeoff.review, {
          id: args.requestId as Id<"timeOffRequests">,
          action: args.action as "approve" | "deny",
          reviewedBy: safeName,
          reviewNote: args.reviewNote ? String(args.reviewNote) : undefined,
          denialReason: args.denialReason ? String(args.denialReason) : undefined,
        });
        return JSON.stringify({ success: true, message: `Time-off request ${args.action === "approve" ? "approved" : "denied"}.` });
      }

      if (name === "list_service_requests") {
        const status = typeof args.status === "string" ? args.status : undefined;
        const requests = await ctx.runQuery(api.serviceRequests.list, { status });
        return JSON.stringify(
          (requests as any[]).slice(0, 20).map((r: any) => ({
            id: r._id,
            customerName: r.customerName,
            serviceType: r.serviceType,
            urgency: r.urgency,
            description: r.description,
            status: r.status,
          }))
        );
      }

      // ── Customer-scoped tools ──
      if (name === "list_my_jobs") {
        const queryArgs: Record<string, unknown> = {};
        if (typeof args.status === "string") queryArgs.status = args.status;
        if (organizationId) queryArgs.organizationId = organizationId;

        if (safeRole === "technician" && safeUserId) {
          queryArgs.employeeId = safeUserId as Id<"employees">;
        }

        const jobs = await ctx.runQuery(api.jobs.list, queryArgs as any);
        let filtered = jobs as any[];

        // For customers, filter by customerId — use server-verified safeUserId only
        if (safeRole === "customer" && safeUserId) {
          filtered = filtered.filter((j: any) => j.customerId === safeUserId);
        }

        return JSON.stringify(
          filtered.slice(0, 20).map((j: any) => ({
            id: j._id,
            customerName: j.customerName,
            serviceType: j.serviceType,
            status: j.status,
            scheduledDate: j.scheduledDate,
            scheduledTime: j.scheduledTime,
            locationName: j.locationName,
            priority: j.priority,
          }))
        );
      }

      if (name === "list_my_invoices") {
        if (!safeUserId) return JSON.stringify({ error: "User ID not available" });
        const invoices = await ctx.runQuery(api.invoices.list, { customerId: safeUserId as Id<"customers"> });
        const statusFilter = typeof args.status === "string" ? args.status : undefined;
        const filtered = statusFilter
          ? (invoices as any[]).filter((i: any) => i.status === statusFilter)
          : (invoices as any[]);
        return JSON.stringify(
          filtered.slice(0, 20).map((i: any) => ({
            id: i._id,
            invoiceNumber: i.invoiceNumber,
            serviceType: i.lineItems?.[0]?.service,
            totalAmount: i.totalAmount,
            status: i.status,
            scheduledDate: i.scheduledDate,
          }))
        );
      }

      if (name === "submit_service_request") {
        if (!safeUserId) return JSON.stringify({ error: "Customer ID not available. Please re-login." });
        const id = await ctx.runMutation(api.serviceRequests.create, {
          customerId: safeUserId as Id<"customers">,
          serviceType: String(args.serviceType ?? ""),
          urgency: String(args.urgency ?? "normal"),
          description: args.description ? String(args.description) : undefined,
        });
        return JSON.stringify({
          success: true,
          requestId: id,
          message: `Your service request for "${args.serviceType}" has been submitted to the Multicorp team. They will contact you to schedule the visit.`,
        });
      }

      if (name === "list_my_service_requests") {
        if (!safeUserId) return JSON.stringify({ error: "Customer ID not available" });
        const requests = await ctx.runQuery(api.serviceRequests.list, { customerId: safeUserId as Id<"customers"> });
        return JSON.stringify(
          (requests as any[]).slice(0, 20).map((r: any) => ({
            id: r._id,
            serviceType: r.serviceType,
            urgency: r.urgency,
            description: r.description,
            status: r.status,
          }))
        );
      }

      if (name === "request_time_off") {
        if (!safeUserId) return JSON.stringify({ error: "Employee ID not available" });
        if (!organizationId) return JSON.stringify({ error: "Cannot submit time-off requests in demo mode. Please log in to an organization account." });
        const id = await ctx.runMutation(api.timeoff.create, {
          employeeId: safeUserId as Id<"employees">,
          requestedDate: String(args.requestedDate ?? ""),
          endDate: args.endDate ? String(args.endDate) : undefined,
          type: String(args.type ?? "shop-day"),
          reason: args.reason ? String(args.reason) : undefined,
          organizationId,
        });
        return JSON.stringify({
          success: true,
          requestId: id,
          message: `Time-off request for ${args.requestedDate} submitted. The system will automatically check eligibility and your manager will review it.`,
        });
      }

      if (name === "update_my_job_status") {
        // Verify the job belongs to this technician — use server-verified safeUserId only
        if (!safeUserId) return JSON.stringify({ error: "Employee ID not available" });
        const jobs = await ctx.runQuery(api.jobs.list, { employeeId: safeUserId as Id<"employees"> });
        const job = (jobs as any[]).find((j: any) => j._id === args.jobId);
        if (!job) return JSON.stringify({ error: "Job not found or not assigned to you." });
        await ctx.runMutation(api.jobs.update, {
          id: args.jobId as Id<"jobs">,
          status: String(args.status),
          ...(args.notes ? { notes: String(args.notes) } : {}),
        });
        return JSON.stringify({ success: true, message: `Job status updated to "${args.status}".` });
      }

      return JSON.stringify({ error: "Unknown tool: " + name });
    }

    // ── Agentic loop (up to 6 iterations) ────────────────────────────────────
    let fullText = "";
    let loopCount = 0;

    while (loopCount < 6) {
      loopCount++;

      const tools = buildTools(safeRole);
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o",
          max_tokens: 4096,
          messages: chatMessages,
          tools,
          tool_choice: tools.length > 0 ? "auto" : "none",
        }),
      });

      if (!response.ok) {
        const err = await response.text();
        throw new Error(`OpenAI API error ${response.status}: ${err}`);
      }

      const data = (await response.json()) as {
        choices: Array<{
          message: {
            role: string;
            content: string | null;
            tool_calls?: Array<{
              id: string;
              type: string;
              function: { name: string; arguments: string };
            }>;
          };
          finish_reason: string;
        }>;
      };

      const choice = data.choices[0];
      if (!choice) break;

      const msg = choice.message;

      if (msg.tool_calls && msg.tool_calls.length > 0) {
        chatMessages.push({
          role: "assistant",
          content: msg.content ?? null,
          tool_calls: msg.tool_calls,
        });

        for (const tc of msg.tool_calls) {
          let toolArgs: Record<string, unknown> = {};
          try { toolArgs = JSON.parse(tc.function.arguments); } catch {}
          const result = await executeTool(tc.function.name, toolArgs);
          chatMessages.push({ role: "tool", content: result, tool_call_id: tc.id });
        }
        continue;
      }

      fullText = msg.content ?? "";
      break;
    }

    // Save assistant reply
    await ctx.runMutation(api.ai.saveMessage, {
      conversationId,
      role: "assistant",
      content: fullText,
    });

    return fullText;
  },
});

// ─── AI Invoice Scanner ────────────────────────────────────────────────────────

export const scanInvoice = action({
  args: { imageDataUrl: v.string() },
  handler: async (_ctx, { imageDataUrl }): Promise<Record<string, unknown>> => {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error("OPENAI_API_KEY not configured in Convex environment variables");

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: "gpt-4o",
        max_tokens: 2000,
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `You are an invoice parsing assistant. Analyze this invoice image and extract all information.
Return ONLY a valid JSON object with this exact structure (use null for missing fields):
{
  "invoiceNumber": "string or null",
  "vendorName": "string or null",
  "vendorAddress": "string or null",
  "customerName": "string or null",
  "customerAddress": "string or null",
  "invoiceDate": "YYYY-MM-DD or null",
  "dueDate": "YYYY-MM-DD or null",
  "lineItems": [
    { "description": "string", "quantity": 1, "unitPrice": 0.00, "total": 0.00 }
  ],
  "subtotal": 0.00,
  "taxAmount": 0.00,
  "totalAmount": 0.00,
  "notes": "string or null",
  "paymentTerms": "string or null",
  "serviceType": "string or null"
}
Return ONLY the JSON. No markdown, no explanation.`,
              },
              { type: "image_url", image_url: { url: imageDataUrl, detail: "high" } },
            ],
          },
        ],
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`OpenAI API error ${response.status}: ${err}`);
    }

    const data = (await response.json()) as { choices: Array<{ message: { content: string } }> };
    const raw = data.choices[0]?.message?.content ?? "{}";
    const cleaned = raw.replace(/```json\s*/g, "").replace(/```\s*/g, "").trim();
    try {
      return JSON.parse(cleaned) as Record<string, unknown>;
    } catch {
      return { parseError: true, raw };
    }
  },
});

// ─── AI Invoice Assistant ──────────────────────────────────────────────────────

export const invoiceChat = action({
  args: {
    message: v.string(),
    history: v.optional(v.array(v.object({ role: v.string(), content: v.string() }))),
    organizationId: v.optional(v.id("organizations")),
  },
  handler: async (ctx, { message, history, organizationId }): Promise<string> => {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error("OPENAI_API_KEY not configured in Convex environment variables");

    const invoiceTools = [
      {
        type: "function",
        function: {
          name: "list_invoices",
          description: "List all invoices, optionally filtered by status (draft, sent, paid)",
          parameters: { type: "object", properties: { status: { type: "string" } }, required: [] },
        },
      },
      {
        type: "function",
        function: {
          name: "list_completed_jobs",
          description: "List completed jobs that don't have invoices yet",
          parameters: { type: "object", properties: {}, required: [] },
        },
      },
      {
        type: "function",
        function: {
          name: "create_invoice",
          description: "Create a new invoice for a customer",
          parameters: {
            type: "object",
            properties: {
              customerId: { type: "string" },
              serviceDescription: { type: "string" },
              totalAmount: { type: "number" },
              lineItems: {
                type: "array",
                items: { type: "object", properties: { service: { type: "string" }, quantity: { type: "number" }, rate: { type: "number" }, total: { type: "number" } } },
              },
              notes: { type: "string" },
            },
            required: ["customerId", "serviceDescription", "totalAmount"],
          },
        },
      },
      {
        type: "function",
        function: {
          name: "mark_invoice_sent",
          description: "Mark an invoice as sent to the customer",
          parameters: { type: "object", properties: { invoiceId: { type: "string" } }, required: ["invoiceId"] },
        },
      },
      {
        type: "function",
        function: {
          name: "mark_invoice_paid",
          description: "Mark an invoice as paid",
          parameters: { type: "object", properties: { invoiceId: { type: "string" } }, required: ["invoiceId"] },
        },
      },
      {
        type: "function",
        function: {
          name: "list_customers",
          description: "List all active customers",
          parameters: { type: "object", properties: {}, required: [] },
        },
      },
    ];

    const BILLING_SYSTEM = `You are a billing assistant for Multicorp Fire Protection Services. You help managers:
- Create invoices for completed fire protection jobs
- Track outstanding and overdue invoices
- Mark invoices as sent or paid
- Generate billing summaries
- Recommend which completed jobs need invoicing

Company: Multicorp Fire Protection Services, Columbia MD.
Be concise and action-oriented. Always confirm before creating or modifying invoices.`;

    type ChatMessage =
      | { role: "system"; content: string }
      | { role: "user"; content: string }
      | { role: "assistant"; content: string | null; tool_calls?: unknown[] }
      | { role: "tool"; content: string; tool_call_id: string };

    const chatMessages: ChatMessage[] = [
      { role: "system", content: BILLING_SYSTEM },
      // Thread prior turns so the AI remembers the conversation
      ...((history ?? []).map(h => ({
        role: h.role as "user" | "assistant",
        content: h.content,
      }))),
      { role: "user", content: message },
    ];

    async function execInvoiceTool(name: string, args: Record<string, unknown>): Promise<string> {
      if (name === "list_invoices") {
        const invs = await ctx.runQuery(api.invoices.list, { organizationId });
        const status = typeof args.status === "string" ? args.status : null;
        const filtered = status ? (invs as any[]).filter((i: any) => i.status === status) : (invs as any[]);
        return JSON.stringify(filtered.slice(0, 20).map((i: any) => ({
          id: i._id, invoiceNumber: i.invoiceNumber, customerName: i.customerName,
          totalAmount: i.totalAmount, status: i.status, createdAt: i._creationTime,
        })));
      }
      if (name === "list_completed_jobs") {
        const jobs = await ctx.runQuery(api.jobs.list, { status: "completed", organizationId });
        const invs = await ctx.runQuery(api.invoices.list, { organizationId });
        const invoicedJobIds = new Set((invs as any[]).filter((i: any) => i.jobId).map((i: any) => i.jobId));
        return JSON.stringify(
          (jobs as any[]).filter((j: any) => !invoicedJobIds.has(j._id)).slice(0, 15).map((j: any) => ({
            id: j._id, customerName: j.customerName, serviceType: j.serviceType,
            scheduledDate: j.scheduledDate, revenue: j.revenue,
          }))
        );
      }
      if (name === "create_invoice") {
        if (!organizationId) return JSON.stringify({ error: "Cannot create invoices in demo mode. Please log in to an organization account." });
        const lineItems = Array.isArray(args.lineItems) ? args.lineItems as any[] : [{ service: String(args.serviceDescription ?? ""), quantity: 1, rate: Number(args.totalAmount ?? 0), total: Number(args.totalAmount ?? 0) }];
        const id = await ctx.runMutation(api.invoices.create, {
          customerId: args.customerId as Id<"customers">,
          lineItems,
          totalAmount: Number(args.totalAmount ?? 0),
          status: "draft",
          organizationId,
        });
        return JSON.stringify({ success: true, invoiceId: id });
      }
      if (name === "mark_invoice_sent") {
        await ctx.runMutation(api.invoices.update, { id: args.invoiceId as Id<"invoices">, status: "sent" });
        return JSON.stringify({ success: true });
      }
      if (name === "mark_invoice_paid") {
        await ctx.runMutation(api.invoices.update, { id: args.invoiceId as Id<"invoices">, status: "paid" });
        return JSON.stringify({ success: true });
      }
      if (name === "list_customers") {
        const customers = await ctx.runQuery(api.customers.list, { ...(organizationId ? { organizationId } : {}) });
        return JSON.stringify((customers as any[]).filter((c: any) => c.isActive).map((c: any) => ({ id: c._id, name: c.name })));
      }
      return JSON.stringify({ error: "Unknown tool" });
    }

    let fullText = "";
    let loopCount = 0;
    while (loopCount < 5) {
      loopCount++;
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ model: "gpt-4o", max_tokens: 1024, messages: chatMessages, tools: invoiceTools, tool_choice: "auto" }),
      });
      if (!response.ok) throw new Error(`OpenAI error: ${response.status}`);
      const data = (await response.json()) as { choices: Array<{ message: { role: string; content: string | null; tool_calls?: any[] }; finish_reason: string }> };
      const choice = data.choices[0];
      if (!choice) break;
      const msg = choice.message;
      if (msg.tool_calls && msg.tool_calls.length > 0) {
        chatMessages.push({ role: "assistant", content: msg.content ?? null, tool_calls: msg.tool_calls });
        for (const tc of msg.tool_calls) {
          let toolArgs: Record<string, unknown> = {};
          try { toolArgs = JSON.parse(tc.function.arguments); } catch {}
          chatMessages.push({ role: "tool", content: await execInvoiceTool(tc.function.name, toolArgs), tool_call_id: tc.id });
        }
        continue;
      }
      fullText = msg.content ?? "";
      break;
    }
    return fullText;
  },
});
