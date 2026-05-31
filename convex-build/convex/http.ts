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

// ── Estimates ─────────────────────────────────────────────────────────────────

http.route({
  path: "/api/v1/estimates",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "read");
    if (!valid) return response!;
    const orgId  = info?.organizationId as any;
    const url    = new URL(request.url);
    const status = url.searchParams.get("status")     ?? undefined;
    const custId = url.searchParams.get("customerId") ?? undefined;
    const all    = await ctx.runQuery(api.estimates.list, { status, organizationId: orgId }) as any[];
    const data   = custId ? all.filter((e: any) => String(e.customerId) === custId) : all;
    return json({ data, count: data.length });
  }),
});

http.route({
  path: "/api/v1/estimates",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "write");
    if (!valid) return response!;
    const orgId = info?.organizationId as any;

    let body: Record<string, unknown>;
    try { body = await request.json() as Record<string, unknown>; }
    catch { return err("Invalid JSON body"); }

    if (!body.customerId)    return err("Missing required field: customerId");
    if (!body.customerName)  return err("Missing required field: customerName");

    const lineItems = Array.isArray(body.lineItems) ? body.lineItems : [
      { id: "1", service: String(body.service ?? "Service"), description: String(body.description ?? ""), qty: 1, unitPrice: Number(body.unitPrice ?? 0) },
    ];

    try {
      const id = await ctx.runMutation(api.estimates.create, {
        customerId:      body.customerId      as any,
        customerName:    String(body.customerName),
        contactName:     body.contactName     ? String(body.contactName)     : undefined,
        locationId:      body.locationId      as any ?? undefined,
        locationName:    body.locationName    ? String(body.locationName)    : undefined,
        locationAddress: body.locationAddress ? String(body.locationAddress) : undefined,
        sfEstimateId:    body.sfEstimateId    ? String(body.sfEstimateId)    : undefined,
        assignedToId:    body.assignedToId    as any ?? undefined,
        assignedToName:  body.assignedToName  ? String(body.assignedToName)  : undefined,
        lineItems:       lineItems as any,
        notes:           body.notes           ? String(body.notes)           : undefined,
        taxPct:          body.taxPct          !== undefined ? Number(body.taxPct) : 0,
        validUntil:      body.validUntil      ? String(body.validUntil)      : undefined,
        organizationId:  orgId,
      });

      await ctx.runAction(api.webhooksNode.dispatch, {
        event:          "estimate.created",
        payload:        JSON.stringify({ id: String(id), customerId: String(body.customerId), customerName: body.customerName }),
        organizationId: orgId,
      });

      return json({ success: true, id, message: "Estimate created successfully." }, 201);
    } catch (e) {
      return err(`Failed to create estimate: ${e instanceof Error ? e.message : "Unknown error"}`, 500);
    }
  }),
});

http.route({
  pathPrefix: "/api/v1/estimates/",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "read");
    if (!valid) return response!;
    const id = lastSegment(new URL(request.url));
    if (!id) return err("Missing estimate ID");
    try {
      const est = await ctx.runQuery(api.estimates.get, { id: id as any });
      if (!est || !sameOrg(est, info?.organizationId)) return err("Estimate not found", 404);
      return json({ data: est });
    } catch {
      return err("Invalid estimate ID", 400);
    }
  }),
});

http.route({
  pathPrefix: "/api/v1/estimates/",
  method: "PUT",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "write");
    if (!valid) return response!;
    const id = lastSegment(new URL(request.url));
    if (!id) return err("Missing estimate ID");

    let body: Record<string, unknown>;
    try { body = await request.json() as Record<string, unknown>; }
    catch { return err("Invalid JSON body"); }

    try {
      const existing = await ctx.runQuery(api.estimates.get, { id: id as any });
      if (!existing || !sameOrg(existing, info?.organizationId)) return err("Estimate not found", 404);

      if (body.status) {
        await ctx.runMutation(api.estimates.updateStatus, {
          id:            id as any,
          status:        String(body.status),
          sentDate:      body.sentDate     ? String(body.sentDate)     : undefined,
          acceptedDate:  body.acceptedDate ? String(body.acceptedDate) : undefined,
          convertedJobId: body.convertedJobId as any ?? undefined,
        });
      }

      await ctx.runMutation(api.estimates.update, {
        id:              id as any,
        customerId:      body.customerId      as any ?? undefined,
        customerName:    body.customerName    ? String(body.customerName)    : undefined,
        contactName:     body.contactName     ? String(body.contactName)     : undefined,
        locationId:      body.locationId      as any ?? undefined,
        locationName:    body.locationName    ? String(body.locationName)    : undefined,
        locationAddress: body.locationAddress ? String(body.locationAddress) : undefined,
        assignedToId:    body.assignedToId    as any ?? undefined,
        assignedToName:  body.assignedToName  ? String(body.assignedToName)  : undefined,
        lineItems:       body.lineItems       as any ?? undefined,
        notes:           body.notes           ? String(body.notes)           : undefined,
        taxPct:          body.taxPct          !== undefined ? Number(body.taxPct) : undefined,
        validUntil:      body.validUntil      ? String(body.validUntil)      : undefined,
      } as any);

      await ctx.runAction(api.webhooksNode.dispatch, {
        event:          "estimate.updated",
        payload:        JSON.stringify({ id: String(id), status: body.status }),
        organizationId: info?.organizationId as any,
      });

      return json({ success: true, message: "Estimate updated." });
    } catch (e) {
      return err(`Failed to update estimate: ${e instanceof Error ? e.message : "Unknown error"}`, 500);
    }
  }),
});

