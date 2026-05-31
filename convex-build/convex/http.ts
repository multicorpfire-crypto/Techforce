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
): Promise<{ valid: boolean; info?: { keyId?: string; permissions?: string[]; organizationId?: string }; response?: Response }> {
  const auth = request.headers.get("Authorization") ?? "";
  if (!auth.startsWith("Bearer ")) {
    return { valid: false, response: err("Missing or invalid Authorization header. Use: Authorization: Bearer <api_key>", 401) };
  }
  const rawKey = auth.slice(7).trim();
  const result = await ctx.runAction(api.apiKeysNode.validate, { rawKey }) as {
    valid: boolean; keyId?: string; permissions?: string[]; organizationId?: string; error?: string;
  };
  if (!result.valid) {
    return { valid: false, response: err(result.error ?? "Invalid API key", 401) };
  }
  if (requiredPermission && !result.permissions?.includes(requiredPermission) && !result.permissions?.includes("admin")) {
    return { valid: false, response: err(`This key requires the '${requiredPermission}' permission`, 403) };
  }
  return { valid: true, info: { keyId: result.keyId, permissions: result.permissions, organizationId: result.organizationId } };
}

// Extract the last path segment after a pathPrefix (e.g. /api/v1/jobs/abc → "abc")
function lastSegment(url: URL): string {
  return url.pathname.split("/").filter(Boolean).pop() ?? "";
}

// Org ownership check: returns true if the record belongs to the same org as the key
function sameOrg(record: unknown, keyOrgId: string | undefined): boolean {
  const recOrgId = (record as any)?.organizationId
    ? String((record as any).organizationId)
    : undefined;
  return keyOrgId === recOrgId;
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
      version:   "2.0.0",
      timestamp: new Date().toISOString(),
      docs:      "GET /api/v1 for full endpoint reference. Use Authorization: Bearer <api_key>.",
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
      keyId:          info?.keyId,
      permissions:    info?.permissions,
      organizationId: info?.organizationId,
      service:        "TechForce Pro",
      authenticated:  true,
    });
  }),
});

// ── Jobs ──────────────────────────────────────────────────────────────────────

http.route({
  path: "/api/v1/jobs",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "read");
    if (!valid) return response!;
    const orgId  = info?.organizationId as any;
    const url    = new URL(request.url);
    const status = url.searchParams.get("status") ?? undefined;
    const date   = url.searchParams.get("date")   ?? undefined;
    const jobs   = await ctx.runQuery(api.jobs.list, { status, date, organizationId: orgId }) as unknown[];
    return json({ data: jobs, count: jobs.length });
  }),
});

http.route({
  path: "/api/v1/jobs",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "write");
    if (!valid) return response!;
    const orgId = info?.organizationId as any;

    let body: Record<string, unknown>;
    try { body = await request.json() as Record<string, unknown>; }
    catch { return err("Invalid JSON body"); }

    if (!body.customerId)  return err("Missing required field: customerId");
    if (!body.serviceType) return err("Missing required field: serviceType");

    try {
      const id = await ctx.runMutation(api.jobs.create, {
        customerId:            body.customerId            as any,
        employeeId:            body.employeeId            as any ?? undefined,
        additionalEmployeeIds: body.additionalEmployeeIds as any ?? undefined,
        serviceType:           String(body.serviceType),
        status:                body.status     ? String(body.status)     : "pending",
        priority:              body.priority   ? String(body.priority)   : "medium",
        scheduledDate:         body.scheduledDate ? String(body.scheduledDate) : undefined,
        scheduledTime:         body.scheduledTime ? String(body.scheduledTime) : undefined,
        dueDate:               body.dueDate    ? String(body.dueDate)    : undefined,
        revenue:               body.revenue    !== undefined ? Number(body.revenue)  : undefined,
        quantity:              body.quantity   !== undefined ? Number(body.quantity) : 1,
        notes:                 body.notes      ? String(body.notes)      : undefined,
        certificationRequired: body.certificationRequired ? String(body.certificationRequired) : "any",
        locationId:            body.locationId as any ?? undefined,
        locationName:          body.locationName ? String(body.locationName) : undefined,
        organizationId:        orgId,
      } as any);

      await ctx.runAction(api.webhooksNode.dispatch, {
        event:          "job.created",
        payload:        JSON.stringify({ id: String(id), customerId: String(body.customerId), serviceType: body.serviceType }),
        organizationId: orgId,
      });

      return json({ success: true, id, message: "Job created successfully." }, 201);
    } catch (e) {
      return err(`Failed to create job: ${e instanceof Error ? e.message : "Unknown error"}`, 500);
    }
  }),
});

