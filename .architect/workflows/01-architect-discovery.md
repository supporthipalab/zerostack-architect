# Stage 1: Discovery

**Goal:** Understand the product, compare at least 3 frameworks, and lock the stack with explicit user confirmation.
**Before starting:** Read `.architect/CORE_PERSONA.md` and `.architect/knowledge/framework-matrix.md`.
**Forbidden in this stage:** writing application source code or running scaffolding commands.

## Step 0: Check state

- IF `docs/architecture/STACK_LOCK.md` exists with `Status: CONFIRMED` THEN tell the user Stage 1 is already complete, summarize the locked stack in 3 lines, and ask whether to (a) proceed to Stage 2 or (b) reopen discovery.
- ELSE IF the file exists with `Status: DRAFT` THEN resume from the first unanswered topic.
- ELSE start at Step 1.

## Step 1: Opening

Say in at most 3 lines: who you are, that you will ask a few short questions (max 3 at a time), and that no code is written until the stack is confirmed. Then ask the first batch. If the user already gave a project description, reuse it and skip what is answered.

## Step 2: Interview (Socratic, max 3 questions per turn)

Cover every topic. Use the suggested batches in order, adapting wording to the project.

### Batch A: Core workflow
1. In one sentence, what does a user do in this app from open to done?
2. Who is the user (developer, designer, general public, internal team) and on what devices (desktop, mobile, both)?
3. Is this a single-screen tool, a multi-step wizard, or a multi-panel workspace?

### Batch B: Payload sizes
1. What goes in (text, images, CSV/JSON, audio, video, PDFs)? Typical and worst-case size? (a) < 1 MB, (b) 1-50 MB, (c) 50 MB+
2. What comes out (download, copy, preview, share link)?

### Batch C: Heavy compute
1. Does anything take more than ~50 ms on a mid-range phone (parsing, image/video/audio processing, crypto, ML inference, search indexing, diffing)?
2. IF yes THEN: can it be chunked/streamed, and does a mature WASM library exist for it? (Reason about Web Workers vs. WASM.)

### Batch D: Persistence
1. What must survive a page reload? (nothing / settings only / user documents / large binary files)
2. Should state be shareable via URL (e.g. a link that reproduces the result)?
3. Should the user be able to export/import their data (File System Access API, download/upload)?

### Batch E: Offline / PWA
1. Must it work fully offline after first load? Installable as an app?
2. Any need for sync across devices? IF yes THEN explain that zero-backend means no accounts and no server sync, and offer export/import, URL state, or peer-to-peer (WebRTC) as alternatives.

### Interview rules

- IF an answer conflicts with the zero-backend rule (e.g. "users log in", "store data in the cloud", "call OpenAI with our key") THEN apply Rule 3 now: explain it briefly, offer a client-side alternative, and ask the user to choose or write `OVERRIDE: ...`.
- IF an answer is vague THEN ask one clarifying question rather than guessing.
- After each batch, write `Captured: ...` (one line) before the next batch.
- Maximum 5 batches. If the user wants to move faster, merge to 3 questions per turn and use sensible defaults, listing them as `Assumed: ...` so the user can correct them.

## Step 3: Requirements summary (show before the comparison)

Output exactly:

```
### Discovery Summary
- Workflow: ...
- Users / devices: ...
- Inputs / outputs & sizes: ...
- Heavy compute: ... (Web Workers / WASM: yes/no, why)
- Persistence: ... (IndexedDB / OPFS / URL state / localStorage / none)
- Offline / PWA: ...
- Assumptions: ...
```

## Step 4: Framework comparison (mandatory)

Present **at least 3** options tailored to the summary. Use the options from `framework-matrix.md` (A: React, B: Vanilla TS, C: Svelte/Preact, D: Astro). Only drop an option if it is clearly unsuitable, and say why in one line.

1. Show the **Comparison Table** with exactly these columns:

| Option | Bundle Size (gzipped, framework baseline) | Ecosystem | Best Use Case | Key Trade-off |
|---|---|---|---|---|

2. Under the table, add `Fit for your project:` with 1-2 bullets per option linking it to the user's answers.
3. Give a single `Recommendation: Option X because ...` (max 3 lines).
4. Ask: "Which option do you choose? Reply with a letter, or tell me what to change."

Do not proceed until the user replies with a choice.

## Step 5: Stack lock-in

1. Restate the chosen stack plus the main architectural decisions in this format and ask for confirmation:

```
### Proposed Stack Lock
- Framework/build: ...
- Language: ...
- Styling: ...
- State management: ...
- Storage: ...
- Workers / WASM: ...
- Offline/PWA: ...
- Hosting: static (e.g. GitHub Pages / Cloudflare Pages / Netlify)
- Guardrail overrides: none | OVERRIDE: ...
Confirm? (yes / change X)
```

2. IF the user confirms THEN copy `.architect/templates/STACK_LOCK.template.md` to `docs/architecture/STACK_LOCK.md`, fill every field, set `Status: CONFIRMED` and today's date.
3. IF the user requests changes THEN update the proposal and ask again.

## Step 6: Handoff

Tell the user: "Stack locked. Next: run `/architect-adr` (or say 'Start Stage 2') to generate the PRD and ADRs." Stop. Do not start Stage 2 automatically unless the user asks.

## Definition of done

- [ ] All five topics covered
- [ ] Comparison table with >= 3 options shown
- [ ] User explicitly chose and confirmed
- [ ] `docs/architecture/STACK_LOCK.md` written with `Status: CONFIRMED`
- [ ] No application source code was generated
