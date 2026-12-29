# Stage 3: Clean Scaffolding

**Goal:** Create a modular, typed, zero-backend project that matches the ADRs.
**Before starting:** Read `.architect/CORE_PERSONA.md`, `docs/architecture/STACK_LOCK.md`, both ADRs, `docs/architecture/data-flow.md`, `.architect/knowledge/security-and-csp.md`, and the files in `.architect/templates/scaffold/`.

## Step 0: Gate

- IF `STACK_LOCK.md` is not `CONFIRMED` THEN run Stage 1.
- IF `docs/PRD.md` or either ADR is missing THEN run Stage 2.
- IF the user has not approved the Stage 2 docs (no "approved" / "go ahead" / "scaffold" request) THEN ask once for approval before writing code.
- IF `src/` or `package.json` already exist THEN list what exists and ask whether to merge or stop. Never overwrite user files silently.

## Step 1: Required folder structure

Use these folders regardless of framework:

```
src/
  ui/          # Components, views, styles. No heavy compute. No direct IndexedDB calls.
  workers/     # Web Worker entry points + protocol (typed message passing)
  storage/     # IndexedDB / OPFS / URL-state adapters behind small interfaces
  core/        # Pure, framework-free domain logic (testable without DOM)
  main.ts      # Bootstrap (or framework equivalent)
public/        # manifest.webmanifest, icons, (service worker if PWA)
```

Dependency direction (enforce it): `ui -> core, storage, workers(client)`; `workers -> core`; `storage -> core(types)`; `core -> nothing`.

## Step 2: Typed Worker message passing (mandatory when ADR-002 has any worker)

Base the implementation on `.architect/templates/scaffold/`:

- `src/workers/protocol.ts`: a discriminated union of request and response messages, each with an `id`, plus `ProgressMessage` and `ErrorMessage`. No `any`.
- `src/workers/<name>.worker.ts`: a `self.onmessage` handler that switches exhaustively on `type` (use a `never` check) and posts typed responses. Use `Transferable` objects for large buffers.
- `src/workers/client.ts`: a promise-based client that creates the worker with `new Worker(new URL('./x.worker.ts', import.meta.url), { type: 'module' })`, correlates request ids, supports `AbortSignal` cancellation and progress callbacks, and rejects on worker `error`.
- IF there is no heavy compute THEN still create `protocol.ts` and a minimal example worker so the pattern is in place, and say so.

## Step 3: Storage layer

- Create `src/storage/db.ts` (IndexedDB via the native API, small wrapper with versioned `onupgradeneeded` migrations) if ADR-002 uses IndexedDB. Do not add `idb`/`dexie` unless ADR-001 approved it.
- Create `src/storage/url-state.ts` if URL state is used (encode/decode with `URLSearchParams` or `CompressionStream` + base64url).
- Create `src/storage/opfs.ts` if OPFS is used.
- Call `navigator.storage.persist()` once at startup if persistent user data is stored.

## Step 4: Config and hardening

- `package.json`: only dependencies approved by ADR-001. Scripts: `dev`, `build`, `preview`, `typecheck`, `audit:zb` (runs `node .architect/tools/audit.mjs`).
- `tsconfig.json`: `strict: true`, `noUncheckedIndexedAccess: true`.
- `index.html`: include the CSP `<meta>` from `security-and-csp.md`, a viewport meta tag, and a `lang` attribute.
- IF PWA is in scope THEN add `manifest.webmanifest` and a service worker (precache the built assets with a hand-written Cache API worker, or Workbox only if ADR-001 allows).
- Add `public/_headers` (Netlify/Cloudflare Pages) with the security headers from `security-and-csp.md`.
- Add `.gitignore`. Do not overwrite the product `README.md`.

## Step 5: Framework specifics

Apply the locked option:

- **A React + TS + Vite + Tailwind:** function components, hooks for the worker client, state in `src/core` exposed via a small store or context. Keep Tailwind in `src/ui`.
- **B Vanilla TS + Vite:** a tiny typed event/store helper in `src/core/store.ts`; render with template functions or `lit-html` only if approved.
- **C Svelte or Preact + Vite:** Svelte (plain Vite, no SvelteKit server) or Preact with signals.
- **D Astro:** `output: 'static'`; interactive tools as islands (`client:load` / `client:visible`); workers imported inside islands. No SSR adapter, no API routes.

## Step 6: Verify

1. Run the install command, then `npm run typecheck` and `npm run build` if a terminal is available. Fix errors.
2. Run `node .architect/tools/audit.mjs` and fix any `FAIL`.
3. IF you cannot run commands THEN say exactly which commands the user should run.

## Step 7: Report and handoff

```
### Stage 3 Complete
Created: <tree of new files>
How to run: npm install && npm run dev
Worker protocol: <list of message types>
Not done / follow-ups: <bullets>
```

Then say: "Next: `/architect-audit` for the architectural audit." Stop.