// GET /api/v1/jobs/:id  — single job
http.route({
  pathPrefix: "/api/v1/jobs/",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "read");
    if (!valid) return response!;
    const id = lastSegment(new URL(request.url));
    if (!id) return err("Missing job ID");
    try {
      const job = await ctx.runQuery(api.jobs.get, { id: id as any });
      if (!job || !sameOrg(job, info?.organizationId)) return err("Job not found", 404);
      return json({ data: job });
    } catch {
      return err("Invalid job ID", 400);
    }
  }),
});

// PUT /api/v1/jobs/:id  — update job (status, employeeId, revenue, notes, etc.)
http.route({
  pathPrefix: "/api/v1/jobs/",
  method: "PUT",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "write");
    if (!valid) return response!;
    const id = lastSegment(new URL(request.url));
    if (!id) return err("Missing job ID");

    let body: Record<string, unknown>;
    try { body = await request.json() as Record<string, unknown>; }
    catch { return err("Invalid JSON body"); }

    try {
      const existing = await ctx.runQuery(api.jobs.get, { id: id as any });
      if (!existing || !sameOrg(existing, info?.organizationId)) return err("Job not found", 404);

      const updated = await ctx.runMutation(api.jobs.update, {
        id:                    id as any,
        employeeId:            body.employeeId    as any ?? undefined,
        additionalEmployeeIds: body.additionalEmployeeIds as any ?? undefined,
        serviceType:           body.serviceType   ? String(body.serviceType)   : undefined,
        status:                body.status        ? String(body.status)        : undefined,
        priority:              body.priority      ? String(body.priority)      : undefined,
        scheduledDate:         body.scheduledDate ? String(body.scheduledDate) : undefined,
        scheduledTime:         body.scheduledTime ? String(body.scheduledTime) : undefined,
        dueDate:               body.dueDate       ? String(body.dueDate)       : undefined,
        revenue:               body.revenue       !== undefined ? Number(body.revenue)  : undefined,
        quantity:              body.quantity      !== undefined ? Number(body.quantity) : undefined,
        notes:                 body.notes         ? String(body.notes)         : undefined,
        requiresFollowUp:      body.requiresFollowUp  !== undefined ? Boolean(body.requiresFollowUp)  : undefined,
        followUpConfirmed:     body.followUpConfirmed !== undefined ? Boolean(body.followUpConfirmed) : undefined,
        returnReason:          body.returnReason        ? String(body.returnReason)        : undefined,
        rescheduleReason:      body.rescheduleReason    ? String(body.rescheduleReason)    : undefined,
        nonComplianceReason:   body.nonComplianceReason ? String(body.nonComplianceReason) : undefined,
      } as any);

      if (body.status === "completed") {
        await ctx.runAction(api.webhooksNode.dispatch, {
          event:          "job.completed",
          payload:        JSON.stringify({ id: String(id), status: "completed" }),
          organizationId: info?.organizationId as any,
        });
      }

      return json({ success: true, data: updated });
    } catch (e) {
      return err(`Failed to update job: ${e instanceof Error ? e.message : "Unknown error"}`, 500);
    }
  }),
});

// DELETE /api/v1/jobs/:id
http.route({
  pathPrefix: "/api/v1/jobs/",
  method: "DELETE",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "admin");
    if (!valid) return response!;
    const id = lastSegment(new URL(request.url));
    if (!id) return err("Missing job ID");
    try {
      const existing = await ctx.runQuery(api.jobs.get, { id: id as any });
      if (!existing || !sameOrg(existing, info?.organizationId)) return err("Job not found", 404);
      await ctx.runMutation(api.jobs.remove, { id: id as any });
      return json({ success: true, message: "Job deleted." });
    } catch (e) {
      return err(`Failed to delete job: ${e instanceof Error ? e.message : "Unknown error"}`, 500);
    }
  }),
});

// ── Customers ─────────────────────────────────────────────────────────────────

