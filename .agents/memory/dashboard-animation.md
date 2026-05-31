---
name: DashboardPage animation pattern
description: How KPI tile animations are implemented in DashboardPage using framer-motion and a custom count-up hook.
---

# DashboardPage Animation Pattern

## The rule
KPI stat tiles on the Dashboard use animated number count-ups, not static values. Any new stat tile must use `AnimatedValue` and be wired into the `statAnim` lookup map.

**Why:** The count-up animation was a deliberate design choice for the command-center feel of the manager dashboard — static numbers look flat by comparison.

**How to apply:**
- `useCountUp(target, duration)` hook does a cubic-ease ramp from 0 → target using `requestAnimationFrame`.
- `AnimatedValue` wraps the hook and takes `{ value: number, format: (n: number) => string }`.
- `statAnim` is a `Record<string, { numericValue: number; format: (n: number) => string }>` keyed by stat title — add new tiles here.
- `motion.div` from framer-motion wraps each tile with `whileHover={{ y: -2 }}` spring.
- Relevant file: `convex-build/src/pages/DashboardPage.tsx`
