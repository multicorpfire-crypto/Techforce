---
name: Deploy commands for convex-build
description: Exact sequence to build and deploy the Convex+Vite app to production
---

## Commands (run from convex-build/)
```bash
npx convex deploy --yes                                          # push Convex functions
npm run build                                                    # Vite build → dist/
rm -rf .vercel/output/static && cp -r dist .vercel/output/static  # stage for Vercel
npx vercel deploy --prod --prebuilt --token "$VERCEL_TOKEN" --scope gajeoos-projects
```

## Notes
- CONVEX_DEPLOY_KEY env var must be set (it is, via Replit secrets)
- Vercel scope: gajeoos-projects
- Production URL: convex-build.vercel.app
- Convex URL: quixotic-partridge-824.convex.cloud
