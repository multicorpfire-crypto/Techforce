---
name: Convex API naming conventions
description: Correct function names for organizations, apiKeys, webhooks modules
---

## Rule
`api.organizations`, `api.apiKeys`, and `api.webhooks` do NOT have `listByOrg`, `updatePlan`, `suspend`, or `deleteOrg` variants. Use the base functions with optional filter args.

## Correct names
- `api.organizations.list({ status?, plan? })` — optional filter args
- `api.organizations.update({ id, plan?, status?, ... })` — handles both plan change and suspend
- `api.organizations.remove({ id, deletedBy })` — requires deletedBy string
- `api.apiKeys.list({ organizationId? })` — pass orgId to filter by org
- `api.apiKeysNode.createForOrg({ name, permissions, createdBy, organizationId })` — org-scoped key
- `api.webhooks.list({ organizationId? })` — pass orgId to filter by org

**Why:** These were discovered by reading the actual .ts files; the more specific names were guessed incorrectly in initial implementation.
