# Zero-Backend Guardrails

## 1. Definition

A zero-backend app is a set of **static files** (HTML, JS, CSS, WASM, assets) served from a CDN or static host. All logic runs in the user's browser. There is no process you operate, no database you pay for, and no secret key.

## 2. Banned (FAIL in audit unless an `OVERRIDE:` is recorded)

| Category | Examples |
|---|---|
| Server frameworks | express, fastify, koa, @hapi/hapi, @nestjs/*, restify, hono (server adapters), json-server |
| SSR / server meta-frameworks used server-side | next (API routes / SSR), nuxt (server), @remix-run/node, @sveltejs/adapter-node, @astrojs/node, @astrojs/vercel/serverless |
| Managed databases / BaaS | firebase, firebase-admin, @supabase/supabase-js, mongoose, mongodb, pg, mysql, mysql2, prisma, @prisma/client, sequelize, typeorm, @planetscale/database, @neondatabase/serverless, appwrite, pocketbase (server) |
| Cloud SDKs | aws-sdk, @aws-sdk/*, @azure/*, @google-cloud/* |
| Paid / metered APIs | openai, @anthropic-ai/sdk, @google/generative-ai, stripe (server), twilio, @sendgrid/mail, algoliasearch (paid plans) |
| Realtime servers | socket.io (server), ws (server) |
| Serverless dirs / files | `api/`, `server/`, `functions/`, `netlify/functions/`, `pages/api/`, `app/api/`, `Dockerfile`, `serverless.yml` |

## 3. Discouraged (WARN)

- Dependencies > 30 KB gzipped without a recorded justification.
- Full-library imports of lodash, moment, rxjs, or whole icon packs.
- Runtime CDN script tags (offline break, supply-chain risk).
- `localStorage` for anything beyond small settings.
- Polyfills for evergreen browsers (core-js, whatwg-fetch).

## 4. Native API first table

Check this before adding any NPM package.

| Need | Use native | Avoid |
|---|---|---|
| Hashing, encryption, random IDs | Web Crypto (`crypto.subtle`, `crypto.randomUUID()`) | crypto-js, uuid, bcryptjs |
| Background compute | Web Workers (module workers), `OffscreenCanvas` | main-thread loops |
| Fast numeric / codec work | WebAssembly (`WebAssembly.instantiateStreaming`) | huge JS ports |
| Large files, user documents | File System Access API (+ `<input type=file>` fallback), OPFS (`navigator.storage.getDirectory()`) | upload to a server |
| Structured persistent data | IndexedDB | localStorage for big data, remote DBs |
| Small shareable state | URL (`URLSearchParams`, hash), `CompressionStream` + base64url | server-side session storage |
| Compression | `CompressionStream` / `DecompressionStream` | pako (unless unsupported format) |
| Dates, numbers, collation | `Intl.*` | moment, numeral |
| Drawing, charts, images | Canvas 2D / SVG / `createImageBitmap` | heavy chart libs for simple charts |
| HTTP | `fetch`, `AbortController` | axios |
| Clipboard, share, download | Clipboard API, Web Share, `Blob` + `<a download>` | file-saver |
| Offline | Service Worker + Cache API | server push of content |
| Cross-tab messaging | `BroadcastChannel` | polling |
| Observers / lazy load | `IntersectionObserver`, `ResizeObserver`, dynamic `import()` | scroll listeners, eager bundles |
| Peer-to-peer sync (no server you own) | WebRTC data channel + manual signaling (copy/paste, QR) | hosted realtime service |

## 5. Web Worker rules

- Use module workers: `new Worker(new URL('./x.worker.ts', import.meta.url), { type: 'module' })`.
- All messages are a discriminated union with a `type` and a correlation `id`. No `any`.
- Transfer large `ArrayBuffer`s (`postMessage(msg, [buffer])`) instead of cloning.
- Support cancellation (`AbortSignal` on the client, `cancel` message to the worker) and progress messages for tasks > 300 ms.
- Workers must not touch the DOM. They may use IndexedDB, OPFS (`createSyncAccessHandle` is worker-only), `fetch`, and Web Crypto.
- Terminate idle workers; do not spawn more than `navigator.hardwareConcurrency - 1` for pools.

## 6. Performance budget defaults

Use unless the PRD says otherwise: initial JS <= 170 KB gzipped, LCP <= 2.5 s on mid-range mobile over 4G, no main-thread task > 50 ms during interaction, interaction-to-next-paint <= 200 ms.

## 7. Override protocol

Only an explicit user message `OVERRIDE: <what> because <why>` lifts a guardrail. Then:
1. Restate the risk in one line.
2. Confine the exception to the smallest scope (one module, behind an interface).
3. Record it under "Guardrail Overrides" in ADR-001.
4. Keep the app usable offline wherever possible.
