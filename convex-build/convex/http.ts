import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { api } from "./_generated/api";

const http = httpRouter();

// ── Helpers ───────────────────────────────────────────────────────────────────

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin":  "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age":       "86400",
  };
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders() },
  });
}

function err(message: string, status = 400) {
  return json({ error: message, status }, status);
}

// Validate Authorization: Bearer <key> header
async function validateKey(
  ctx: { runAction: (fn: unknown, args: unknown) => Promise<unknown> },
  request: Request,
  requiredPermission?: string
): Promise<{ valid: boolean; info?: { keyId?: string; permissions?: string[] }; response?: Response }> {
  const auth = request.headers.get("Authorization") ?? "";
  if (!auth.startsWith("Bearer ")) {
    return { valid: false, response: err("Missing or invalid Authorization header. Use: Authorization: Bearer <api_key>", 401) };
  }
  const rawKey = auth.slice(7).trim();
  const result = await ctx.runAction(api.apiKeysNode.validate, { rawKey }) as {
    valid: boolean; keyId?: string; permissions?: string[]; error?: string;
  };
  if (!result.valid) {
    return { valid: false, response: err(result.error ?? "Invalid API key", 401) };
  }
  if (requiredPermission && !result.permissions?.includes(requiredPermission) && !result.permissions?.includes("admin")) {
    return { valid: false, response: err(`This key requires the '${requiredPermission}' permission`, 403) };
  }
  return { valid: true, info: { keyId: result.keyId, permissions: result.permissions } };
}

// ── CORS preflight ────────────────────────────────────────────────────────────

http.route({
  pathPrefix: "/api/v1/",
  method: "OPTIONS",
  handler: httpAction(async () => {
    return new Response(null, { status: 204, headers: corsHeaders() });
  }),
});

// ── Health check (no auth) ────────────────────────────────────────────────────

http.route({
  path: "/api/v1/healthz",
  method: "GET",
  handler: httpAction(async () => {
    return json({
      status:    "ok",
      service:   "TechForce Pro External API",
      version:   "1.0.0",
      timestamp: new Date().toISOString(),
      docs:      "Use Authorization: Bearer <api_key> to authenticate. Generate keys in the Admin Portal.",
    });
  }),
});

// ── API key info ──────────────────────────────────────────────────────────────

http.route({
  path: "/api/v1/me",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request);
    if (!valid) return response!;
    return json({
      keyId:       info?.keyId,
      permissions: info?.permissions,
      service:     "TechForce Pro",
      authenticated: true,
    });
  }),
});

// ── Jobs ──────────────────────────────────────────────────────────────────────

http.route({
  path: "/api/v1/jobs",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const { valid, response } = await validateKey(ctx, request, "read");
    if (!valid) return response!;

    const url    = new URL(request.url);
    const status = url.searchParams.get("status") ?? undefined;
    const jobs   = await ctx.runQuery(api.jobs.list, { status }) as unknown[];
    return json({ data: jobs, count: (jobs as unknown[]).length });
  }),
});

http.route({
  path: "/api/v1/jobs",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const { valid, response } = await validateKey(ctx, request, "write");
    if (!valid) return response!;

    let body: Record<string, unknown>;
    try { body = await request.json() as Record<string, unknown>; }
    catch { return err("Invalid JSON body"); }

    const required = ["customerId", "serviceType", "status", "priority", "revenue", "quantity", "certificationRequired"];
    for (const f of required) {
      if (body[f] === undefined) return err(`Missing required field: ${f}`);
    }

    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const id = await ctx.runMutation(api.jobs.create, {
        customerId:            body.customerId,
        serviceType:           body.serviceType,
        status:                body.status,
        priority:              body.priority,
        revenue:               Number(body.revenue),
        quantity:              Number(body.quantity ?? 1),
        certificationRequired: body.certificationRequired,
        scheduledDate:         body.scheduledDate,
        notes:                 body.notes,
        requiresFollowUp:      Boolean(body.requiresFollowUp ?? false),
        followUpConfirmed:     false,
      } as any);
      return json({ success: true, id, message: "Job created successfully." }, 201);
    } catch (e) {
      return err(`Failed to create job: ${e instanceof Error ? e.message : "Unknown error"}`, 500);
    }
  }),
});

// ── Customers ─────────────────────────────────────────────────────────────────

http.route({
  path: "/api/v1/customers",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const { valid, response } = await validateKey(ctx, request, "read");
    if (!valid) return response!;
    const customers = await ctx.runQuery(api.customers.list, {}) as unknown[];
    return json({ data: customers, count: customers.length });
  }),
});

http.route({
  path: "/api/v1/customers",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const { valid, response } = await validateKey(ctx, request, "write");
    if (!valid) return response!;

    let body: Record<string, unknown>;
    try { body = await request.json() as Record<string, unknown>; }
    catch { return err("Invalid JSON body"); }

    const required = ["name", "facilityType", "address", "contactName", "contactPhone", "inspectionFrequency"];
    for (const f of required) {
      if (!body[f]) return err(`Missing required field: ${f}`);
    }

    try {
      const id = await ctx.runMutation(api.customers.create, {
        name:                body.name as string,
        facilityType:        body.facilityType as string,
        address:             body.address as string,
        contactName:         body.contactName as string,
        contactPhone:        body.contactPhone as string,
        contactEmail:        body.contactEmail as string | undefined,
        inspectionFrequency: body.inspectionFrequency as string,
        isActive:            true,
      });
      return json({ success: true, id, message: "Customer created successfully." }, 201);
    } catch (e) {
      return err(`Failed to create customer: ${e instanceof Error ? e.message : "Unknown error"}`, 500);
    }
  }),
});

