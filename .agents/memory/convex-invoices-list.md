---
name: Convex invoices.list must declare status arg
description: The list query must declare status/jobId in its args or REST API calls throw Convex validation errors.
---

## Rule
`api.invoices.list` must accept `status: v.optional(v.string())` and `jobId: v.optional(v.id("jobs"))` in its args validator.

## Why
Convex validators are strict — extra properties not declared in `v.object()` cause runtime validation errors. http.ts calls `ctx.runQuery(api.invoices.list, { status })` which throws if status is not declared.

## How to apply
Any time the HTTP layer passes a filter to a query, that filter must be declared in the query's args.