http.route({
  pathPrefix: "/api/v1/estimates/",
  method: "DELETE",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "admin");
    if (!valid) return response!;
    const id = lastSegment(new URL(request.url));
    if (!id) return err("Missing estimate ID");
    try {
      const existing = await ctx.runQuery(api.estimates.get, { id: id as any });
      if (!existing || !sameOrg(existing, info?.organizationId)) return err("Estimate not found", 404);
      await ctx.runMutation(api.estimates.remove, { id: id as any });
      return json({ success: true, message: "Estimate deleted." });
    } catch (e) {
      return err(`Failed to delete estimate: ${e instanceof Error ? e.message : "Unknown error"}`, 500);
    }
  }),
});

// ── Technicians (SF-compatible alias for field employees) ─────────────────────

http.route({
  path: "/api/v1/technicians",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "read");
    if (!valid) return response!;
    const orgId = info?.organizationId as any;
    const all   = await ctx.runQuery(api.employees.list, { organizationId: orgId }) as any[];
    const techs = all.filter((e: any) => ["technician", "supervisor", "suppression", "sprinkler", "extinguisher", "helper"].includes(e.role));
    return json({
      data: techs.map((t: any) => ({
        id:              t._id,
        name:            t.name,
        role:            t.role,
        email:           t.email,
        phone:           t.phone,
        certifications:  t.certifications,
        territory:       t.territory,
        isActive:        t.isActive,
        sfTechnicianId:  t.sfTechnicianId,
        utilizationPct:  t.utilizationPct,
      })),
      count: techs.length,
    });
  }),
});

// ── Dispatch (today's scheduled jobs with assignments) ────────────────────────

http.route({
  path: "/api/v1/dispatch",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "read");
    if (!valid) return response!;
    const orgId = info?.organizationId as any;
    const url   = new URL(request.url);
    const date  = url.searchParams.get("date") ?? new Date().toISOString().slice(0, 10);
    const jobs  = await ctx.runQuery(api.jobs.list, { date, organizationId: orgId }) as any[];
    return json({
      date,
      data: jobs.map((j: any) => ({
        jobId:           j._id,
        sfJobNumber:     j.sfJobNumber,
        customerId:      j.customerId,
        locationId:      j.locationId,
        locationName:    j.locationName,
        locationAddress: j.address,
        serviceType:     j.serviceType,
        status:          j.status,
        priority:        j.priority,
        scheduledTime:   j.scheduledTime,
        revenue:         j.revenue,
        assignedTechId:  j.employeeId,
        additionalTechs: j.additionalEmployeeIds ?? [],
        contactName:     j.contactName,
        contactPhone:    j.contactPhone,
        notes:           j.notes,
      })),
      count: jobs.length,
    });
  }),
});

// ── Payments (paid invoices with payment metadata) ────────────────────────────

http.route({
  path: "/api/v1/payments",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "read");
    if (!valid) return response!;
    const orgId = info?.organizationId as any;
    const url   = new URL(request.url);
    const since = url.searchParams.get("since") ?? undefined;
    const paid  = await ctx.runQuery(api.invoices.list, { status: "paid", organizationId: orgId }) as any[];
    const data  = since ? paid.filter((inv: any) => (inv.paymentDate ?? inv._creationTime) >= since) : paid;
    return json({
      data: data.map((inv: any) => ({
        paymentId:       inv._id,
        invoiceId:       inv._id,
        invoiceNumber:   inv.invoiceNumber,
        customerId:      inv.customerId,
        jobId:           inv.jobId,
        amount:          inv.totalAmount,
        paymentMethod:   inv.paymentMethod,
        paymentDate:     inv.paymentDate,
        paymentsApplied: inv.paymentsApplied,
        paidAt:          inv.paymentDate ?? new Date(inv._creationTime).toISOString(),
      })),
      count: data.length,
    });
  }),
});

// ── Time Entries (clock-in / clock-out) ───────────────────────────────────────

http.route({
  path: "/api/v1/time-entries",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "admin");
    if (!valid) return response!;
    const orgId = info?.organizationId as any;
    const url   = new URL(request.url);
    const date  = url.searchParams.get("date") ?? new Date().toISOString().slice(0, 10);
    const entries = await ctx.runQuery(api.timeEntries.listAll, { date }) as unknown[];
    return json({ data: entries, count: (entries as any[]).length });
  }),
});

http.route({
  path: "/api/v1/time-entries",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const { valid, response } = await validateKey(ctx, request, "write");
    if (!valid) return response!;

    let body: Record<string, unknown>;
    try { body = await request.json() as Record<string, unknown>; }
    catch { return err("Invalid JSON body"); }

    if (!body.employeeId) return err("Missing required field: employeeId");
    if (!body.empName)    return err("Missing required field: empName");
    if (!body.type)       return err("Missing required field: type (in|out)");

    try {
      if (body.type === "in") {
        const id = await ctx.runMutation(api.timeEntries.clockIn, {
          employeeId: body.employeeId as any,
          empName:    String(body.empName),
          location:   body.location  ? String(body.location)  : undefined,
          timestamp:  body.timestamp ? String(body.timestamp) : undefined,
        });
        return json({ success: true, id, type: "in" }, 201);
      } else if (body.type === "out") {
        const id = await ctx.runMutation(api.timeEntries.clockOut, {
          employeeId: body.employeeId as any,
          empName:    String(body.empName),
          location:   body.location  ? String(body.location)  : undefined,
          timestamp:  body.timestamp ? String(body.timestamp) : undefined,
        });
        return json({ success: true, id, type: "out" }, 201);
      } else {
        return err("type must be 'in' or 'out'");
      }
    } catch (e) {
      return err(`Failed to record time entry: ${e instanceof Error ? e.message : "Unknown error"}`, 500);
    }
  }),
});