// ── Employees ─────────────────────────────────────────────────────────────────

http.route({
  path: "/api/v1/employees",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const { valid, response } = await validateKey(ctx, request, "admin");
    if (!valid) return response!;
    const employees = await ctx.runQuery(api.employees.list, {}) as unknown[];
    return json({ data: employees, count: employees.length });
  }),
});

// ── Invoices ──────────────────────────────────────────────────────────────────

http.route({
  path: "/api/v1/invoices",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const { valid, response } = await validateKey(ctx, request, "read");
    if (!valid) return response!;
    const url    = new URL(request.url);
    const status = url.searchParams.get("status") ?? undefined;
    const invoices = await ctx.runQuery(api.invoices.list, { status }) as unknown[];
    return json({ data: invoices, count: invoices.length });
  }),
});

// ── Analytics ─────────────────────────────────────────────────────────────────

http.route({
  path: "/api/v1/analytics",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const { valid, response } = await validateKey(ctx, request, "admin");
    if (!valid) return response!;

    const [summary, userStats, keyStats, hookStats] = await Promise.all([
      ctx.runQuery(api.dashboard.summary, {}),
      ctx.runQuery(api.users.getStats, {}),
      ctx.runQuery(api.apiKeys.getStats, {}),
      ctx.runQuery(api.webhooks.getStats, {}),
    ]) as [unknown, unknown, unknown, unknown];

    return json({
      timestamp: new Date().toISOString(),
      dashboard: summary,
      users:     userStats,
      apiKeys:   keyStats,
      webhooks:  hookStats,
    });
  }),
});

// ── Service Requests ──────────────────────────────────────────────────────────

http.route({
  path: "/api/v1/service-requests",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const { valid, response } = await validateKey(ctx, request, "read");
    if (!valid) return response!;
    const requests = await ctx.runQuery(api.serviceRequests.list, {}) as unknown[];
    return json({ data: requests, count: requests.length });
  }),
});

// ── Webhook Events (inbound test) ─────────────────────────────────────────────

http.route({
  path: "/api/v1/webhooks/test",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const { valid, response } = await validateKey(ctx, request, "admin");
    if (!valid) return response!;

    let body: { webhookId?: string } = {};
    try { body = await request.json() as { webhookId?: string }; } catch { /* ok */ }

    if (!body.webhookId) return err("webhookId is required");

    const result = await ctx.runAction(api.webhooks.test, { id: body.webhookId as never });
    return json(result);
  }),
});

// ── API Documentation ─────────────────────────────────────────────────────────

http.route({
  path: "/api/v1",
  method: "GET",
  handler: httpAction(async () => {
    const docs = {
      name:        "TechForce Pro External API",
      version:     "1.0.0",
      baseUrl:     "https://quixotic-partridge-824.convex.site",
      authHeader:  "Authorization: Bearer <your_api_key>",
      description: "REST API for integrating external applications with TechForce Pro.",
      endpoints: [
        { method: "GET",  path: "/api/v1/healthz",           auth: false,     description: "Health check — no auth required" },
        { method: "GET",  path: "/api/v1/me",                auth: "any",     description: "Returns info about your API key and permissions" },
        { method: "GET",  path: "/api/v1/jobs",              auth: "read",    description: "List all jobs. ?status=<value> to filter" },
        { method: "POST", path: "/api/v1/jobs",              auth: "write",   description: "Create a new job" },
        { method: "GET",  path: "/api/v1/customers",         auth: "read",    description: "List all customers" },
        { method: "POST", path: "/api/v1/customers",         auth: "write",   description: "Create a new customer" },
        { method: "GET",  path: "/api/v1/employees",         auth: "admin",   description: "List all employees (admin permission required)" },
        { method: "GET",  path: "/api/v1/invoices",          auth: "read",    description: "List all invoices. ?status=<value> to filter" },
        { method: "GET",  path: "/api/v1/service-requests",  auth: "read",    description: "List all customer service requests" },
        { method: "GET",  path: "/api/v1/analytics",         auth: "admin",   description: "Full analytics snapshot (admin permission required)" },
        { method: "POST", path: "/api/v1/webhooks/test",     auth: "admin",   description: "Test fire a specific webhook by webhookId" },
      ],
      webhookEvents: [
        "job.created", "job.updated", "job.completed",
        "invoice.created", "invoice.paid",
        "service_request.created",
        "customer.created",
        "time_off.submitted", "time_off.approved",
      ],
      webhookSignature: {
        header:      "X-TechForce-Signature",
        format:      "sha256=<hmac>",
        description: "HMAC-SHA256 of the raw JSON body using your webhook secret",
      },
      permissions: {
        read:  "Read access to jobs, customers, invoices, service requests",
        write: "Read + create/update jobs, customers",
        admin: "Full access including employees, analytics, and webhook testing",
      },
    };
    return json(docs);
  }),
});

export default http;
