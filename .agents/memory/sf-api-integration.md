---
name: Service Fusion API Integration
description: What we've built to cover all SF entities — endpoints, webhook receiver, location resolution
---

## Rule
Every SF entity must have a matching /api/v1 endpoint AND the inbound SF webhook receiver at /webhook/service-fusion must handle the corresponding SF event type.

## SF Entity ↔ TechForce Mapping
| SF Entity      | Our Endpoint               | SF Inbound Event               |
|----------------|----------------------------|--------------------------------|
| Customers      | /api/v1/customers          | new_customer_created, customer_updated |
| Jobs           | /api/v1/jobs               | new_job_created, job_updated, job_status_updated |
| Estimates      | /api/v1/estimates          | new_estimate_created, estimate_updated |
| Invoices       | /api/v1/invoices           | new_invoice_created, invoice_updated |
| Technicians    | /api/v1/technicians        | new_tech_created |
| Dispatch       | /api/v1/dispatch           | (read-only, no inbound) |
| Payments       | /api/v1/payments           | (read-only via invoices.paid) |
| Time Entries   | /api/v1/time-entries       | (read-only) |
| Equipment      | /api/v1/equipment          | (no SF inbound event) |
| Inventory      | /api/v1/inventory          | (no SF inbound event) |
| Locations      | /api/v1/customer-locations | (resolved via sfLocationId) |

## Location Resolution (critical)
- SF sends `location_id` on jobs/estimates/dispatch payloads
- Inbound webhook handler resolves: `customerLocations.sfLocationId === sf_location_id`
- If match found → stamps Convex `locationId` on the created/updated record
- If no match → record created without locationId (location data may be in `locationName`/`locationAddress` strings)
- To pre-populate: use POST /api/v1/customer-locations with `sfLocationId` field

## Schema additions (2026-05-31)
- estimates: added locationId, locationName, locationAddress, sfEstimateId; by_location index
- inventory: new table (name, sku, category, qty, unitCost, supplier, customerId, locationId, sfInventoryId, orgId)
- customers.createLocation: expanded to accept all schema fields (city, state, zipCode, contactEmail, sfLocationId, taxRate, etc.)

## Inbound SF Webhook URL
POST https://quixotic-partridge-824.convex.site/webhook/service-fusion
- No auth required (SF doesn't send Bearer tokens)
- SF signs with X-SF-Signature: sha256=<hmac-hex>

## Outbound webhooks (TechForce → registered URLs)
New events added: estimate.created, estimate.updated, estimate.accepted, equipment.created, equipment.updated
All routed through webhooksNode.dispatch which matches on event name against webhook.events[]

**Why:** SF API is the primary external integration target. All entity coverage must be bidirectional.
**How to apply:** When adding a new Convex table that mirrors an SF entity, also add the HTTP route + inbound webhook case.
