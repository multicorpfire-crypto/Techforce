---
name: Deploy flow
description: Exact commands to deploy Convex + Vercel for TechForce Pro
---

From `convex-build/` directory:

1. Convex: `npx convex deploy --yes`
2. Build: `npm run build`
3. Copy dist: `rm -rf .vercel/output/static && cp -r dist .vercel/output/static`
4. Vercel: `npx vercel deploy --prod --prebuilt --token "$VERCEL_TOKEN" --scope gajeoos-projects`

**Why:** The Vercel project is pre-built/pre-configured (`.vercel/` exists in convex-build); must copy dist into .vercel/output/static before deploying.
