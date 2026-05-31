---
name: Convex "use node" file split pattern
description: Convex requires that files with "use node" contain ONLY actions — queries and mutations cannot be in the same file
---

## Rule
When a Convex module needs Node.js APIs (crypto, fs, etc.), you must split it into two files:

1. `myModule.ts` — queries and mutations only, NO "use node" directive
2. `myModuleNode.ts` — `"use node"` at top, actions ONLY (no queries or mutations)

## Why
Convex queries and mutations always run in the V8 (Convex) runtime. The "use node" directive applies to the entire file. Putting queries/mutations in a "use node" file causes a deployment error: "Split out actions using Node.js APIs into a new file only containing actions that uses 'use node'".

## How to apply
- Pattern used in convex-build project: users.ts + usersNode.ts, apiKeys.ts + apiKeysNode.ts, webhooks.ts + webhooksNode.ts
- Frontend references actions via `api.usersNode.login`, `api.apiKeysNode.create`, `api.webhooksNode.test`, etc.
- Internal cross-calls: node actions call regular queries/mutations via `ctx.runQuery(api.users._getByEmail)` etc. — this works fine
- Alternatively, use Web Crypto API (`crypto.subtle`, `crypto.getRandomValues`) in V8 runtime to avoid the split, but it's async-only and more verbose
