---
name: Invoice schema generatedAt/paidAt
description: convex schema.ts invoices table must include generatedAt and paidAt optional string fields.
---

## Rule
Always include `generatedAt: v.optional(v.string())` and `paidAt: v.optional(v.string())` in the invoices table schema.

## Why
- TaxPage filters invoices by `inv.generatedAt?.startsWith(String(year))`.
- P&L engine groups revenue by date using generatedAt.
- Without these fields, auto-created and imported invoices are invisible to all date-based analytics.

## How to apply
- `invoices.create` mutation: stamp `generatedAt: new Date().toISOString()`.
- `jobs.update` auto-invoice: stamp `generatedAt` using job's scheduledDate when available.
- `admin.ts importAll`: derive generatedAt from source record's scheduledDate/date field.
- `invoices.update` to status=paid: stamp `paidAt: new Date().toISOString()`.
