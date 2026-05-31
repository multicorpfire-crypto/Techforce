---
name: Leaflet marker icons
description: How to fix missing Leaflet marker icons in Vite builds
---

Vite strips Leaflet's default icon URL resolution. Fix:

1. Copy from node_modules: `cp node_modules/leaflet/dist/images/marker-icon*.png public/leaflet/ && cp node_modules/leaflet/dist/images/marker-shadow.png public/leaflet/`
2. In GPSTrackingPage.tsx set: `L.Icon.Default.mergeOptions({ iconRetinaUrl: "/leaflet/marker-icon-2x.png", iconUrl: "/leaflet/marker-icon.png", shadowUrl: "/leaflet/marker-shadow.png" })`

**Why:** CDN URLs fail in offline/production builds; local copies are reliable.