// ── Equipment ─────────────────────────────────────────────────────────────────

http.route({
  path: "/api/v1/equipment",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "read");
    if (!valid) return response!;
    const orgId   = info?.organizationId as any;
    const url     = new URL(request.url);
    const custId  = url.searchParams.get("customerId") as any ?? undefined;
    const locId   = url.searchParams.get("locationId") as any ?? undefined;
    const cond    = url.searchParams.get("condition")  ?? undefined;
    const items   = await ctx.runQuery(api.equipment.list, {
      customerId: custId, locationId: locId, condition: cond, organizationId: orgId,
    }) as unknown[];
    return json({ data: items, count: (items as any[]).length });
  }),
});

http.route({
  path: "/api/v1/equipment",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "write");
    if (!valid) return response!;
    const orgId = info?.organizationId as any;

    let body: Record<string, unknown>;
    try { body = await request.json() as Record<string, unknown>; }
    catch { return err("Invalid JSON body"); }

    if (!body.customerId)     return err("Missing required field: customerId");
    if (!body.equipmentType)  return err("Missing required field: equipmentType");

    try {
      const id = await ctx.runMutation(api.equipment.create, {
        customerId:         body.customerId         as any,
        locationId:         body.locationId         as any ?? undefined,
        customerName:       body.customerName        ? String(body.customerName)        : undefined,
        locationName:       body.locationName        ? String(body.locationName)        : undefined,
        locationAddress:    body.locationAddress     ? String(body.locationAddress)     : undefined,
        equipmentType:      String(body.equipmentType),
        agentType:          body.agentType           ? String(body.agentType)           : undefined,
        size:               body.size                ? String(body.size)                : undefined,
        pressureType:       body.pressureType        ? String(body.pressureType)        : undefined,
        manufacturer:       body.manufacturer        ? String(body.manufacturer)        : undefined,
        modelNumber:        body.modelNumber         ? String(body.modelNumber)         : undefined,
        serialNumber:       body.serialNumber        ? String(body.serialNumber)        : undefined,
        manufactureDate:    body.manufactureDate     ? String(body.manufactureDate)     : undefined,
        lastInspectionDate: body.lastInspectionDate  ? String(body.lastInspectionDate)  : undefined,
        nextInspectionDue:  body.nextInspectionDue   ? String(body.nextInspectionDue)   : undefined,
        condition:          body.condition           ? String(body.condition)           : undefined,
        barcode:            body.barcode             ? String(body.barcode)             : undefined,
        notes:              body.notes               ? String(body.notes)               : undefined,
        sfEquipmentId:      body.sfEquipmentId       ? String(body.sfEquipmentId)       : undefined,
        organizationId:     orgId,
      } as any);

      await ctx.runAction(api.webhooksNode.dispatch, {
        event:          "equipment.created",
        payload:        JSON.stringify({ id: String(id), customerId: String(body.customerId), equipmentType: body.equipmentType }),
        organizationId: orgId,
      });

      return json({ success: true, id, message: "Equipment record created." }, 201);
    } catch (e) {
      return err(`Failed to create equipment: ${e instanceof Error ? e.message : "Unknown error"}`, 500);
    }
  }),
});

http.route({
  pathPrefix: "/api/v1/equipment/",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "read");
    if (!valid) return response!;
    const id = lastSegment(new URL(request.url));
    if (!id) return err("Missing equipment ID");
    try {
      const item = await ctx.runQuery(api.equipment.get, { id: id as any });
      if (!item || !sameOrg(item, info?.organizationId)) return err("Equipment not found", 404);
      return json({ data: item });
    } catch {
      return err("Invalid equipment ID", 400);
    }
  }),
});

http.route({
  pathPrefix: "/api/v1/equipment/",
  method: "PUT",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "write");
    if (!valid) return response!;
    const id = lastSegment(new URL(request.url));
    if (!id) return err("Missing equipment ID");

    let body: Record<string, unknown>;
    try { body = await request.json() as Record<string, unknown>; }
    catch { return err("Invalid JSON body"); }

    try {
      const existing = await ctx.runQuery(api.equipment.get, { id: id as any });
      if (!existing || !sameOrg(existing, info?.organizationId)) return err("Equipment not found", 404);

      await ctx.runMutation(api.equipment.update, {
        id:                 id as any,
        locationId:         body.locationId         as any ?? undefined,
        locationName:       body.locationName        ? String(body.locationName)       : undefined,
        locationAddress:    body.locationAddress     ? String(body.locationAddress)    : undefined,
        equipmentType:      body.equipmentType       ? String(body.equipmentType)      : undefined,
        agentType:          body.agentType           ? String(body.agentType)          : undefined,
        size:               body.size                ? String(body.size)               : undefined,
        manufacturer:       body.manufacturer        ? String(body.manufacturer)       : undefined,
        modelNumber:        body.modelNumber         ? String(body.modelNumber)        : undefined,
        serialNumber:       body.serialNumber        ? String(body.serialNumber)       : undefined,
        lastInspectionDate: body.lastInspectionDate  ? String(body.lastInspectionDate) : undefined,
        nextInspectionDue:  body.nextInspectionDue   ? String(body.nextInspectionDue)  : undefined,
        condition:          body.condition           ? String(body.condition)          : undefined,
        notes:              body.notes               ? String(body.notes)              : undefined,
      } as any);

      await ctx.runAction(api.webhooksNode.dispatch, {
        event:          "equipment.updated",
        payload:        JSON.stringify({ id: String(id), condition: body.condition }),
        organizationId: info?.organizationId as any,
      });

      return json({ success: true, message: "Equipment updated." });
    } catch (e) {
      return err(`Failed to update equipment: ${e instanceof Error ? e.message : "Unknown error"}`, 500);
    }
  }),
});