http.route({
  path: "/api/v1/customers",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "read");
    if (!valid) return response!;
    const orgId     = info?.organizationId as any;
    const customers = await ctx.runQuery(api.customers.list, { organizationId: orgId }) as unknown[];
    return json({ data: customers, count: customers.length });
  }),
});

http.route({
  path: "/api/v1/customers",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "write");
    if (!valid) return response!;
    const orgId = info?.organizationId as any;

    let body: Record<string, unknown>;
    try { body = await request.json() as Record<string, unknown>; }
    catch { return err("Invalid JSON body"); }

    const required = ["name", "facilityType", "address", "contactName", "contactPhone", "inspectionFrequency"];
    for (const f of required) {
      if (!body[f]) return err(`Missing required field: ${f}`);
    }

    try {
      const id = await ctx.runMutation(api.customers.create, {
        name:                String(body.name),
        facilityType:        String(body.facilityType),
        address:             String(body.address),
        contactName:         String(body.contactName),
        contactPhone:        String(body.contactPhone),
        contactEmail:        body.contactEmail ? String(body.contactEmail) : undefined,
        inspectionFrequency: String(body.inspectionFrequency),
        organizationId:      orgId,
      });

      await ctx.runAction(api.webhooksNode.dispatch, {
        event:          "customer.created",
        payload:        JSON.stringify({ id: String(id), name: body.name, facilityType: body.facilityType }),
        organizationId: orgId,
      });

      return json({ success: true, id, message: "Customer created successfully." }, 201);
    } catch (e) {
      return err(`Failed to create customer: ${e instanceof Error ? e.message : "Unknown error"}`, 500);
    }
  }),
});

// GET /api/v1/customers/:id
http.route({
  pathPrefix: "/api/v1/customers/",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "read");
    if (!valid) return response!;
    const id = lastSegment(new URL(request.url));
    try {
      const customer = await ctx.runQuery(api.customers.get, { id: id as any });
      if (!customer || !sameOrg(customer, info?.organizationId)) return err("Customer not found", 404);
      return json({ data: customer });
    } catch {
      return err("Invalid customer ID", 400);
    }
  }),
});

// PUT /api/v1/customers/:id
http.route({
  pathPrefix: "/api/v1/customers/",
  method: "PUT",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "write");
    if (!valid) return response!;
    const id = lastSegment(new URL(request.url));

    let body: Record<string, unknown>;
    try { body = await request.json() as Record<string, unknown>; }
    catch { return err("Invalid JSON body"); }

    try {
      const existing = await ctx.runQuery(api.customers.get, { id: id as any });
      if (!existing || !sameOrg(existing, info?.organizationId)) return err("Customer not found", 404);

      const updated = await ctx.runMutation(api.customers.update, {
        id:                  id as any,
        name:                body.name                ? String(body.name)                : undefined,
        facilityType:        body.facilityType        ? String(body.facilityType)        : undefined,
        address:             body.address             ? String(body.address)             : undefined,
        contactName:         body.contactName         ? String(body.contactName)         : undefined,
        contactPhone:        body.contactPhone        ? String(body.contactPhone)        : undefined,
        contactEmail:        body.contactEmail        ? String(body.contactEmail)        : undefined,
        inspectionFrequency: body.inspectionFrequency ? String(body.inspectionFrequency) : undefined,
        isActive:            body.isActive            !== undefined ? Boolean(body.isActive) : undefined,
      } as any);
      return json({ success: true, data: updated });
    } catch (e) {
      return err(`Failed to update customer: ${e instanceof Error ? e.message : "Unknown error"}`, 500);
    }
  }),
});

// ── Employees ─────────────────────────────────────────────────────────────────

http.route({
  path: "/api/v1/employees",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "admin");
    if (!valid) return response!;
    const orgId     = info?.organizationId as any;
    const employees = await ctx.runQuery(api.employees.list, { organizationId: orgId }) as unknown[];
    return json({ data: employees, count: employees.length });
  }),
});

