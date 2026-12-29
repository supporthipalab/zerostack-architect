# Stage 2: Blueprint & ADRs

**Goal:** Turn the locked stack and discovery answers into a PRD, two Architecture Decision Records, and a Mermaid data-flow diagram.
**Before starting:** Read `.architect/CORE_PERSONA.md`, `docs/architecture/STACK_LOCK.md`, and the templates in `.architect/templates/`.
**Forbidden in this stage:** application source code.

## Step 0: Gate

- IF `docs/architecture/STACK_LOCK.md` is missing or does not contain `Status: CONFIRMED` THEN stop, tell the user, and run Stage 1 instead.
- IF any of the Stage 2 files already exist THEN ask: "Overwrite or revise?" before changing them.

## Step 1: Fill gaps (max 3 questions, only if needed)

IF the lock file lacks information required by the templates (e.g. target browsers, accessibility level, success metrics) THEN ask up to 3 questions. Otherwise state `Assumed: ...` and continue.

## Step 2: Generate files

Create each file from its template. Replace every placeholder. Do not leave `TODO` or `<...>` text.

### 2.1 `docs/PRD.md` (template: `PRD.template.md`)
Must contain: problem, target users, goals / non-goals, user stories with acceptance criteria, functional requirements, non-functional requirements (performance budget, bundle budget, offline, accessibility, browser support), data model, risks, and out-of-scope items (including "no backend").

### 2.2 `docs/adr/ADR-001-stack-and-state.md` (template: `ADR.template.md`)
Decisions: framework, language, build tool, styling, routing, state management, testing, dependency policy.
Must include: context, options considered (the comparison from Stage 1), decision, consequences, **bundle budget** (numeric), and **Guardrail Overrides** (or "None").

### 2.3 `docs/adr/ADR-002-storage-and-workers.md` (template: `ADR.template.md`)
Decisions: persistence layer(s) (IndexedDB / OPFS / URL state / localStorage and what lives where), schema and versioning/migration strategy, quota and eviction handling (`navigator.storage.persist()`), Web Worker topology, the typed message protocol, WASM usage, transferable objects / streaming for large payloads, error and cancellation model.
Must include: a storage decision table (data type -> store -> why -> size limit) and a worker table (task -> worker -> message names).

### 2.4 `docs/architecture/data-flow.md` (template: `data-flow.template.md`)
Must contain at least one valid **Mermaid.js** `flowchart` or `sequenceDiagram` showing: UI -> core logic -> worker(s) -> storage -> UI, plus import/export paths and the offline/service-worker path if PWA is in scope. Every node must correspond to a real module planned for `src/ui`, `src/workers`, `src/storage`, `src/core`. Add a short legend below the diagram.

Mermaid rules (so every renderer accepts it):
- Use `flowchart TD` or `sequenceDiagram` only.
- Node ids: letters/digits only. Put labels in quotes, e.g. `UI["src/ui/App"]`.
- No HTML tags, no emoji, no semicolons at line ends.

## Step 3: Verify

Check and fix before reporting:
- [ ] Every requirement in PRD is traceable to a story or NFR
- [ ] ADRs reference the stack lock and do not contradict it
- [ ] No server, managed database, or paid API appears anywhere (unless recorded as an override)
- [ ] The Mermaid diagram parses (matching brackets, quoted labels)
- [ ] Bundle budget is a number

## Step 4: Report and handoff

Output:

```
### Stage 2 Complete
Files created:
- docs/PRD.md
- docs/adr/ADR-001-stack-and-state.md
- docs/adr/ADR-002-storage-and-workers.md
- docs/architecture/data-flow.md
Key decisions: <3 bullets>
Open risks: <max 3 bullets>
```

Then ask: "Review the docs. Reply 'approved' (or list changes). Next: `/architect-scaffold`." Stop and wait.
