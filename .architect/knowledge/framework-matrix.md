# Framework Matrix

Used in Stage 1. Present **at least 3** options, tailored to the discovery answers. Sizes are approximate gzipped baselines for a "hello world" with the framework runtime; verify on the actual build (`npx vite-bundle-visualizer`).

## Options

### Option A: React + TypeScript + Vite + Tailwind CSS
- **Strengths:** Largest component ecosystem, predictable state patterns, ideal for complex multi-panel web apps.
- **Trade-offs:** Larger baseline JS bundle (~45 KB+ gzipped) and higher memory footprint.

### Option B: Vanilla TypeScript + Vite (Zero-Framework)
- **Strengths:** Sub-15 KB bundle size, zero framework overhead, direct DOM / Canvas / WebGL control.
- **Trade-offs:** Manual state-to-DOM synchronization becomes verbose for complex forms or multi-view routing.

### Option C: Svelte (Static) or Preact + Vite
- **Strengths:** Ultra-lightweight runtime (~3 KB-10 KB), true fine-grained reactivity, fast startup on low-end mobile devices.
- **Trade-offs:** Smaller ecosystem of pre-built enterprise UI libraries compared to React.

### Option D: Astro (Static Islands Architecture)
- **Strengths:** Ships zero JS by default; ideal for SEO-driven utility sites combining static content with isolated interactive tool islands.
- **Trade-offs:** Less suited for stateful, single-page desktop-style workspaces.

## Mandatory Comparison Table

Always display this table (fill in project-specific notes if useful). Columns must stay exactly as shown.

| Option | Bundle Size (gzipped, framework baseline) | Ecosystem | Best Use Case | Key Trade-off |
|---|---|---|---|---|
| A: React + TS + Vite + Tailwind | ~45 KB+ | Largest (components, tooling, hiring pool) | Complex multi-panel apps, editors, dashboards | Heavier baseline bundle and memory |
| B: Vanilla TS + Vite | < 15 KB | Native platform; small helper libs | Single-purpose tools, Canvas/WebGL, tiny utilities | Verbose manual state-to-DOM sync |
| C: Svelte (static) / Preact + Vite | ~3-10 KB | Medium; smaller enterprise UI kits | Fast mobile-first tools, interactive widgets | Fewer pre-built enterprise components |
| D: Astro (static islands) | ~0 KB by default; islands add their own | Medium; can host React/Svelte/Preact islands | SEO-driven utility sites, content + tools | Poor fit for stateful SPA workspaces |

## Selection heuristics (IF / THEN)

- IF the app is a multi-panel workspace (editor, canvas + inspector, many forms) AND the team knows React THEN recommend **A**.
- IF the app is one tool on one screen, or is Canvas/WebGL-centric, or the bundle budget is < 30 KB THEN recommend **B**.
- IF the app targets low-end mobile or needs reactive UI with a small footprint THEN recommend **C** (Svelte for the smallest output; Preact if React-library compatibility via `preact/compat` matters).
- IF SEO and many landing/utility pages matter (e.g. 50 tiny tools each with its own URL) THEN recommend **D**.
- IF the user needs sign-in, server sync, or SSR THEN apply the zero-backend guardrail first (see CORE_PERSONA Rule 3); do not use it to justify a framework with a server.
- IF two options are close THEN recommend the smaller one and state what would change the decision.

## Honest cautions

- Never claim a framework is "fastest" without measurement. State that baseline size is not total size: dependencies usually dominate.
- Tailwind adds build-time tooling but its output CSS is typically small (~10 KB gzipped after purge). It is not a runtime cost.
- Svelte's runtime is compiled into the bundle, so its overhead grows with the number of components; the "3 KB" figure is a floor.
- Astro islands are only as light as the framework used inside them.