// POST /api/v1/employees  — create employee (admin)
http.route({
  path: "/api/v1/employees",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "admin");
    if (!valid) return response!;
    const orgId = info?.organizationId as any;

    let body: Record<string, unknown>;
    try { body = await request.json() as Record<string, unknown>; }
    catch { return err("Invalid JSON body"); }

    if (!body.name) return err("Missing required field: name");
    if (!body.role) return err("Missing required field: role");

    try {
      const id = await ctx.runMutation(api.employees.create, {
        name:                String(body.name),
        role:                String(body.role),
        salary:              body.salary      !== undefined ? Number(body.salary)       : 50000,
        billableRate:        body.billableRate !== undefined ? Number(body.billableRate) : 800,
        homeZip:             body.homeZip     ? String(body.homeZip)     : "00000",
        certifications:      Array.isArray(body.certifications) ? body.certifications.map(String) : [],
        allowedShopDays:     body.allowedShopDays     !== undefined ? Number(body.allowedShopDays)     : 5,
        shopDaysUsedYtd:     body.shopDaysUsedYtd     !== undefined ? Number(body.shopDaysUsedYtd)     : 0,
        allowedTrainingDays: body.allowedTrainingDays !== undefined ? Number(body.allowedTrainingDays) : 3,
        trainingDaysUsedYtd: body.trainingDaysUsedYtd !== undefined ? Number(body.trainingDaysUsedYtd): 0,
        utilizationPct:      body.utilizationPct      !== undefined ? Number(body.utilizationPct)      : 0,
        isActive:            body.isActive !== undefined ? Boolean(body.isActive) : true,
        organizationId:      orgId,
      } as any);
      return json({ success: true, id, message: "Employee created successfully." }, 201);
    } catch (e) {
      return err(`Failed to create employee: ${e instanceof Error ? e.message : "Unknown error"}`, 500);
    }
  }),
});

// GET /api/v1/employees/:id  (admin)
http.route({
  pathPrefix: "/api/v1/employees/",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "admin");
    if (!valid) return response!;
    const id = lastSegment(new URL(request.url));
    try {
      const emp = await ctx.runQuery(api.employees.get, { id: id as any });
      if (!emp || !sameOrg(emp, info?.organizationId)) return err("Employee not found", 404);
      return json({ data: emp });
    } catch {
      return err("Invalid employee ID", 400);
    }
  }),
});

// ── Invoices ──────────────────────────────────────────────────────────────────

http.route({
  path: "/api/v1/invoices",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "read");
    if (!valid) return response!;
    const orgId  = info?.organizationId as any;
    const url    = new URL(request.url);
    const status = url.searchParams.get("status") ?? undefined;
    const invoices = await ctx.runQuery(api.invoices.list, { status, organizationId: orgId }) as unknown[];
    return json({ data: invoices, count: invoices.length });
  }),
});

// POST /api/v1/invoices  — create invoice manually
http.route({
  path: "/api/v1/invoices",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "write");
    if (!valid) return response!;
    const orgId = info?.organizationId as any;

    let body: Record<string, unknown>;
    try { body = await request.json() as Record<string, unknown>; }
    catch { return err("Invalid JSON body"); }

    if (!body.customerId)  return err("Missing required field: customerId");
    if (!body.totalAmount) return err("Missing required field: totalAmount");

    const lineItems = Array.isArray(body.lineItems) ? body.lineItems : [
      { service: body.serviceDescription ?? "Service", quantity: 1, rate: Number(body.totalAmount), total: Number(body.totalAmount) },
    ];

    try {
      const id = await ctx.runMutation(api.invoices.create, {
        customerId:     body.customerId as any,
        jobId:          body.jobId     as any ?? undefined,
        techId:         body.techId   as any ?? undefined,
        lineItems:      lineItems as any,
        totalAmount:    Number(body.totalAmount),
        status:         body.status       ? String(body.status)       : "draft",
        notes:          body.notes        ? String(body.notes)        : undefined,
        poNumber:       body.poNumber     ? String(body.poNumber)     : undefined,
        scheduledDate:  body.scheduledDate? String(body.scheduledDate): undefined,
        organizationId: orgId,
      });

      await ctx.runAction(api.webhooksNode.dispatch, {
        event:          "invoice.created",
        payload:        JSON.stringify({ id: String(id), customerId: String(body.customerId), totalAmount: body.totalAmount }),
        organizationId: orgId,
      });

      return json({ success: true, id, message: "Invoice created successfully." }, 201);
    } catch (e) {
      return err(`Failed to create invoice: ${e instanceof Error ? e.message : "Unknown error"}`, 500);
    }
  }),
});

