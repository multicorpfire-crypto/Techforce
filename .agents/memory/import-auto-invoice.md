---
name: importAll auto-invoice for completed jobs
description: admin.ts importAll must auto-create invoices for completed imported jobs.
---

## Rule
After inserting a job in importAll where status is completed/done/closed/finished/invoiced/paid and revenue > 0, immediately insert an invoice row with generatedAt derived from scheduledDate (or now()).

## Why
importAll uses ctx.db.insert() directly — it bypasses the jobs.update mutation which normally fires invoice auto-creation. Without this, importing 50 completed jobs yields $0 in P&L, TaxPage, and Revenue KPI.

## How to apply
- Check: `["completed","complete","done","closed","finished","invoiced","paid"].includes(status.toLowerCase())`
- Use jobIdMap to track `inv:${jobId}` so explicit invoice imports don't create duplicates.
- Derive generatedAt: `scheduledDate ? new Date(scheduledDate).toISOString() : new Date().toISOString()`
