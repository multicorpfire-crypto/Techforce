---
name: Org isolation login fix
description: Root cause and fix for organizationId never being stored in auth sessions
---

## The Problem
`LoginPage.tsx` called `login({ role, name, id, email })` — **no organizationId** — even though `usersNode.login` returned `organizationId` in its response. This meant every real-account user had `user.organizationId = undefined` and fell through to demo mode (seeing all unscoped records).

## Fix Locations
1. **LoginPage.tsx** — add `organizationId: result.user!.organizationId` to `login()` call
2. **InvitePage.tsx** — update `InvitePayload` interface with optional `organizationId`; pass it in `handleEnter()`; update `generateInviteToken()` signature
3. **InvitesPage.tsx** — `buildLink()` accepts optional `organizationId`; all `StaffInviteCard`, `CustomerInviteCard`, and inline calls pass `orgId ? String(orgId) : undefined`
4. **SessionHydrator.tsx** (new) — if `user.email` exists but `user.organizationId` is undefined, queries `api.users._getByEmail` and calls `login({...user, organizationId})` to patch the stale session
5. **App.tsx** — `<SessionHydrator />` rendered inside ErrorBoundary + ThemeProvider, after `<ServiceTypeSeedEffect />`

**Why:** The Convex `users` table stores `organizationId` on each user. All queries filter by `organizationId` when provided. If it's undefined, queries fall back to showing demo-pool records (those with no orgId). So any user whose session lacks orgId sees everyone's data.

**How to apply:** When adding any new login entry point (OAuth, SSO, magic-link, etc.), always pass `organizationId` from the server response into `login()`. The `SessionHydrator` is a safety net for already-logged-in users, not a substitute.
