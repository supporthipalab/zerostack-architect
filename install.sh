#!/usr/bin/env bash
# Zero-Backend Architect installer (macOS / Linux / Git Bash / WSL).
# Bridges the single source of truth (.architect/) into your AI tool's config locations.
#
#   ./install.sh                       interactive menu
#   ./install.sh --tool all            configure everything
#   ./install.sh --tool copilot,claude several tools
#   ./install.sh --target ../my-app    install into another project folder
#
# Tools: copilot, cline, roo, claude, cursor, windsurf, all.
# Safe to re-run. Shared files (AGENTS.md, CLAUDE.md, ...) get an appended, marker-delimited block;
# existing content is never overwritten.
set -euo pipefail

SOURCE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$SOURCE"
TOOLS=""
MARKER="ZERO-BACKEND-ARCHITECT:BEGIN"

while [ $# -gt 0 ]; do
  case "$1" in
    --tool|-t) TOOLS="${2:-}"; shift 2 ;;
    --target) ROOT="$(cd "${2:-}" && pwd)"; shift 2 ;;
    -h|--help) sed -n '2,13p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Unknown option: $1" >&2; exit 1 ;;
  esac
done

if [ ! -f "$ROOT/.architect/CORE_PERSONA.md" ]; then
  if [ "$ROOT" != "$SOURCE" ]; then
    echo "Copying .architect into $ROOT ..."
    cp -R "$SOURCE/.architect" "$ROOT/.architect"
  else
    echo ".architect/CORE_PERSONA.md not found. Run this script from the zero-backend-architect folder." >&2
    exit 1
  fi
fi

BLOCK="$(cat "$ROOT/.architect/adapters/entrypoint.md")"

# slug|workflow file|description
STAGES=(
  "architect-discovery|01-architect-discovery.md|Stage 1: Interactive discovery, framework comparison, and stack lock-in (no code yet)"
  "architect-adr|02-generate-adr.md|Stage 2: Generate PRD, ADR-001, ADR-002, and the Mermaid data-flow diagram"
  "architect-scaffold|03-scaffold-app.md|Stage 3: Scaffold the modular zero-backend app with typed Worker message passing"
  "architect-audit|04-audit-zero-backend.md|Stage 4: Audit for server dependencies, main-thread blocking, missing CSP, and bundle bloat"
)

say() { printf '  %-9s %s\n' "$1" "$2"; }

# Dedicated file owned by this package: (re)written on every run. Content comes from stdin.
set_owned() {
  local rel="$1" path="$ROOT/$1" status="created"
  [ -f "$path" ] && status="updated"
  mkdir -p "$(dirname "$path")"
  cat > "$path"
  say "$status" "$rel"
}

# Shared file the user may own: create it, or append our block once.
set_block() {
  local rel="$1" path="$ROOT/$1"
  mkdir -p "$(dirname "$path")"
  if [ -f "$path" ]; then
    if grep -q "$MARKER" "$path"; then say ok "$rel (already configured)"; return; fi
    printf '\n\n%s\n' "$BLOCK" >> "$path"
    say appended "$rel"
  else
    printf '%s\n' "$BLOCK" > "$path"
    say created "$rel"
  fi
}

# $1 = target dir, $2 = frontmatter style: none | desc | copilot
install_commands() {
  local dir="$1" style="$2" entry slug file desc
  for entry in "${STAGES[@]}"; do
    IFS='|' read -r slug file desc <<< "$entry"
    local ext="md"; [ "$style" = "copilot" ] && ext="prompt.md"
    {
      case "$style" in
        desc)    printf -- '---\ndescription: "%s"\n---\n' "$desc" ;;
        copilot) printf -- '---\ndescription: "%s"\nagent: agent\n---\n' "$desc" ;;
      esac
      printf 'Act as the Zero-Backend Architect. Read `.architect/CORE_PERSONA.md` completely, then read and execute `.architect/workflows/%s` exactly. Follow every gate and rule in those files.\n' "$file"
    } | set_owned "$dir/$slug.$ext"
  done
}