// GET /api/v1/invoices/:id
http.route({
  pathPrefix: "/api/v1/invoices/",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "read");
    if (!valid) return response!;
    const id = lastSegment(new URL(request.url));
    try {
      const inv = await ctx.runQuery(api.invoices.get, { id: id as any });
      if (!inv || !sameOrg(inv, info?.organizationId)) return err("Invoice not found", 404);
      return json({ data: inv });
    } catch {
      return err("Invalid invoice ID", 400);
    }
  }),
});

// PUT /api/v1/invoices/:id  — update status, line items, notes, etc.
http.route({
  pathPrefix: "/api/v1/invoices/",
  method: "PUT",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "write");
    if (!valid) return response!;
    const id = lastSegment(new URL(request.url));

    let body: Record<string, unknown>;
    try { body = await request.json() as Record<string, unknown>; }
    catch { return err("Invalid JSON body"); }

    try {
      const prevInv = await ctx.runQuery(api.invoices.get, { id: id as any }) as any;
      if (!prevInv || !sameOrg(prevInv, info?.organizationId)) return err("Invoice not found", 404);

      const updated = await ctx.runMutation(api.invoices.update, {
        id:          id as any,
        status:      body.status      ? String(body.status)      : undefined,
        techId:      body.techId     as any ?? undefined,
        lineItems:   body.lineItems  as any ?? undefined,
        totalAmount: body.totalAmount !== undefined ? Number(body.totalAmount) : undefined,
        notes:       body.notes       ? String(body.notes)       : undefined,
        poNumber:    body.poNumber    ? String(body.poNumber)     : undefined,
      } as any);

      if (body.status === "paid" && prevInv.status !== "paid") {
        await ctx.runAction(api.webhooksNode.dispatch, {
          event:          "invoice.paid",
          payload:        JSON.stringify({
            id:            String(id),
            customerId:    String(prevInv.customerId),
            totalAmount:   prevInv.totalAmount,
            invoiceNumber: prevInv.invoiceNumber,
          }),
          organizationId: info?.organizationId as any,
        });
      }

      return json({ success: true, data: updated });
    } catch (e) {
      return err(`Failed to update invoice: ${e instanceof Error ? e.message : "Unknown error"}`, 500);
    }
  }),
});

// ── Open Jobs ─────────────────────────────────────────────────────────────────

http.route({
  path: "/api/v1/open-jobs",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "read");
    if (!valid) return response!;
    const orgId    = info?.organizationId as any;
    const openJobs = await ctx.runQuery(api.openJobs.list, { organizationId: orgId }) as unknown[];
    return json({ data: openJobs, count: openJobs.length });
  }),
});

http.route({
  path: "/api/v1/open-jobs",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "write");
    if (!valid) return response!;
    const orgId = info?.organizationId as any;

    let body: Record<string, unknown>;
    try { body = await request.json() as Record<string, unknown>; }
    catch { return err("Invalid JSON body"); }

    if (!body.title)      return err("Missing required field: title");
    if (!body.clientName) return err("Missing required field: clientName");

    try {
      const id = await ctx.runMutation(api.openJobs.create, {
        title:          String(body.title),
        clientName:     String(body.clientName),
        clientAddress:  body.clientAddress ? String(body.clientAddress) : undefined,
        zipCode:        body.zipCode       ? String(body.zipCode)       : undefined,
        certRequired:   body.certRequired  ? String(body.certRequired)  : "any",
        priority:       body.priority      ? String(body.priority)      : "medium",
        notes:          body.notes         ? String(body.notes)         : undefined,
        organizationId: orgId,
      } as any);
      return json({ success: true, id, message: "Open job created." }, 201);
    } catch (e) {
      return err(`Failed to create open job: ${e instanceof Error ? e.message : "Unknown error"}`, 500);
    }
  }),
});

// ── Time-Off Requests ─────────────────────────────────────────────────────────

http.route({
  path: "/api/v1/time-off",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "admin");
    if (!valid) return response!;
    const orgId    = info?.organizationId as any;
    const requests = await ctx.runQuery(api.timeoff.list, { organizationId: orgId }) as unknown[];
    return json({ data: requests, count: requests.length });
  }),
});

