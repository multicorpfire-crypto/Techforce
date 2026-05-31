---
name: http.ts pre-existing TS errors
description: Pre-existing TypeScript errors in convex/http.ts that do not block builds
---

convex/http.ts has recurring TS2345 errors on GenericActionCtx runAction signature. These are pre-existing, not introduced by feature changes, and do not block the Vite build or Convex deploy.

**Why:** Convex version mismatch between tsconfig expectations and runtime types. Ignore unless specifically tasked with fixing them.
