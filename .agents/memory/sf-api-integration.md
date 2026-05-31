---
name: SF API Integration
description: Service Fusion entity mapping and org-isolation patterns for TechForce Pro convex-build app
---

# Service Fusion Entity Mapping

All work is in `convex-build/` directory only.

## orgId Isolation Pattern
Every table has `organizationId: v.optional(v.id("organizations"))` + `by_org` index.
List queries filter: `if orgId !== undefined → show org records; else → show demo (no-orgId) records`.
Create mutations MUST stamp `organizationId: orgId` or new records won't show up in org-scoped views.

**Why:** The "error when adding customers" was caused by CustomersPage.handleSave not passing orgId.
Newly created records without orgId matched the demo filter (no orgId) not the org filter.

## useOrgScope hook
`import { useOrgScope } from "@/contexts/AuthContext"` → returns `{ orgId }` typed as `any` for Convex.

## SF Inbound Webhook
POST /webhook/service-fusion — no auth, SF signs with X-SF-Signature HMAC-SHA256.
Location resolution: matches customerLocations.sfLocationId against SF's location_id field.

## Deploy Sequence
`npx convex deploy --yes` → `npm run build` → `rm -rf .vercel/output/static && cp -r dist .vercel/output/static` → `npx vercel deploy --prod --prebuilt --token "$VERCEL_TOKEN" --scope gajeoos-projects`