http.route({
  path: "/api/v1/time-off",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "write");
    if (!valid) return response!;
    const orgId = info?.organizationId as any;

    let body: Record<string, unknown>;
    try { body = await request.json() as Record<string, unknown>; }
    catch { return err("Invalid JSON body"); }

    if (!body.employeeId) return err("Missing required field: employeeId");
    if (!body.startDate)  return err("Missing required field: startDate");
    if (!body.endDate)    return err("Missing required field: endDate");
    if (!body.type)       return err("Missing required field: type (vacation|personal|training|other)");

    try {
      const id = await ctx.runMutation(api.timeoff.create, {
        employeeId:    body.employeeId as any,
        type:          String(body.type),
        requestedDate: String(body.startDate),
        endDate:       body.endDate ? String(body.endDate) : undefined,
        reason:        body.reason  ? String(body.reason)  : undefined,
        notes:         body.notes   ? String(body.notes)   : undefined,
        organizationId: orgId,
      } as any);

      await ctx.runAction(api.webhooksNode.dispatch, {
        event:          "time_off.submitted",
        payload:        JSON.stringify({ id: String(id), employeeId: String(body.employeeId), startDate: body.startDate, endDate: body.endDate }),
        organizationId: orgId,
      });

      return json({ success: true, id, message: "Time-off request submitted." }, 201);
    } catch (e) {
      return err(`Failed to submit time-off: ${e instanceof Error ? e.message : "Unknown error"}`, 500);
    }
  }),
});

// ── Service Requests ──────────────────────────────────────────────────────────

http.route({
  path: "/api/v1/service-requests",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "read");
    if (!valid) return response!;
    const orgId    = info?.organizationId as any;
    const requests = await ctx.runQuery(api.serviceRequests.list, { organizationId: orgId }) as unknown[];
    return json({ data: requests, count: requests.length });
  }),
});

http.route({
  path: "/api/v1/service-requests",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "write");
    if (!valid) return response!;
    const orgId = info?.organizationId as any;

    let body: Record<string, unknown>;
    try { body = await request.json() as Record<string, unknown>; }
    catch { return err("Invalid JSON body"); }

    if (!body.customerId)  return err("Missing required field: customerId");
    if (!body.serviceType) return err("Missing required field: serviceType");
    if (!body.description) return err("Missing required field: description");

    try {
      const id = await ctx.runMutation(api.serviceRequests.create, {
        customerId:   body.customerId  as any,
        serviceType:  String(body.serviceType),
        description:  String(body.description),
        priority:     body.priority    ? String(body.priority)    : "medium",
        contactName:  body.contactName ? String(body.contactName) : undefined,
        contactPhone: body.contactPhone? String(body.contactPhone): undefined,
        organizationId: orgId,
      } as any);

      await ctx.runAction(api.webhooksNode.dispatch, {
        event:          "service_request.created",
        payload:        JSON.stringify({ id: String(id), customerId: String(body.customerId), serviceType: body.serviceType }),
        organizationId: orgId,
      });

      return json({ success: true, id, message: "Service request created." }, 201);
    } catch (e) {
      return err(`Failed to create service request: ${e instanceof Error ? e.message : "Unknown error"}`, 500);
    }
  }),
});

// ── Analytics ─────────────────────────────────────────────────────────────────

