---
name: Required deletedBy args in Convex mutations
description: Some delete/remove mutations require a deletedBy string for audit logging
---

## Rule
- `api.apiKeys.deleteKey({ id, deletedBy: string })` — always pass deletedBy
- `api.organizations.remove({ id, deletedBy: string })` — always pass deletedBy (used in audit log insert)

**Why:** These mutations write to the auditLog table and need a human-readable actor string.

**How to apply:** When calling these mutations from UI, pass `deletedBy: user?.name ?? "Admin"` or equivalent.
