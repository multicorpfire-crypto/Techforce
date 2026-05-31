---
name: Deploy commands
description: Canonical commands to deploy Convex backend and Vercel frontend.
---

## Convex backend
```
cd convex-build && npx convex deploy --yes
```

## Vercel frontend (prebuilt)
```
cd convex-build && npm run build && rm -rf .vercel/output/static && cp -r dist .vercel/output/static && npx vercel deploy --prod --prebuilt --token "$VERCEL_TOKEN" --scope gajeoos-projects
```

**Why:** The Vercel project uses prebuilt deployment — must copy dist/ to .vercel/output/static before deploying.