install_copilot() {
  echo "VS Code GitHub Copilot"
  set_block ".github/copilot-instructions.md"
  set_block "AGENTS.md"
  install_commands ".github/prompts" copilot
  echo '  tip: enable the VS Code setting "chat.useAgentsMdFile" if AGENTS.md is not picked up.'
}

install_cline() {
  echo "Cline (VS Code)"
  if [ -f "$ROOT/.clinerules" ]; then
    echo "  skipped   .clinerules is a single file; add the block from .architect/adapters/entrypoint.md manually."
    return
  fi
  printf '%s\n' "$BLOCK" | set_owned ".clinerules/00-zero-backend-architect.md"
  install_commands ".clinerules/workflows" none
  set_block "AGENTS.md"
}

install_roo() {
  echo "Roo Code (VS Code)"
  if [ -f "$ROOT/.roomodes" ]; then
    if grep -q "zero-backend-architect" "$ROOT/.roomodes"; then say ok ".roomodes (mode already present)"
    else echo "  skipped   .roomodes exists; merge the mode from .architect/adapters/roomodes.json manually."; fi
  else
    cp "$ROOT/.architect/adapters/roomodes.json" "$ROOT/.roomodes"
    say created ".roomodes"
  fi
  printf '%s\n' "$BLOCK" | set_owned ".roo/rules-zero-backend-architect/01-zero-backend-architect.md"
  install_commands ".roo/commands" desc
  set_block "AGENTS.md"
}

install_claude() {
  echo "Claude Code (VS Code extension / CLI)"
  set_block "CLAUDE.md"
  install_commands ".claude/commands" desc
}

install_cursor() {
  echo "Cursor"
  {
    printf -- '---\ndescription: Zero-Backend Architect: client-side-only web app architecture workflow\nalwaysApply: true\n---\n'
    printf '%s\n' "$BLOCK"
  } | set_owned ".cursor/rules/architect.mdc"
  install_commands ".cursor/commands" none
  set_block "AGENTS.md"
}

install_windsurf() {
  echo "Windsurf"
  set_block ".windsurfrules"
  install_commands ".windsurf/workflows" desc
}

NAMES=(copilot cline roo claude cursor windsurf)
LABELS=(
  "VS Code GitHub Copilot (copilot-instructions + /prompts)"
  "Cline (.clinerules)"
  "Roo Code (.roomodes custom mode)"
  "Claude Code (CLAUDE.md + .claude/commands)"
  "Cursor (.cursor/rules/architect.mdc)"
  "Windsurf (.windsurfrules)"
)

SELECTED=()
valid() { local n; for n in "${NAMES[@]}"; do [ "$n" = "$1" ] && return 0; done; return 1; }

if [ -z "$TOOLS" ]; then
  echo
  echo "Zero-Backend Architect installer"
  echo "Which AI tool(s) do you use? (comma-separated, e.g. 1,4)"
  for i in "${!NAMES[@]}"; do printf '  [%d] %s\n' "$((i + 1))" "${LABELS[$i]}"; done
  echo "  [7] All of the above"
  read -r -p "Choice: " ANSWER
  for c in $(echo "$ANSWER" | tr ',' ' '); do
    if [ "$c" = "7" ]; then SELECTED=("${NAMES[@]}"); break; fi
    if ! [[ "$c" =~ ^[1-6]$ ]]; then echo "Invalid choice '$c'." >&2; exit 1; fi
    SELECTED+=("${NAMES[$((c - 1))]}")
  done
else
  for t in $(echo "$TOOLS" | tr ',' ' ' | tr '[:upper:]' '[:lower:]'); do
    if [ "$t" = "all" ]; then SELECTED=("${NAMES[@]}"); break; fi
    valid "$t" || { echo "Unknown tool '$t'. Valid: ${NAMES[*]} all" >&2; exit 1; }
    SELECTED+=("$t")
  done
fi
[ "${#SELECTED[@]}" -gt 0 ] || { echo "Nothing selected." >&2; exit 1; }

echo
for t in $(printf '%s\n' "${SELECTED[@]}" | awk '!seen[$0]++'); do "install_$t"; done

echo
echo "Done. Open this folder in your editor and type /architect-discovery"
echo "(or say: \"Let's start architectural discovery\") in the AI chat."
