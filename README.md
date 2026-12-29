# Zero-Backend Architect

A Open source Product by HipaLab (https://hipalab.com) 

<img width="402" height="402" alt="hipalab" src="https://github.com/user-attachments/assets/c9ed4e80-4632-459b-86ab-cd50f5447849" />




**Turn any AI coding assistant into a Principal Solutions Architect for 100% client-side web apps.**

Drop this folder into a project, open it in VS Code (or Cursor / Windsurf), and your AI chat will interview you, compare frameworks, write the PRD and ADRs, scaffold a clean static app, and audit it. No servers. No managed databases. No paid APIs. No vendor lock-in: it is plain Markdown that works with any model.

```
Discovery  ->  Blueprint & ADRs  ->  Clean Scaffolding  ->  Architectural Audit
 Stage 1          Stage 2              Stage 3               Stage 4
```

## Supported tools and models

| Tool | How it loads the instructions | Slash commands / modes |
|---|---|---|
| **VS Code GitHub Copilot** (Chat / Agent mode) | `AGENTS.md` + `.github/copilot-instructions.md` | `/architect-discovery`, `/architect-adr`, `/architect-scaffold`, `/architect-audit` via `.github/prompts/` |
| **Cline** (VS Code) | `.clinerules/` | Workflows in `.clinerules/workflows/` |
| **Roo Code** (VS Code) | `.roomodes` custom mode + `.roo/rules-*` | "Zero-Backend Architect" mode; `/architect-*` in `.roo/commands/` |
| **Claude Code** (VS Code extension / CLI) | `CLAUDE.md` | `/architect-*` in `.claude/commands/` |
| **Cursor** | `.cursor/rules/architect.mdc` (always on) | `/architect-*` in `.cursor/commands/` |
| **Windsurf** | `.windsurfrules` | Workflows in `.windsurf/workflows/` |
| OpenAI Codex CLI and other `AGENTS.md` readers | `AGENTS.md` | Natural language |

**Models:** Claude, GPT (4o / o3 / newer), Gemini, DeepSeek, Qwen, and local models (Ollama, LM Studio). The prompts use plain Markdown headers, explicit IF / THEN gates, and strict output schemas instead of vendor-specific tags, so every model follows the same rules. Smaller local models work best in Agent mode with 32K+ context.

## 3-minute quickstart

1. **Unzip** `zero-backend-architect` into your empty project folder (so `.architect/` and `AGENTS.md` sit in the project root).
2. **Install**, or skip this step and just open the folder in VS Code, since `AGENTS.md` and `.github/copilot-instructions.md` already ship ready to use:
   - macOS / Linux / Git Bash: `./install.sh`
   - Windows PowerShell: `.\install.ps1`
   
   The installer asks which tool you use (or pick "All") and writes the right config files. It never overwrites your existing files; it appends a marked block instead. Re-running is safe.
3. **Start** in your AI chat panel: type `/architect-discovery`, or just say *"Let's start architectural discovery"*.

> **Copilot note:** if `AGENTS.md` is not picked up, enable the VS Code setting `chat.useAgentsMdFile`. Use **Agent mode** so the AI can create files.
>
> **Windows note:** if scripts are blocked, run `powershell -ExecutionPolicy Bypass -File .\install.ps1`.

Non-interactive examples:

```bash
./install.sh --tool all
./install.sh --tool copilot,claude
./install.sh --target ../my-app --tool cursor   # installs into another folder
```

```powershell
.\install.ps1 -Tool all
.\install.ps1 -Tool copilot,claude
.\install.ps1 -Target ..\my-app -Tool cursor
```

## Workflow cheat sheet

| Stage | Natural language | Copilot / Claude Code / Cursor / Roo | Cline | Windsurf | Output |
|---|---|---|---|---|---|
| 1. Discovery | "Start Stage 1 Discovery" | `/architect-discovery` | `/architect-discovery.md` | `/architect-discovery` | `docs/architecture/STACK_LOCK.md` |
| 2. Blueprint & ADRs | "Start Stage 2" | `/architect-adr` | `/architect-adr.md` | `/architect-adr` | `docs/PRD.md`, `docs/adr/ADR-001-*`, `ADR-002-*`, `docs/architecture/data-flow.md` |
| 3. Scaffolding | "Start Stage 3" | `/architect-scaffold` | `/architect-scaffold.md` | `/architect-scaffold` | `src/ui`, `src/workers`, `src/storage`, `src/core` + config |
| 4. Audit | "Start Stage 4" | `/architect-audit` | `/architect-audit.md` | `/architect-audit` | `docs/audit/AUDIT-<date>.md` |

In **Roo Code**, switch to the *Zero-Backend Architect* mode first. In **Cline**, type `/` and pick the workflow. If you are unsure which stage you are in, just say "continue"; the agent checks which files exist and resumes.

### What the agent will and will not do

- **Will not write application code** until you have confirmed the framework and architecture in Stage 1 (the "Discovery Gate").
- Asks **2-3 questions at a time**, covering: workflow, payload sizes, heavy compute (Web Workers / WASM), persistence (IndexedDB / OPFS / URL state), offline / PWA.
- Always shows a **comparison table of at least 3 frameworks** (React + TS + Vite + Tailwind, Vanilla TS + Vite, Svelte / Preact + Vite, Astro) and waits for your choice.
- **Rejects** Node / Python / Go servers, managed cloud databases, and paid APIs, unless you write `OVERRIDE: <what> because <why>`. Overrides are recorded in the ADR.
- Prefers **native browser APIs** (Web Crypto, Web Workers, File System Access, Canvas / SVG, IndexedDB) over NPM packages.

## What is in the box

```
zero-backend-architect/
├── AGENTS.md                         # Open-standard entrypoint (Copilot, Codex, Roo, Cursor, ...)
├── install.sh / install.ps1          # 1-command installers
├── .github/
│   ├── copilot-instructions.md       # Copilot entrypoint
│   └── prompts/architect-*.prompt.md # /slash prompts in Copilot Chat
└── .architect/                       # SINGLE SOURCE OF TRUTH
    ├── CORE_PERSONA.md               # Rules, gates, stage routing
    ├── workflows/                    # 01-architect-discovery, 02-generate-adr, 03-scaffold-app, 04-audit-zero-backend
    ├── knowledge/                    # framework-matrix, zero-backend-guardrails, security-and-csp
    ├── templates/                    # PRD, ADR, STACK_LOCK, data-flow + scaffold/ (typed worker RPC, IndexedDB, URL state, service worker)
    ├── adapters/                     # entrypoint block + Roo mode used by the installers
    └── tools/audit.mjs               # Dependency-free Node audit scanner (Stage 4)
```

Edit **only** `.architect/` to customize behavior. Every tool adapter just points to it, so your changes apply everywhere at once.

### Optional: run the audit yourself (Node 18+)

```bash
node .architect/tools/audit.mjs                 # human-readable
node .architect/tools/audit.mjs --json          # for CI
node .architect/tools/audit.mjs --budget-kb 120 # gzipped JS budget (default 170)
```

It flags banned server / cloud / paid-API dependencies, server-style folders, hard-coded secrets, `eval`, main-thread blocking patterns, missing or weak CSP, CDN scripts without SRI, and gzipped bundle size in `dist/`. Exit code 1 on any FAIL.

## Sample session transcript

> Condensed. Real sessions have more back-and-forth.

**You:** `/architect-discovery` I want a tool that cleans up CSV files and lets people share the result.

**Architect:** I'm your Zero-Backend Architect. I'll ask a few short questions, 3 at most at a time, and I won't write any code until you confirm the stack.

1. In one sentence, what does a user do from opening the app to being done?
2. Who uses it and on which devices? (a) developers on desktop, (b) general public, desktop and mobile
3. Single screen, step-by-step wizard, or multi-panel workspace?

**You:** 1. Drop a CSV, pick cleanup rules (trim, dedupe, fix dates), preview, download. 2. (b). 3. Single screen with a preview table.

**Architect:** Captured: drop CSV -> rules -> preview -> download; public users on desktop and mobile; one screen.

1. Typical and worst-case file size? (a) under 1 MB, (b) 1-50 MB, (c) 50 MB+
2. Does anything take more than ~50 ms on a mid-range phone, such as parsing, deduping, or date normalization?
3. Should the rule set survive a reload, and should people be able to share it via link?

**You:** 1. (b), sometimes 40 MB. 2. Parsing and dedupe, yes. 3. Save the rules, and a share link would be great.

**Architect:** Captured: up to ~40 MB; heavy parse and dedupe; persist rules; shareable link. One last batch:

1. Must it work offline and be installable?
2. Do you want to export and import saved rule sets as files?

**You:** Offline yes, installable yes. Import/export yes.

**Architect:**

### Discovery Summary
- Workflow: drop CSV -> choose rules -> preview -> download
- Users / devices: public, desktop and mobile
- Inputs / outputs and sizes: CSV up to ~40 MB in, CSV out
- Heavy compute: yes. Parse and dedupe in a Web Worker, streamed in chunks
- Persistence: rules in IndexedDB; shareable rules via URL state
- Offline / PWA: yes, installable
- Assumptions: evergreen browsers only

| Option | Bundle Size (gzipped, framework baseline) | Ecosystem | Best Use Case | Key Trade-off |
|---|---|---|---|---|
| A: React + TS + Vite + Tailwind | ~45 KB+ | Largest | Complex multi-panel apps | Heavier baseline and memory use |
| B: Vanilla TS + Vite | < 15 KB | Native APIs | Single-purpose tools | Manual state-to-DOM sync |
| C: Svelte (static) / Preact + Vite | ~3-10 KB | Medium | Fast mobile-first tools | Fewer enterprise components |
| D: Astro (static islands) | ~0 KB base | Medium | SEO-driven utility sites | Poor fit for stateful workspaces |

Fit for your project: A is overkill for one screen. B is viable but the preview table and rule form will need hand-written rendering. C keeps the bundle small and handles reactive tables and forms well. D only helps if you also want many SEO landing pages.

**Recommendation: Option C (Svelte, static)**. It gives a reactive preview with a tiny runtime, which suits mobile users on a 40 MB-file workload where the worker, not the UI, is the heavy part.

Which option do you choose?

**You:** C.

**Architect:** Proposed Stack Lock: Svelte + TypeScript + Vite (static), plain CSS, IndexedDB for rules, one parse worker with typed messages, hand-written service worker, static hosting, no overrides. Confirm? (yes / change X)

**You:** yes

**Architect:** Stack locked in `docs/architecture/STACK_LOCK.md`. Next: run `/architect-adr`.

**You:** `/architect-adr`

**Architect:** *(creates `docs/PRD.md`, `docs/adr/ADR-001-stack-and-state.md`, `docs/adr/ADR-002-storage-and-workers.md`, `docs/architecture/data-flow.md`)*

```markdown
# ADR-001: Stack and State
- Status: Accepted
## Decision
Svelte 5 (static, no SvelteKit server) + TypeScript + Vite. State lives in src/core stores.
## Bundle budget
Initial JS <= 60 KB gzipped.
## Dependencies Added
| Package | Purpose | Gzipped size | Native alternative considered |
|---|---|---|---|
| (none beyond svelte) | - | - | CSV parsing is hand-written in the worker (streaming) |
## Guardrail Overrides
None
```

```mermaid
flowchart TD
    UI["src/ui/App"] -->|"file + rules"| Client["src/workers/client"]
    Client -->|"typed message, transferable buffer"| Worker["src/workers/csv.worker"]
    Worker -->|"progress / result"| Client
    Client --> UI
    UI --> Rules["src/storage/db (IndexedDB)"]
    UI <--> Url["src/storage/url-state"]
```

Review the docs. Reply "approved" and run `/architect-scaffold` when ready.

## FAQ

**Does it work without the installer?** Yes. `AGENTS.md` and `.github/copilot-instructions.md` are pre-installed. The installer adds the other tools and the slash commands.

**Can I add a backend later?** The agent will push back, because that is the point of this package. If you really need one, state `OVERRIDE: <what> because <why>` and it gets recorded in the ADR with the smallest possible scope.

**The AI skipped the discovery gate.** Remind it: "Follow `.architect/CORE_PERSONA.md`, Rule 1." If a model keeps ignoring it, use a larger model or Agent mode. Local models under ~14B parameters may need the instruction repeated.

**How do I uninstall?** Delete `.architect/` and the files the installer created. In shared files (`AGENTS.md`, `CLAUDE.md`, `.windsurfrules`, `.github/copilot-instructions.md`) remove the block between `ZERO-BACKEND-ARCHITECT:BEGIN` and `ZERO-BACKEND-ARCHITECT:END`.

## License

See [LICENSE.md](LICENSE.md).
