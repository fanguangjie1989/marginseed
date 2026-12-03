# MarginSeed — TikTok Shop True Profit Guard & Creator Sample CRM

> **Zero-Ban, Local-First Chrome Side Panel Extension + Free Public Web Calculator** for US (6%) & UK (9%) TikTok Shop sellers.

## Architecture (Monorepo)

```text
d:\work\crm\
├── docs/
│   ├── 01-competitor-market-analysis.md   # 2026 competitive matrix & strategic positioning
│   └── 02-product-requirements-prd.md     # Full PRD, formulas, data schemas & roadmap
├── packages/core/                         # Shared TypeScript profit, GMV Max, XLSX/CSV settlement & CRM engine
├── apps/extension/                        # WXT + React 19 + Tailwind v4 Chrome MV3 Side Panel extension
├── apps/web/                              # Free public SEO Calculator + Local Settlement X-Ray + Privacy Policy
└── marketing/launch-playbook.md           # Chrome Web Store ASO + Reddit 90/10 + YouTuber 30% affiliate scripts
```

## Quick Commands (Windows PowerShell — use `npm.cmd`)

```powershell
# 1. Install dependencies (uses workspace-local cache to avoid system cache EPERM)
npm.cmd install --cache .\.npm-cache

# 2. Run core unit tests (US/UK profit, GMV Max, XLSX/CSV settlement parser, Sample CRM 14d clock)
npm.cmd run test:core

# 3. Typecheck all packages
npm.cmd run typecheck:core
npm.cmd run typecheck:ext
npm.cmd run typecheck:web

# 4. Build Chrome Extension + Chrome Web Store ZIP + Web App
npm.cmd run build:ext
npm.cmd run zip:ext
npm.cmd run build:web
```

## Load Unpacked Extension in Chrome
1. Open `chrome://extensions` and enable **Developer mode**.
2. Click **Load unpacked** and select `apps/extension/.output/chrome-mv3`.
3. Pin **MarginSeed** and click its toolbar icon to open the Chrome Side Panel (click **Demo** for an instant 30-day US store preview).

## Deploy Free Web Calculator + Live Waitlist API to Cloudflare Pages ($0/mo)
1. Push this repo to GitHub and connect it in **Cloudflare Pages** (keep Root directory **blank / repo root** so npm workspaces resolve `@marginseed/core` and auto-deploy `functions/api/waitlist.ts`):
   - **Root directory:** *(leave empty)*
   - **Build command:** `npm run build:web`
   - **Build output directory:** `apps/web/dist`
   - **Privacy Policy URL (for Chrome Web Store):** `https://<your-domain>/privacy.html`
2. Enable **Real Waitlist Lead Capture** (pick any 1 of 3 zero-cost options):
   - **Option A — Cloudflare KV (Fastest for 5-Day Validation, 1-click):** Create a free KV namespace in Cloudflare Dashboard → bind it as `WAITLIST_KV` under *Pages → Settings → Bindings* → redeploy. View leads directly in the Cloudflare KV viewer!
   - **Option B — Supabase Free:** Run `apps/web/supabase-waitlist.sql` in Supabase SQL Editor, then set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in Cloudflare Pages Environment Variables.
   - **Option C — Zero-Backend Webhook / Formspree:** Set `WAITLIST_WEBHOOK_URL` (Discord/Slack/Zapier) in Cloudflare Pages, OR set `VITE_WAITLIST_ENDPOINT=https://formspree.io/f/<your-id>` at build time.
