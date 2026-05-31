---
name: api/chat.ts security model
description: How the Vercel AI chat endpoint is protected and when it activates
---

The `api/chat.ts` file at the workspace root is a Vercel serverless function (not inside `convex-build/`).

**Auth model:**
- Requires `CHAT_SECRET` env var set on Vercel — returns 503 if missing (endpoint disabled by default)
- Requires `Authorization: Bearer <CHAT_SECRET>` header — returns 401 if wrong or absent
- Requires `OPENAI_API_KEY` env var — returns 503 if missing

**Input limits:**
- Max request body: 32 KB (Content-Length check)
- Max messages: 20, max content per message: 4,000 chars
- Only `user` and `assistant` roles pass through to OpenAI

**Why:** Original code used in-memory rate limiting (`ipHits` Map) which is ineffective in serverless (memory resets per cold start). Replaced with token-based auth so the endpoint is inert until explicitly enabled.

**How to enable:** Set `CHAT_SECRET` and `OPENAI_API_KEY` in Vercel environment variables. Frontend must send `Authorization: Bearer <CHAT_SECRET>` with every request.
