---
name: Deploy commands for convex-build
description: Exact sequence to build and deploy the Convex+Vite app to production
---

## Commands (run from convex-build/)
```bash
npx convex deploy --yes                              # push Convex functions
npm run build                                        # Vite build → dist/
npx vercel --prod --token "$VERCEL_TOKEN" --yes      # deploy to Vercel (rebuilds on their side)
```

## Notes
- CONVEX_DEPLOY_KEY and VERCEL_TOKEN env vars must be set (Replit secrets)
- Do NOT use `--prebuilt` flag — it was failing silently; let Vercel rebuild from dist
- Vercel scope: gajeoos-projects
- Production URL: convex-build.vercel.app
- Convex URL: quixotic-partridge-824.convex.cloud
- The `vercel --prod --yes` command re-runs the build on Vercel's side; the local
  `npm run build` step is still needed to surface any TypeScript/Vite errors early
