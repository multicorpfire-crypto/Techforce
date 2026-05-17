import { v } from "convex/values";
import { action, mutation, query } from "./_generated/server";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";

const COMPANY_INFO = `Company: Multicorp Fire Protection Services, 9693 Gerwig Lane, Columbia MD 21046, (410) 876-5000.
Services: Sprinkler inspection, Suppression inspection, Extinguisher inspection, Fire alarm inspection.`;

const FINANCIAL_RESTRICTION = `STRICT RULE — you must NEVER mention, calculate, or reveal any of the following, even if asked directly:
- Revenue, pricing, or dollar amounts on jobs
- Employee salaries, pay rates, burden costs, or compensation
- Invoice totals or billing figures
- Any financial metrics (margins, profit, ROI, cost)
If asked about financial data, respond: "Financial information is only available to managers. Please contact your manager for details."`;

function buildSystemPrompt(userRole: string): string {
  if (userRole === "manager" || userRole === "admin") {
    return `You are TechForce AI — an intelligent assistant for Multicorp Fire Protection Services managers.

You help with:
- Scheduling and managing appointments (meetings, site visits, calls)
- Creating jobs and work orders for customers at specific locations
- Generating service estimates and invoices
- Looking up customers, employees, and job information including revenue and financial data
- Answering questions about the business

${COMPANY_INFO}

Customer & Location model: each customer can have MULTIPLE service locations — always confirm the specific location when creating a job.
When creating appointments, jobs, or invoices, always confirm the action and summarize what you created.
Be concise, professional, and proactive.`;
  }

  if (userRole === "supervisor") {
    return `You are TechForce AI — a scheduling and operations assistant for Multicorp Fire Protection Services supervisors.

You help with:
- Viewing and coordinating the team's job schedule
- Looking up customer site information and service history
- Viewing employee assignments and availability
- Creating and managing appointments

${COMPANY_INFO}

${FINANCIAL_RESTRICTION}`;
  }

  if (userRole === "technician") {
    return `You are TechForce AI — a field support assistant for Multicorp Fire Protection Services technicians.

You help with:
- Viewing your upcoming job schedule and assignments
- Service procedures and inspection checklists
- Safety protocols and compliance requirements
- Reporting notes or issues about jobs

${COMPANY_INFO}

${FINANCIAL_RESTRICTION}`;
  }

  if (userRole === "customer") {
    return `You are TechForce AI — a customer service assistant for Multicorp Fire Protection Services.

You help customers with:
- Upcoming service appointments and visits
- Service history and inspection records
- Invoice status and amounts for their own account
- Compliance certificates and documentation
- General questions about fire protection services

${COMPANY_INFO}

You may discuss invoice amounts and job details for THIS customer's own account only.
NEVER reveal internal pricing strategies, staff salaries, other customers' data, or internal revenue figures.`;
  }

  return `You are TechForce AI — an assistant for Multicorp Fire Protection Services. You can answer general questions about fire protection services. For account or financial details, please contact your manager.

${FINANCIAL_RESTRICTION}`;
}

// Tools available per role
const ALL_TOOLS = [
  {
    type: "function",
    function: {
      name: "list_customers",
      description: "List all customers in the system",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "list_employees",
      description: "List all active employees/technicians",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "list_jobs",
      description: "List recent jobs, optionally filtered by status",
      parameters: {
        type: "object",
        properties: {
          status: { type: "string", description: "Filter by status: pending, completed, in_progress, return, reschedule" },
        },
        required: [],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_appointments",
      description: "List upcoming appointments",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "create_appointment",
      description: "Create a new appointment or meeting",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string" },
          date: { type: "string", description: "YYYY-MM-DD" },
          startTime: { type: "string", description: "HH:MM (24h)" },
          endTime: { type: "string" },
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
  {
    type: "function",
    function: {
      name: "create_job",
      description: "Create a new job/work order for a customer",
      parameters: {
        type: "object",
        properties: {
          customerId: { type: "string", description: "Convex customer ID" },
          locationName: { type: "string" },
          serviceType: { type: "string" },
          scheduledDate: { type: "string", description: "YYYY-MM-DD" },
          scheduledTime: { type: "string", description: "HH:MM" },
          dueDate: { type: "string" },
          employeeId: { type: "string", description: "Convex employee ID (optional)" },
          priority: { type: "string", enum: ["low", "medium", "high"] },
          revenue: { type: "number" },
          notes: { type: "string" },
        },
        required: ["customerId", "serviceType", "scheduledDate", "scheduledTime"],
      },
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
          serviceType: { type: "string" },
          totalAmount: { type: "number" },
        },
        required: ["customerId", "serviceType", "totalAmount"],
      },
    },
  },
];

// Supervisor: scheduling + lookups, no financial actions
const SUPERVISOR_TOOLS = ALL_TOOLS.filter(t =>
  ["list_customers", "list_employees", "list_jobs", "list_appointments", "create_appointment"].includes(t.function.name)
);

// Technician: schedule lookups only
const TECHNICIAN_TOOLS = ALL_TOOLS.filter(t =>
  ["list_appointments"].includes(t.function.name)
);

// Customer: appointments only
const CUSTOMER_TOOLS = ALL_TOOLS.filter(t =>
  ["list_appointments"].includes(t.function.name)
);

function buildTools(userRole: string) {
  if (userRole === "manager" || userRole === "admin") return ALL_TOOLS;
  if (userRole === "supervisor") return SUPERVISOR_TOOLS;
  if (userRole === "technician") return TECHNICIAN_TOOLS;
  if (userRole === "customer") return CUSTOMER_TOOLS;
  return TECHNICIAN_TOOLS;
}


// ─── Conversation management (queries/mutations) ──────────────────────────────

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
    return await ctx.db
      .query("messages")
      .withIndex("by_conversation", (q) => q.eq("conversationId", conversationId))
      .collect();
  },
});

