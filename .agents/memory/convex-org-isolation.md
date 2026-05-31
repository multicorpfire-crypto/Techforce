---
name: Convex org isolation pattern
description: How multi-org data isolation is implemented in this project's Convex backend
---

## Pattern

All list queries accept `organizationId: v.optional(v.id("organizations"))` arg:
- Arg **omitted** → filter to records WHERE organizationId is undefined (demo/seeded data)
- Arg **provided** → filter to records WHERE organizationId === given id

All create mutations accept + stamp `organizationId: v.optional(v.id("organizations"))`.

## Why
Client-trust model (no Convex auth token). This is acceptable for a demo SaaS — real
multi-tenant would use Convex Auth + server-side org resolution.

## Frontend
`user?.organizationId as Id<"organizations"> | undefined` from `useAuth()`.
Demo users have no organizationId → see demo data. Real org users see only their data.

## Where implemented
employees, customers, jobs, openJobs, invoices, activityFeed tables + queries + mutations.
