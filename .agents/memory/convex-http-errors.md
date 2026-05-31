---
name: Convex http.ts pre-existing errors
description: Which TypeScript errors in http.ts to ignore vs fix
---

## Pre-existing (do NOT fix)
All TS2345 errors in convex/http.ts — GenericActionCtx runAction overload mismatch.
These are pre-existing version incompatibilities, documented in replit.md.

## New errors (DO fix)
TS2353 "Object literal may only specify known properties" — these happen when a mutation
arg is passed that doesn't exist in the validator args. Fix by removing the extra field.

## Example fixed
Line ~272: `isActive: true` was passed to `api.customers.create` which doesn't accept it
(it's set internally). Removed the `isActive` line from the call site.
