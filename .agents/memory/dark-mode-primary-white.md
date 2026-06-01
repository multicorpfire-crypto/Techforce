---
name: Dark mode primary color bug
description: In .dark{} CSS block, --primary was set to white, causing active nav items to become invisible (white-on-white). Fix uses red oklch value.
---

## The Rule

When configuring Tailwind/shadcn dark mode, never set `--primary` to `var(--color-white)` or any near-white value inside the `.dark {}` block.

**Why:** Active navigation items use `bg-primary text-primary-foreground`. If `--primary` resolves to white in dark mode, selected nav items become white text on a white background — invisible.

**How to apply:** In `globals.css` or equivalent, set `.dark { --primary: oklch(0.58 0.21 25); }` (a red tone matching the brand) rather than inheriting or mapping to white. Verify by toggling dark mode and clicking a sidebar nav item — it should remain clearly highlighted.