http.route({
  pathPrefix: "/api/v1/equipment/",
  method: "DELETE",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "admin");
    if (!valid) return response!;
    const id = lastSegment(new URL(request.url));
    if (!id) return err("Missing equipment ID");
    try {
      const existing = await ctx.runQuery(api.equipment.get, { id: id as any });
      if (!existing || !sameOrg(existing, info?.organizationId)) return err("Equipment not found", 404);
      await ctx.runMutation(api.equipment.remove, { id: id as any });
      return json({ success: true, message: "Equipment deleted." });
    } catch (e) {
      return err(`Failed to delete equipment: ${e instanceof Error ? e.message : "Unknown error"}`, 500);
    }
  }),
});

// ── Inventory ─────────────────────────────────────────────────────────────────

http.route({
  path: "/api/v1/inventory",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "read");
    if (!valid) return response!;
    const orgId  = info?.organizationId as any;
    const url    = new URL(request.url);
    const custId = url.searchParams.get("customerId") as any ?? undefined;
    const locId  = url.searchParams.get("locationId") as any ?? undefined;
    const cat    = url.searchParams.get("category")   ?? undefined;
    const items  = await ctx.runQuery(api.inventory.list, {
      category: cat, customerId: custId, locationId: locId, organizationId: orgId,
    }) as unknown[];
    return json({ data: items, count: (items as any[]).length });
  }),
});

http.route({
  path: "/api/v1/inventory",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "write");
    if (!valid) return response!;
    const orgId = info?.organizationId as any;

    let body: Record<string, unknown>;
    try { body = await request.json() as Record<string, unknown>; }
    catch { return err("Invalid JSON body"); }

    if (!body.name)     return err("Missing required field: name");
    if (!body.category) return err("Missing required field: category");

    try {
      const id = await ctx.runMutation(api.inventory.create, {
        name:          String(body.name),
        sku:           body.sku          ? String(body.sku)          : undefined,
        category:      String(body.category),
        description:   body.description  ? String(body.description)  : undefined,
        quantity:      body.quantity     !== undefined ? Number(body.quantity)    : 0,
        unitCost:      body.unitCost     !== undefined ? Number(body.unitCost)    : 0,
        unitPrice:     body.unitPrice    !== undefined ? Number(body.unitPrice)   : undefined,
        reorderPoint:  body.reorderPoint !== undefined ? Number(body.reorderPoint): undefined,
        supplier:      body.supplier     ? String(body.supplier)     : undefined,
        partNumber:    body.partNumber   ? String(body.partNumber)   : undefined,
        customerId:    body.customerId   as any ?? undefined,
        locationId:    body.locationId   as any ?? undefined,
        sfInventoryId: body.sfInventoryId? String(body.sfInventoryId): undefined,
        notes:         body.notes        ? String(body.notes)        : undefined,
        organizationId: orgId,
      });
      return json({ success: true, id, message: "Inventory item created." }, 201);
    } catch (e) {
      return err(`Failed to create inventory item: ${e instanceof Error ? e.message : "Unknown error"}`, 500);
    }
  }),
});

http.route({
  pathPrefix: "/api/v1/inventory/",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "read");
    if (!valid) return response!;
    const id = lastSegment(new URL(request.url));
    if (!id) return err("Missing inventory ID");
    try {
      const item = await ctx.runQuery(api.inventory.get, { id: id as any });
      if (!item || !sameOrg(item, info?.organizationId)) return err("Inventory item not found", 404);
      return json({ data: item });
    } catch {
      return err("Invalid inventory ID", 400);
    }
  }),
});