http.route({
  path: "/api/v1/analytics",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "admin");
    if (!valid) return response!;
    const orgId = info?.organizationId as any;

    const [summary, userStats, keyStats, hookStats] = await Promise.all([
      ctx.runQuery(api.dashboard.summary, { organizationId: orgId }),
      ctx.runQuery(api.users.getStats,    { organizationId: orgId }),
      ctx.runQuery(api.apiKeys.getStats,  { organizationId: orgId }),
      ctx.runQuery(api.webhooks.getStats, { organizationId: orgId }),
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
      version:     "2.0.0",
      baseUrl:     "https://quixotic-partridge-824.convex.site",
      authHeader:  "Authorization: Bearer <your_api_key>",
      description: "REST API for integrating external applications with TechForce Pro. All data is scoped to your organization — API keys can only access data belonging to your account.",
      endpoints: [
        { method: "GET",    path: "/api/v1/healthz",           auth: false,   description: "Health check — no auth required" },
        { method: "GET",    path: "/api/v1/me",                auth: "any",   description: "Info about your API key and permissions" },
        { method: "GET",    path: "/api/v1/jobs",              auth: "read",  description: "List jobs. ?status=<val> ?date=YYYY-MM-DD" },
        { method: "POST",   path: "/api/v1/jobs",              auth: "write", description: "Create a job" },
        { method: "GET",    path: "/api/v1/jobs/:id",          auth: "read",  description: "Get a single job by ID" },
        { method: "PUT",    path: "/api/v1/jobs/:id",          auth: "write", description: "Update a job. status=completed triggers auto-invoice + webhook" },
        { method: "DELETE", path: "/api/v1/jobs/:id",          auth: "admin", description: "Delete a job (admin only)" },
        { method: "GET",    path: "/api/v1/customers",         auth: "read",  description: "List customers" },
        { method: "POST",   path: "/api/v1/customers",         auth: "write", description: "Create a customer" },
        { method: "GET",    path: "/api/v1/customers/:id",     auth: "read",  description: "Get a single customer" },
        { method: "PUT",    path: "/api/v1/customers/:id",     auth: "write", description: "Update a customer" },
        { method: "GET",    path: "/api/v1/employees",         auth: "admin", description: "List employees (admin)" },
        { method: "POST",   path: "/api/v1/employees",         auth: "admin", description: "Create an employee (admin)" },
        { method: "GET",    path: "/api/v1/employees/:id",     auth: "admin", description: "Get a single employee (admin)" },
        { method: "GET",    path: "/api/v1/invoices",          auth: "read",  description: "List invoices. ?status=<val>" },
        { method: "POST",   path: "/api/v1/invoices",          auth: "write", description: "Create an invoice" },
        { method: "GET",    path: "/api/v1/invoices/:id",      auth: "read",  description: "Get a single invoice" },
        { method: "PUT",    path: "/api/v1/invoices/:id",      auth: "write", description: "Update invoice. status=paid fires invoice.paid webhook" },
        { method: "GET",    path: "/api/v1/open-jobs",         auth: "read",  description: "List unscheduled open job queue" },
        { method: "POST",   path: "/api/v1/open-jobs",         auth: "write", description: "Add an open job to the queue" },
        { method: "GET",    path: "/api/v1/time-off",          auth: "admin", description: "List time-off requests (admin)" },
        { method: "POST",   path: "/api/v1/time-off",          auth: "write", description: "Submit a time-off request" },
        { method: "GET",    path: "/api/v1/service-requests",  auth: "read",  description: "List service requests" },
        { method: "POST",   path: "/api/v1/service-requests",  auth: "write", description: "Create a service request" },
        { method: "GET",    path: "/api/v1/analytics",         auth: "admin", description: "Full analytics snapshot (org-scoped)" },
        { method: "POST",   path: "/api/v1/webhooks/test",     auth: "admin", description: "Test fire a webhook by webhookId" },
      ],
      webhookEvents: [
        "job.created", "job.updated", "job.status_changed", "job.completed",
        "invoice.created", "invoice.paid", "invoice.sent", "invoice.overdue", "invoice.voided",
        "customer.created", "customer.updated", "customer.deactivated",
        "employee.created", "employee.updated", "employee.deactivated",
        "time_off.submitted", "time_off.approved", "time_off.denied",
        "service_request.created", "service_request.assigned", "service_request.resolved",
        "open_job.created", "open_job.assigned", "open_job.cancelled",
        "schedule.created", "schedule.updated", "schedule.cancelled",
        "api_key.created", "api_key.revoked",
        "import.completed",
        "alert.shop_day_exceeded", "alert.utilization_low", "alert.return_job_created",
      ],
      webhookSignature: {
        header:      "X-TechForce-Signature",
        format:      "sha256=<hmac>",
        description: "HMAC-SHA256 of the raw JSON body using your webhook secret",
      },
      permissions: {
        read:  "Read access to jobs, customers, invoices, open-jobs, service requests",
        write: "Read + create/update jobs, customers, invoices, open-jobs, time-off, service requests",
        admin: "Full access including employees, analytics, webhook testing, delete operations",
      },
      isolation: "All API responses are scoped to your organization. Cross-org access is blocked at the key validation layer.",
    };
    return json(docs);
  }),
});

export default http;