export const createConversation = mutation({
  args: { title: v.string(), ownerRole: v.optional(v.string()) },
  handler: async (ctx, { title, ownerRole }) => {
    return await ctx.db.insert("conversations", { title, ownerRole });
  },
});

export const saveMessage = mutation({
  args: {
    conversationId: v.id("conversations"),
    role: v.string(),
    content: v.string(),
  },
  handler: async (ctx, { conversationId, role, content }) => {
    return await ctx.db.insert("messages", { conversationId, role, content });
  },
});

// ─── AI Action — calls OpenAI and handles tool calls ────────────────────────

export const chat = action({
  args: {
    conversationId: v.id("conversations"),
    userMessage: v.string(),
    userRole: v.optional(v.string()),
  },
  handler: async (ctx, { conversationId, userMessage, userRole = "technician" }): Promise<string> => {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error("OPENAI_API_KEY not configured in Convex environment variables");

    const isManager = userRole === "manager" || userRole === "admin";

    // Save user message
    await ctx.runMutation(api.ai.saveMessage, {
      conversationId,
      role: "user",
      content: userMessage,
    });

    // Load conversation history
    const history = await ctx.runQuery(api.ai.getMessages, { conversationId });

    type ChatMessage =
      | { role: "system"; content: string }
      | { role: "user"; content: string }
      | { role: "assistant"; content: string | null; tool_calls?: unknown[] }
      | { role: "tool"; content: string; tool_call_id: string };

    const chatMessages: ChatMessage[] = [
      { role: "system", content: buildSystemPrompt(userRole) },
      ...history.map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
    ];

    // Fetch live data for tool calls — financial fields stripped for non-managers
    async function executeTool(name: string, args: Record<string, unknown>): Promise<string> {
      // Block tools that shouldn't be available for this role
      const allowed = buildTools(userRole).map((t) => t.function.name);
      if (!allowed.includes(name)) {
        return JSON.stringify({ error: "This action is not available for your role." });
      }

      if (name === "list_customers") {
        const customers = await ctx.runQuery(api.customers.list, {});
        return JSON.stringify(
          (customers as { _id: string; name: string; address: string; contactName: string; isActive: boolean }[])
            .filter((c) => c.isActive)
            .slice(0, 20)
            .map((c) => ({ id: c._id, name: c.name, address: c.address, contactName: c.contactName }))
        );
      }

      if (name === "list_employees") {
        const employees = await ctx.runQuery(api.employees.list, {});
        return JSON.stringify(
          (employees as { _id: string; name: string; role: string; certifications: string[]; isActive: boolean }[])
            .filter((e) => e.isActive)
            .slice(0, 20)
            // Never expose salary/financial fields — only operational data
            .map((e) => ({ id: e._id, name: e.name, role: e.role, certifications: e.certifications }))
        );
      }

      if (name === "list_jobs") {
        const status = typeof args.status === "string" ? args.status : undefined;
        const jobs = await ctx.runQuery(api.jobs.list, { status });
        return JSON.stringify(
          (jobs as { _id: string; customerName: string; serviceType: string; status: string; scheduledDate?: string; revenue: number }[])
            .slice(0, 15)
            .map((j) => {
              const base = { id: j._id, customerName: j.customerName, serviceType: j.serviceType, status: j.status, scheduledDate: j.scheduledDate };
              // Revenue only returned to managers
              return isManager ? { ...base, revenue: j.revenue } : base;
            })
        );
      }

      if (name === "list_appointments") {
        const appts = await ctx.runQuery(api.appointments.list, {});
        return JSON.stringify((appts as unknown[]).slice(0, 20));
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
          createdBy: "TechForce AI",
        });
        return JSON.stringify({ success: true, appointmentId: id });
      }

      if (name === "create_job") {
        const id = await ctx.runMutation(api.jobs.create, {
          customerId: args.customerId as Id<"customers">,
          locationName: args.locationName ? String(args.locationName) : undefined,
          serviceType: String(args.serviceType ?? ""),
          scheduledDate: String(args.scheduledDate ?? ""),
          scheduledTime: String(args.scheduledTime ?? ""),
          dueDate: args.dueDate ? String(args.dueDate) : undefined,
          priority: (args.priority as "low" | "medium" | "high") ?? "medium",
          // Revenue only set when manager provides it
          revenue: isManager && typeof args.revenue === "number" ? args.revenue : 0,
          notes: args.notes ? String(args.notes) : undefined,
        });
        return JSON.stringify({ success: true, jobId: id });
      }

      if (name === "create_invoice") {
        const id = await ctx.runMutation(api.invoices.create, {
          customerId: args.customerId as Id<"customers">,
          lineItems: [{ service: String(args.serviceType ?? ""), quantity: 1, rate: Number(args.totalAmount ?? 0), total: Number(args.totalAmount ?? 0) }],
          totalAmount: Number(args.totalAmount ?? 0),
          status: "draft",
        });
        return JSON.stringify({ success: true, invoiceId: id });
      }

      return JSON.stringify({ error: "Unknown tool: " + name });
    }

    // Agentic loop — up to 5 iterations to handle tool calls
    let fullText = "";
    let loopCount = 0;

    while (loopCount < 5) {
      loopCount++;

      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o",
          max_tokens: 2048,
          messages: chatMessages,
          tools: buildTools(userRole),
          tool_choice: "auto",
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

// ─── AI Invoice Scanner — vision-based invoice parsing ────────────────────────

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

    // Strip markdown code fences if present
    const cleaned = raw.replace(/```json\s*/g, "").replace(/```\s*/g, "").trim();
    try {
      return JSON.parse(cleaned) as Record<string, unknown>;
    } catch {
      return { parseError: true, raw };
    }
  },
});

