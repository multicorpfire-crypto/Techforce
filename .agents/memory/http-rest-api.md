---
name: Convex HTTP REST API structure
description: Patterns for :id routes, module naming, and arg naming quirks in Convex HTTP.
---

## pathPrefix pattern for :id routes
Use `pathPrefix: "/api/v1/jobs/"` (with trailing slash) for per-resource routes.
Exact `path: "/api/v1/jobs"` and pathPrefix `/api/v1/jobs/` do not conflict.
Extract id with: `url.pathname.split("/").filter(Boolean).pop() ?? ""`

## Module naming gotcha
- `timeoff.ts` → `api.timeoff` (all lowercase, not camelCase)
- `openJobs.ts` → `api.openJobs`
- `serviceRequests.ts` → `api.serviceRequests`

## timeoff.create arg naming
Uses `requestedDate` (required) + `endDate` (optional), NOT `startDate`/`endDate`.

## Webhook dispatch from mutations
Use `ctx.scheduler.runAfter(0, api.webhooksNode.dispatch, { event, payload })` in mutations.
Cannot call actions directly from mutations — must schedule them.

## Webhook dispatch from HTTP actions
HTTP actions (httpAction) can call `ctx.runAction(api.webhooksNode.dispatch, ...)` directly.