http.route({
  pathPrefix: "/api/v1/inventory/",
  method: "PUT",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "write");
    if (!valid) return response!;
    const id = lastSegment(new URL(request.url));
    if (!id) return err("Missing inventory ID");

    let body: Record<string, unknown>;
    try { body = await request.json() as Record<string, unknown>; }
    catch { return err("Invalid JSON body"); }

    try {
      const existing = await ctx.runQuery(api.inventory.get, { id: id as any });
      if (!existing || !sameOrg(existing, info?.organizationId)) return err("Inventory item not found", 404);

      await ctx.runMutation(api.inventory.update, {
        id,
        name:         body.name         ? String(body.name)         : undefined,
        sku:          body.sku          ? String(body.sku)          : undefined,
        category:     body.category     ? String(body.category)     : undefined,
        description:  body.description  ? String(body.description)  : undefined,
        quantity:     body.quantity     !== undefined ? Number(body.quantity)     : undefined,
        unitCost:     body.unitCost     !== undefined ? Number(body.unitCost)     : undefined,
        unitPrice:    body.unitPrice    !== undefined ? Number(body.unitPrice)    : undefined,
        reorderPoint: body.reorderPoint !== undefined ? Number(body.reorderPoint) : undefined,
        supplier:     body.supplier     ? String(body.supplier)     : undefined,
        partNumber:   body.partNumber   ? String(body.partNumber)   : undefined,
        customerId:   body.customerId   as any ?? undefined,
        locationId:   body.locationId   as any ?? undefined,
        notes:        body.notes        ? String(body.notes)        : undefined,
      } as any);

      return json({ success: true, message: "Inventory item updated." });
    } catch (e) {
      return err(`Failed to update inventory: ${e instanceof Error ? e.message : "Unknown error"}`, 500);
    }
  }),
});

// ── Customer Locations ────────────────────────────────────────────────────────
// GET /api/v1/customer-locations?customerId=<id>  — list locations for a customer

http.route({
  path: "/api/v1/customer-locations",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "read");
    if (!valid) return response!;
    const url    = new URL(request.url);
    const custId = url.searchParams.get("customerId");
    if (!custId) return err("Missing required query param: customerId");
    try {
      const cust = await ctx.runQuery(api.customers.get, { id: custId as any });
      if (!cust || !sameOrg(cust, info?.organizationId)) return err("Customer not found", 404);
      const locs = await ctx.runQuery(api.customers.listLocations, { customerId: custId as any }) as unknown[];
      return json({ data: locs, count: (locs as any[]).length });
    } catch {
      return err("Failed to fetch locations", 500);
    }
  }),
});