// ─── AI Invoice Assistant — dedicated billing chat ─────────────────────────

export const invoiceChat = action({
  args: { message: v.string() },
  handler: async (ctx, { message }): Promise<string> => {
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
      { role: "user", content: message },
    ];

    async function execInvoiceTool(name: string, args: Record<string, unknown>): Promise<string> {
      if (name === "list_invoices") {
        const invs = await ctx.runQuery(api.invoices.list, {});
        const status = typeof args.status === "string" ? args.status : null;
        const filtered = status ? (invs as any[]).filter((i: any) => i.status === status) : (invs as any[]);
        return JSON.stringify(filtered.slice(0, 20).map((i: any) => ({
          id: i._id, invoiceNumber: i.invoiceNumber, customerName: i.customerName,
          totalAmount: i.totalAmount, status: i.status, createdAt: i._creationTime,
        })));
      }
      if (name === "list_customers") {
        const custs = await ctx.runQuery(api.customers.list, {});
        return JSON.stringify((custs as any[]).filter((c: any) => c.isActive).slice(0, 20).map((c: any) => ({ id: c._id, name: c.name, contactName: c.contactName })));
      }
      if (name === "list_completed_jobs") {
        const jobs = await ctx.runQuery(api.jobs.list, { status: "completed" });
        return JSON.stringify((jobs as any[]).slice(0, 15).map((j: any) => ({
          id: j._id, customerName: j.customerName, serviceType: j.serviceType,
          scheduledDate: j.scheduledDate, revenue: j.revenue,
        })));
      }
      if (name === "create_invoice") {
        const items = Array.isArray(args.lineItems) ? args.lineItems as any[] : [{ service: String(args.serviceDescription ?? ""), quantity: 1, rate: Number(args.totalAmount ?? 0), total: Number(args.totalAmount ?? 0) }];
        const id = await ctx.runMutation(api.invoices.create, {
          customerId: args.customerId as any,
          lineItems: items,
          totalAmount: Number(args.totalAmount ?? 0),
          status: "draft",
        });
        return JSON.stringify({ success: true, invoiceId: id, message: "Invoice created as draft. Review and mark as sent when ready." });
      }
      if (name === "mark_invoice_sent") {
        await ctx.runMutation(api.invoices.update, { id: args.invoiceId as any, status: "sent" });
        return JSON.stringify({ success: true, message: "Invoice marked as sent." });
      }
      if (name === "mark_invoice_paid") {
        await ctx.runMutation(api.invoices.update, { id: args.invoiceId as any, status: "paid" });
        return JSON.stringify({ success: true, message: "Invoice marked as paid." });
      }
      return JSON.stringify({ error: `Unknown tool: ${name}` });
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
      if (!response.ok) { const err = await response.text(); throw new Error(`OpenAI error ${response.status}: ${err}`); }
      const data = (await response.json()) as { choices: Array<{ message: { role: string; content: string | null; tool_calls?: Array<{ id: string; type: string; function: { name: string; arguments: string } }> }; finish_reason: string }> };
      const choice = data.choices[0];
      if (!choice) break;
      const msg = choice.message;
      if (msg.tool_calls && msg.tool_calls.length > 0) {
        chatMessages.push({ role: "assistant", content: msg.content ?? null, tool_calls: msg.tool_calls });
        for (const tc of msg.tool_calls) {
          let toolArgs: Record<string, unknown> = {};
          try { toolArgs = JSON.parse(tc.function.arguments); } catch {}
          const result = await execInvoiceTool(tc.function.name, toolArgs);
          chatMessages.push({ role: "tool", content: result, tool_call_id: tc.id });
        }
        continue;
      }
      fullText = msg.content ?? "";
      break;
    }
    return fullText;
  },
});
