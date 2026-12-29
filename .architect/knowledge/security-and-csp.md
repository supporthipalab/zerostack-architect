# Security and CSP for Static Hosting

## 1. Baseline CSP (meta tag)

Place as the first `<meta>` in `<head>` of `index.html`. A `<meta>` CSP cannot set `frame-ancestors`, `report-uri`, or `sandbox`; set those in headers (section 2).

```html
<meta http-equiv="Content-Security-Policy"
  content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; manifest-src 'self'">
```

Adjust per feature:

| Feature | Change |
|---|---|
| WebAssembly | add `'wasm-unsafe-eval'` to `script-src` |
| Tailwind / frameworks injecting inline styles | `'unsafe-inline'` in `style-src` is acceptable (WARN); prefer hashes/nonces if feasible |
| Media from user files | `media-src 'self' blob:` |
| Free public API (approved in ADR) | add its origin to `connect-src` only |
| Vite dev server | CSP meta can break HMR; apply it in production build, or relax only in dev |

Never add `'unsafe-eval'` or `script-src 'unsafe-inline'`. With Vite, avoid inline `<script>` in `index.html`.

## 2. Headers file (`public/_headers`: Netlify and Cloudflare Pages)

```
/*
  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; manifest-src 'self'
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
  Cross-Origin-Opener-Policy: same-origin
```

- Enable cross-origin isolation (needed for `SharedArrayBuffer`) only if required: add `Cross-Origin-Embedder-Policy: require-corp` and verify third-party resources still load.
- GitHub Pages cannot set headers. Use the meta CSP and tell the user headers like `frame-ancestors` are unavailable there (suggest Cloudflare Pages or Netlify if clickjacking matters).
- Cache: hashed assets `Cache-Control: public, max-age=31536000, immutable`; `index.html` and `sw.js` `no-cache`.

## 3. Coding rules

- No `eval`, `new Function`, string-based `setTimeout`.
- Never assign untrusted data to `innerHTML` / `outerHTML` / `insertAdjacentHTML`. Use `textContent` or a vetted sanitizer (DOMPurify) if HTML must be rendered, and record it as a dependency in the ADR. Consider the native Trusted Types API where supported.
- Treat imported files (JSON, CSV, SVG, Markdown) as untrusted: validate shape, limit size, sanitize SVG.
- No secrets in the bundle. Anything shipped to the browser is public.
- Use Subresource Integrity (`integrity` + `crossorigin`) for any third-party script or stylesheet that cannot be self-hosted. Prefer self-hosting.
- Open external links with `rel="noopener noreferrer"`.

## 4. Service Worker notes

- Register from the main bundle with `navigator.serviceWorker.register('/sw.js')`.
- Precache the build output; version the cache name; delete old caches on `activate`.
- Do not cache cross-origin opaque responses blindly.
