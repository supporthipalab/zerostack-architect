# Stage 4: Architectural Audit

**Goal:** Find accidental server dependencies, main-thread blocking work, missing CSP, and bundle bloat. Report findings with fixes.
**Before starting:** Read `.architect/CORE_PERSONA.md`, `.architect/knowledge/zero-backend-guardrails.md`, `.architect/knowledge/security-and-csp.md`, and the ADRs if they exist (the budget comes from ADR-001).
**This stage is read-mostly.** Do not change source code until the user approves fixes.

## Step 1: Run the deterministic scanner (if a terminal is available)

```
node .architect/tools/audit.mjs
```

Options: `--json` (machine output), `--budget-kb <n>` (gzipped JS budget; default 170), `--root <dir>`.
Exit code is 1 when any `FAIL` is found. Include the scanner output in your analysis. IF you cannot run commands THEN perform Step 2 manually by reading files.

## Step 2: Manual checklist (verify what the scanner cannot)

### 2.1 Server dependencies
- [ ] `package.json` (dependencies AND devDependencies) has none of the banned packages listed in `knowledge/zero-backend-guardrails.md` (express, fastify, koa, nestjs, firebase, @supabase/*, mongoose, pg, prisma, @aws-sdk/*, openai, @anthropic-ai/sdk, stripe, ...).
- [ ] No `server/`, `api/`, `functions/`, `netlify/functions/`, `pages/api/`, `app/api/` directories; no `Dockerfile`; no `vercel.json` with `functions`.
- [ ] No `fetch()` to relative `/api/...` or to hard-coded private/paid endpoints. List every `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource` target.
- [ ] No secrets/API keys in source or env files (strings like `sk-`, `AIza`, `AKIA`).

### 2.2 Main-thread blocking
- [ ] No `while(true)`, large loops over unbounded data, or synchronous parsing of big inputs (`JSON.parse` on MB-scale data, CSV/XML/PDF parsing, image decoding, hashing, compression, regex on big text) in `src/ui` or any file loaded on the main thread.
- [ ] Heavy work lives in `src/workers/` and is called via the typed client.
- [ ] No synchronous `XMLHttpRequest`; no `localStorage` for large data (> ~100 KB) or frequent writes.
- [ ] Long tasks are chunked or use `scheduler.yield()` / `requestIdleCallback` where a worker is not suitable.
- [ ] Workers: every message type handled exhaustively; large buffers transferred, not copied; cancellation supported.

### 2.3 Security headers / CSP
- [ ] CSP present (meta tag in `index.html` and/or `public/_headers`). Baseline: `default-src 'self'`, `script-src 'self'` (+ `'wasm-unsafe-eval'` only if WASM), `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'none'` (header only), `connect-src 'self'`.
- [ ] No `'unsafe-eval'`. `'unsafe-inline'` for scripts is a FAIL; for styles it is a WARN.
- [ ] No `eval`, `new Function`, `innerHTML` with untrusted data, `document.write`.
- [ ] External scripts/styles from CDNs: WARN (breaks offline, adds supply-chain risk). If used, require Subresource Integrity.
- [ ] Other headers present: `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy` (and COEP if SharedArrayBuffer is used).

### 2.4 Bundle bloat
- [ ] Gzipped JS in `dist/` vs. the budget from ADR-001 (scanner computes this when `dist/` exists; otherwise ask the user to run `npm run build`).
- [ ] Flag any dependency > 30 KB gzipped, duplicates, full lodash/moment imports, whole icon packs, polyfills for evergreen browsers.
- [ ] Suggest native replacements using the "Native API first" table.

### 2.5 Storage and offline
- [ ] IndexedDB schema has a version and migration path; `QuotaExceededError` is handled.
- [ ] If PWA: manifest valid, service worker precaches build assets, app works with the network disabled.

## Step 3: Write the report

Create `docs/audit/AUDIT-<YYYY-MM-DD>.md` and show a short version in chat. Use this exact schema:

```
# Zero-Backend Audit: <date>

## Verdict
PASS | PASS WITH WARNINGS | FAIL

## Scorecard
| Area | Status (PASS/WARN/FAIL) | Findings |
|---|---|---|
| Server dependencies | | |
| Main-thread blocking | | |
| CSP & headers | | |
| Bundle size | | |
| Storage & offline | | |

## Findings
### [FAIL|WARN] <short title>
- Where: <file:line or package>
- Why it matters: <1 line>
- Fix: <concrete action>

## Recommended next steps
1. ...
```

Severity guide: **FAIL** = violates zero-backend, exceeds the budget, or has no CSP; **WARN** = risk or smell; **INFO** = suggestion.

## Step 4: Handoff

Ask: "Apply the fixes? Reply 'fix all', or list finding numbers." IF approved THEN make the minimal changes, rerun the scanner, and update the report. Stop afterwards.
