"use node";
import { v } from "convex/values";
import { action } from "./_generated/server";
import { api } from "./_generated/api";
import { createHmac } from "crypto";

export const dispatch = action({
  args: {
    event:          v.string(),
    payload:        v.string(),
    organizationId: v.optional(v.id("organizations")),
  },
  handler: async (ctx, { event, payload, organizationId }): Promise<void> => {
    // Only fire webhooks belonging to this org (or unscoped for demo keys)
    const allHooks = await ctx.runQuery(api.webhooks.list, { organizationId });
    const hooks = allHooks.filter(h => h.isActive && h.events.includes(event));
    if (hooks.length === 0) return;

    const body = JSON.stringify({
      event,
      timestamp: new Date().toISOString(),
      data:      JSON.parse(payload),
    });

    for (const hook of hooks) {
      const attemptedAt = Date.now();
      try {
        const sig = createHmac("sha256", hook.secret).update(body).digest("hex");
        const res = await fetch(hook.url, {
          method:  "POST",
          headers: {
            "Content-Type":          "application/json",
            "X-TechForce-Event":     event,
            "X-TechForce-Signature": `sha256=${sig}`,
            "X-TechForce-Timestamp": String(attemptedAt),
          },
          body,
          signal: AbortSignal.timeout(10_000),
        });

        await ctx.runMutation(api.webhooks._recordEvent, {
          webhookId:    hook._id,
          event,
          payload:      body,
          status:       res.ok ? "success" : "failed",
          responseCode: res.status,
          responseBody: await res.text().catch(() => ""),
          attemptedAt,
        });
        await ctx.runMutation(api.webhooks._updateCounts, { id: hook._id, success: res.ok });
      } catch (err) {
        await ctx.runMutation(api.webhooks._recordEvent, {
          webhookId:    hook._id,
          event,
          payload:      body,
          status:       "failed",
          attemptedAt,
          errorMessage: err instanceof Error ? err.message : "Unknown error",
        });
        await ctx.runMutation(api.webhooks._updateCounts, { id: hook._id, success: false });
      }
    }
  },
});

export const test = action({
  args: { id: v.id("webhooks") },
  handler: async (ctx, { id }): Promise<{ success: boolean; status?: number; error?: string }> => {
    const hook = await ctx.runQuery(api.webhooks._get, { id });
    if (!hook) return { success: false, error: "Webhook not found" };

    const body = JSON.stringify({
      event:     "webhook.test",
      timestamp: new Date().toISOString(),
      data:      { message: "Test event from TechForce Pro.", source: "admin" },
    });

    try {
      const sig = createHmac("sha256", hook.secret).update(body).digest("hex");
      const res = await fetch(hook.url, {
        method:  "POST",
        headers: {
          "Content-Type":          "application/json",
          "X-TechForce-Event":     "webhook.test",
          "X-TechForce-Signature": `sha256=${sig}`,
          "X-TechForce-Timestamp": String(Date.now()),
        },
        body,
        signal: AbortSignal.timeout(10_000),
      });
      return { success: res.ok, status: res.status };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : "Request failed" };
    }
  },
});