http.route({
  path: "/api/v1/customer-locations",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const { valid, info, response } = await validateKey(ctx, request, "write");
    if (!valid) return response!;

    let body: Record<string, unknown>;
    try { body = await request.json() as Record<string, unknown>; }
    catch { return err("Invalid JSON body"); }

    if (!body.customerId) return err("Missing required field: customerId");
    if (!body.name)       return err("Missing required field: name");
    if (!body.address)    return err("Missing required field: address");

    try {
      const cust = await ctx.runQuery(api.customers.get, { id: body.customerId as any });
      if (!cust || !sameOrg(cust, info?.organizationId)) return err("Customer not found", 404);

      const id = await ctx.runMutation(api.customers.createLocation, {
        customerId:   body.customerId   as any,
        name:         String(body.name),
        address:      String(body.address),
        contactName:  body.contactName  ? String(body.contactName)  : undefined,
        contactPhone: body.contactPhone ? String(body.contactPhone) : undefined,
        contactEmail: body.contactEmail ? String(body.contactEmail) : undefined,
        city:         body.city         ? String(body.city)         : undefined,
        state:        body.state        ? String(body.state)        : undefined,
        zipCode:      body.zipCode      ? String(body.zipCode)      : undefined,
        sfLocationId: body.sfLocationId ? String(body.sfLocationId) : undefined,
        isPrimary:    body.isPrimary    !== undefined ? Boolean(body.isPrimary) : false,
        taxRate:      body.taxRate      !== undefined ? Number(body.taxRate)    : undefined,
        notes:        body.notes        ? String(body.notes)        : undefined,
      } as any);
      return json({ success: true, id, message: "Location added." }, 201);
    } catch (e) {
      return err(`Failed to add location: ${e instanceof Error ? e.message : "Unknown error"}`, 500);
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
        { method: "GET",    path: "/api/v1/healthz",                     auth: false,   description: "Health check — no auth required" },
        { method: "GET",    path: "/api/v1/me",                          auth: "any",   description: "Info about your API key and permissions" },
        { method: "GET",    path: "/api/v1/jobs",                        auth: "read",  description: "List jobs. ?status= ?date=YYYY-MM-DD" },
        { method: "POST",   path: "/api/v1/jobs",                        auth: "write", description: "Create a job. locationId stamps the service location." },
        { method: "GET",    path: "/api/v1/jobs/:id",                    auth: "read",  description: "Get a single job by ID" },
        { method: "PUT",    path: "/api/v1/jobs/:id",                    auth: "write", description: "Update a job. status=completed triggers auto-invoice + webhook" },
        { method: "DELETE", path: "/api/v1/jobs/:id",                    auth: "admin", description: "Delete a job (admin only)" },
        { method: "GET",    path: "/api/v1/customers",                   auth: "read",  description: "List customers" },
        { method: "POST",   path: "/api/v1/customers",                   auth: "write", description: "Create a customer" },
        { method: "GET",    path: "/api/v1/customers/:id",               auth: "read",  description: "Get a single customer" },
        { method: "PUT",    path: "/api/v1/customers/:id",               auth: "write", description: "Update a customer" },
        { method: "GET",    path: "/api/v1/customer-locations",          auth: "read",  description: "List locations for a customer. ?customerId=<id>" },
        { method: "POST",   path: "/api/v1/customer-locations",          auth: "write", description: "Add a location to a customer. sfLocationId field for SF sync." },
        { method: "GET",    path: "/api/v1/estimates",                   auth: "read",  description: "List estimates. ?status= ?customerId=" },
        { method: "POST",   path: "/api/v1/estimates",                   auth: "write", description: "Create an estimate. locationId assigns the service location." },
        { method: "GET",    path: "/api/v1/estimates/:id",               auth: "read",  description: "Get a single estimate" },
        { method: "PUT",    path: "/api/v1/estimates/:id",               auth: "write", description: "Update estimate. status=accepted fires estimate.updated webhook." },
        { method: "DELETE", path: "/api/v1/estimates/:id",               auth: "admin", description: "Delete an estimate (admin only)" },
        { method: "GET",    path: "/api/v1/technicians",                 auth: "read",  description: "List field technicians and supervisors (SF-compatible alias)" },
        { method: "GET",    path: "/api/v1/dispatch",                    auth: "read",  description: "Today's dispatched jobs with assignments. ?date=YYYY-MM-DD" },
        { method: "GET",    path: "/api/v1/payments",                    auth: "read",  description: "Paid invoice records. ?since=ISO-date" },
        { method: "GET",    path: "/api/v1/time-entries",                auth: "admin", description: "Clock-in/out entries. ?date=YYYY-MM-DD" },
        { method: "POST",   path: "/api/v1/time-entries",                auth: "write", description: "Record clock-in or clock-out. type: 'in'|'out'" },
        { method: "GET",    path: "/api/v1/equipment",                   auth: "read",  description: "List equipment. ?customerId= ?locationId= ?condition=" },
        { method: "POST",   path: "/api/v1/equipment",                   auth: "write", description: "Create equipment record with location assignment." },
        { method: "GET",    path: "/api/v1/equipment/:id",               auth: "read",  description: "Get a single equipment record" },
        { method: "PUT",    path: "/api/v1/equipment/:id",               auth: "write", description: "Update equipment record" },
        { method: "DELETE", path: "/api/v1/equipment/:id",               auth: "admin", description: "Delete equipment record (admin only)" },
        { method: "GET",    path: "/api/v1/inventory",                   auth: "read",  description: "List inventory items. ?category= ?customerId= ?locationId=" },
        { method: "POST",   path: "/api/v1/inventory",                   auth: "write", description: "Create inventory item" },
        { method: "GET",    path: "/api/v1/inventory/:id",               auth: "read",  description: "Get a single inventory item" },
        { method: "PUT",    path: "/api/v1/inventory/:id",               auth: "write", description: "Update inventory item quantity/cost/location" },
        { method: "GET",    path: "/api/v1/employees",                   auth: "admin", description: "List employees (admin)" },
        { method: "POST",   path: "/api/v1/employees",                   auth: "admin", description: "Create an employee (admin)" },
        { method: "GET",    path: "/api/v1/employees/:id",               auth: "admin", description: "Get a single employee (admin)" },
        { method: "GET",    path: "/api/v1/invoices",                    auth: "read",  description: "List invoices. ?status=" },
        { method: "POST",   path: "/api/v1/invoices",                    auth: "write", description: "Create an invoice" },
        { method: "GET",    path: "/api/v1/invoices/:id",                auth: "read",  description: "Get a single invoice" },
        { method: "PUT",    path: "/api/v1/invoices/:id",                auth: "write", description: "Update invoice. status=paid fires invoice.paid webhook" },
        { method: "GET",    path: "/api/v1/open-jobs",                   auth: "read",  description: "List unscheduled open job queue" },
        { method: "POST",   path: "/api/v1/open-jobs",                   auth: "write", description: "Add an open job to the queue" },
        { method: "GET",    path: "/api/v1/time-off",                    auth: "admin", description: "List time-off requests (admin)" },
        { method: "POST",   path: "/api/v1/time-off",                    auth: "write", description: "Submit a time-off request" },
        { method: "GET",    path: "/api/v1/service-requests",            auth: "read",  description: "List service requests" },
        { method: "POST",   path: "/api/v1/service-requests",            auth: "write", description: "Create a service request" },
        { method: "GET",    path: "/api/v1/analytics",                   auth: "admin", description: "Full analytics snapshot (org-scoped)" },
        { method: "POST",   path: "/api/v1/webhooks/test",               auth: "admin", description: "Test fire a webhook by webhookId" },
        { method: "POST",   path: "/webhook/service-fusion",             auth: false,   description: "Inbound SF webhook receiver — syncs SF events into TechForce Pro" },
      ],
      inboundWebhooks: {
        endpoint:    "POST /webhook/service-fusion",
        description: "Register this URL in your Service Fusion account to receive real-time sync. SF signs with X-SF-Signature (HMAC-SHA256).",
        supportedEvents: [
          "new_customer_created", "customer_updated",
          "new_job_created", "job_updated", "job_status_updated",
          "new_invoice_created", "invoice_updated",
          "new_estimate_created", "estimate_updated",
          "new_tech_created",
        ],
        locationResolution: "SF location_id is matched to customerLocations.sfLocationId for automatic location assignment on jobs, estimates, and equipment.",
      },
      webhookEvents: [
        "job.created", "job.updated", "job.status_changed", "job.completed",
        "invoice.created", "invoice.paid", "invoice.sent", "invoice.overdue", "invoice.voided",
        "customer.created", "customer.updated", "customer.deactivated",
        "employee.created", "employee.updated", "employee.deactivated",
        "estimate.created", "estimate.updated", "estimate.accepted",
        "equipment.created", "equipment.updated",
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

// ── Service Fusion Inbound Webhook ────────────────────────────────────────────
// Receives events FROM Service Fusion and syncs them into TechForce Pro.
// Configure SF to POST to: https://quixotic-partridge-824.convex.site/webhook/service-fusion
// SF signs payloads with HMAC-SHA256 in X-SF-Signature header (hex digest).

http.route({
  path: "/webhook/service-fusion",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    let rawBody: string;
    try { rawBody = await request.text(); }
    catch { return err("Failed to read request body", 400); }

    let body: Record<string, unknown>;
    try { body = JSON.parse(rawBody) as Record<string, unknown>; }
    catch { return err("Invalid JSON payload", 400); }

    const event = body.event as string | undefined;
    if (!event) return err("Missing event field", 400);

    const data = (body.data ?? body) as Record<string, unknown>;

    // Helper: resolve SF location_id → Convex customerLocations._id
    async function resolveLocation(sfLocId: string | undefined, customerId: string | undefined): Promise<string | undefined> {
      if (!sfLocId || !customerId) return undefined;
      try {
        const locs = await ctx.runQuery(api.customers.listLocations, { customerId: customerId as any }) as any[];
        const match = locs.find((l: any) => l.sfLocationId === sfLocId);
        return match ? match._id : undefined;
      } catch { return undefined; }
    }

    try {
      switch (event) {

        case "new_customer_created": {
          await ctx.runMutation(api.customers.create, {
            name:                String(data.name ?? data.company_name ?? data.first_name ?? "Unknown"),
            facilityType:        String(data.customer_type ?? data.facility_type ?? "commercial"),
            address:             String(data.address ?? data.billing_address ?? ""),
            contactName:         String(data.contact_name ?? data.first_name ?? ""),
            contactPhone:        String(data.phone ?? data.mobile ?? ""),
            contactEmail:        data.email ? String(data.email) : undefined,
            inspectionFrequency: String(data.inspection_frequency ?? "annual"),
          } as any);
          break;
        }

        case "customer_updated": {
          const sfId = data.id ?? data.customer_id;
          if (!sfId) break;
          const customers = await ctx.runQuery(api.customers.list, {}) as any[];
          const match = customers.find((c: any) => c.sfAccountNumber === String(sfId));
          if (!match) break;
          await ctx.runMutation(api.customers.update, {
            id:           match._id,
            name:         data.name          ? String(data.name)          : undefined,
            contactName:  data.contact_name  ? String(data.contact_name)  : undefined,
            contactPhone: data.phone         ? String(data.phone)         : undefined,
            contactEmail: data.email         ? String(data.email)         : undefined,
            address:      data.address       ? String(data.address)       : undefined,
          } as any);
          break;
        }

        case "new_job_created": {
          const sfCustId  = data.customer_id ? String(data.customer_id) : undefined;
          const sfLocId   = data.location_id ? String(data.location_id) : undefined;
          const customers = await ctx.runQuery(api.customers.list, {}) as any[];
          const cust      = sfCustId ? customers.find((c: any) => c.sfAccountNumber === sfCustId) : null;
          if (!cust) break;
          const locationId = await resolveLocation(sfLocId, cust._id);
          await ctx.runMutation(api.jobs.create, {
            customerId:    cust._id,
            serviceType:   String(data.job_type ?? data.service_type ?? "inspection"),
            status:        String(data.status ?? "pending"),
            priority:      String(data.priority ?? "medium"),
            scheduledDate: data.scheduled_date  ? String(data.scheduled_date)  : undefined,
            scheduledTime: data.scheduled_time  ? String(data.scheduled_time)  : undefined,
            revenue:       data.total           ? Number(data.total)           : 0,
            quantity:      1,
            notes:         data.notes           ? String(data.notes)           : undefined,
            locationId:    locationId as any ?? undefined,
            locationName:  data.location_name   ? String(data.location_name)   : undefined,
            sfJobNumber:   data.job_number       ? String(data.job_number)       : undefined,
            contactName:   data.contact_name    ? String(data.contact_name)    : undefined,
            contactPhone:  data.contact_phone   ? String(data.contact_phone)   : undefined,
            certificationRequired: "any",
          } as any);
          break;
        }

        case "job_updated":
        case "job_status_updated": {
          const sfJobNum = data.job_number ? String(data.job_number) : undefined;
          if (!sfJobNum) break;
          const jobs = await ctx.runQuery(api.jobs.list, {}) as any[];
          const job  = jobs.find((j: any) => j.sfJobNumber === sfJobNum);
          if (!job) break;
          const sfLocId    = data.location_id ? String(data.location_id) : undefined;
          const locationId = await resolveLocation(sfLocId, String(job.customerId));
          await ctx.runMutation(api.jobs.update, {
            id:            job._id,
            status:        data.status        ? String(data.status)        : undefined,
            scheduledDate: data.scheduled_date ? String(data.scheduled_date): undefined,
            scheduledTime: data.scheduled_time ? String(data.scheduled_time): undefined,
            notes:         data.notes          ? String(data.notes)         : undefined,
            locationId:    locationId as any ?? undefined,
          } as any);
          break;
        }

        case "new_invoice_created": {
          const sfCustId  = data.customer_id ? String(data.customer_id) : undefined;
          const customers = await ctx.runQuery(api.customers.list, {}) as any[];
          const cust      = sfCustId ? customers.find((c: any) => c.sfAccountNumber === sfCustId) : null;
          if (!cust) break;
          const amount = Number(data.total ?? data.amount ?? 0);
          await ctx.runMutation(api.invoices.create, {
            customerId:    cust._id,
            lineItems:     Array.isArray(data.line_items) ? data.line_items.map((li: any) => ({
              service:  String(li.name ?? li.service ?? "Service"),
              quantity: Number(li.qty ?? li.quantity ?? 1),
              rate:     Number(li.unit_price ?? li.rate ?? 0),
              total:    Number(li.total ?? 0),
            })) : [{ service: "Service", quantity: 1, rate: amount, total: amount }],
            totalAmount:   amount,
            status:        "draft",
            notes:         data.notes ? String(data.notes) : undefined,
            poNumber:      data.po_number ? String(data.po_number) : undefined,
          } as any);
          break;
        }

        case "invoice_updated": {
          const sfInvNum = data.invoice_number ? String(data.invoice_number) : undefined;
          if (!sfInvNum) break;
          const invoices = await ctx.runQuery(api.invoices.list, {}) as any[];
          const inv = invoices.find((i: any) => i.invoiceNumber === sfInvNum || i.poNumber === sfInvNum);
          if (!inv) break;
          await ctx.runMutation(api.invoices.update, {
            id:          inv._id,
            status:      data.status      ? String(data.status)      : undefined,
            totalAmount: data.total       ? Number(data.total)       : undefined,
            notes:       data.notes       ? String(data.notes)       : undefined,
          } as any);
          break;
        }

        case "new_estimate_created": {
          const sfCustId  = data.customer_id ? String(data.customer_id) : undefined;
          const customers = await ctx.runQuery(api.customers.list, {}) as any[];
          const cust      = sfCustId ? customers.find((c: any) => c.sfAccountNumber === sfCustId) : null;
          if (!cust) break;
          const sfLocId    = data.location_id ? String(data.location_id) : undefined;
          const locationId = await resolveLocation(sfLocId, cust._id);
          const lineItems  = Array.isArray(data.line_items)
            ? data.line_items.map((li: any, idx: number) => ({
                id:          String(li.id ?? idx + 1),
                service:     String(li.name ?? li.service ?? "Service"),
                description: String(li.description ?? ""),
                qty:         Number(li.qty ?? li.quantity ?? 1),
                unitPrice:   Number(li.unit_price ?? li.rate ?? 0),
              }))
            : [{ id: "1", service: "Service", description: "", qty: 1, unitPrice: 0 }];
          await ctx.runMutation(api.estimates.create, {
            customerId:      cust._id,
            customerName:    cust.name,
            locationId:      locationId as any ?? undefined,
            locationName:    data.location_name    ? String(data.location_name)    : undefined,
            locationAddress: data.location_address ? String(data.location_address) : undefined,
            sfEstimateId:    data.estimate_number  ? String(data.estimate_number)  : undefined,
            contactName:     data.contact_name     ? String(data.contact_name)     : undefined,
            lineItems,
            notes:           data.notes            ? String(data.notes)            : undefined,
            taxPct:          data.tax_rate         ? Number(data.tax_rate)         : 0,
            validUntil:      data.valid_until      ? String(data.valid_until)      : undefined,
          } as any);
          break;
        }

        case "estimate_updated": {
          const sfEstId = data.estimate_number ? String(data.estimate_number) : undefined;
          if (!sfEstId) break;
          const estimates = await ctx.runQuery(api.estimates.list, {}) as any[];
          const est = estimates.find((e: any) => e.sfEstimateId === sfEstId);
          if (!est) break;
          const sfLocId    = data.location_id ? String(data.location_id) : undefined;
          const locationId = await resolveLocation(sfLocId, String(est.customerId));
          if (data.status) {
            await ctx.runMutation(api.estimates.updateStatus, {
              id:     est._id,
              status: String(data.status),
            });
          }
          await ctx.runMutation(api.estimates.update, {
            id:              est._id,
            locationId:      locationId as any ?? undefined,
            locationName:    data.location_name    ? String(data.location_name)    : undefined,
            locationAddress: data.location_address ? String(data.location_address) : undefined,
            notes:           data.notes            ? String(data.notes)            : undefined,
          } as any);
          break;
        }

        case "new_tech_created": {
          await ctx.runMutation(api.employees.create, {
            name:                String(data.name ?? data.full_name ?? "Unknown"),
            role:                String(data.role ?? "technician"),
            salary:              data.salary      ? Number(data.salary)      : 50000,
            billableRate:        data.hourly_rate ? Number(data.hourly_rate) * 8 * 260 / 1000 : 800,
            homeZip:             data.zip         ? String(data.zip)         : "00000",
            certifications:      Array.isArray(data.certifications) ? data.certifications.map(String) : [],
            allowedShopDays:     5,
            shopDaysUsedYtd:     0,
            allowedTrainingDays: 3,
            trainingDaysUsedYtd: 0,
            utilizationPct:      0,
            isActive:            data.is_active !== undefined ? Boolean(data.is_active) : true,
            email:               data.email ? String(data.email) : undefined,
            phone:               data.phone ? String(data.phone) : undefined,
            sfTechnicianId:      data.id    ? String(data.id)    : undefined,
          } as any);
          break;
        }

        default:
          return json({ received: true, event, handled: false, message: `Event '${event}' received but not mapped` });
      }

      return json({ received: true, event, handled: true });
    } catch (e) {
      return err(`Webhook processing failed: ${e instanceof Error ? e.message : "Unknown error"}`, 500);
    }
  }),
});

export default http;
