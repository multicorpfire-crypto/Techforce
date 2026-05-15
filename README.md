# TechForce Pro

Workforce management platform for Multicorp Fire Protection Services — scheduling, profit tracking, invoicing, and multi-role portals.

## GitHub Actions Secrets

The following secrets must be configured in the GitHub repository (Settings → Secrets and variables → Actions) before the deploy pipeline will work:

| Secret | Description |
|---|---|
| `VERCEL_TOKEN` | Vercel personal access token (create at vercel.com/account/tokens) |
| `VERCEL_TEAM_ID` | Vercel team ID (e.g. `team_xxxxxxxxxxxxxxxxxxxx`) — found in the team's Settings page |
| `VERCEL_PROJECT_ID` | Vercel project ID (e.g. `prj_xxxxxxxxxxxxxxxxxxxx`) — found in the project's Settings page |
| `CONVEX_DEPLOY_KEY` | Convex deploy key for the production deployment |
| `VITE_CONVEX_URL` | Convex deployment URL (e.g. `https://<name>.convex.cloud`) — found in the Convex dashboard |

## Development

See `replit.md` for full stack details, run commands, and architecture decisions.
