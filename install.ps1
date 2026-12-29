<#
.SYNOPSIS
  Zero-Backend Architect installer (Windows / PowerShell 5.1+ and PowerShell 7).
.DESCRIPTION
  Bridges the single source of truth (.architect/) into the config locations of your AI coding tool.
.EXAMPLE
  .\install.ps1                      # interactive menu
  .\install.ps1 -Tool all            # configure everything
  .\install.ps1 -Tool copilot,claude # several tools
.NOTES
  Tools: copilot, cline, roo, claude, cursor, windsurf, all. Safe to re-run. Existing files are
  never overwritten: shared files get an appended, marker-delimited block.
#>
[CmdletBinding()]
param(
  [string[]]$Tool,
  [string]$Target
)

$ErrorActionPreference = 'Stop'
$Source = Split-Path -Parent $MyInvocation.MyCommand.Path
$Root = if ($Target) { (Resolve-Path $Target).Path } else { $Source }
$Marker = 'ZERO-BACKEND-ARCHITECT:BEGIN'
$Utf8 = New-Object System.Text.UTF8Encoding($false)

if (-not (Test-Path (Join-Path $Root '.architect\CORE_PERSONA.md'))) {
  if ($Target -and $Target -ne $Source) {
    Write-Host "Copying .architect into $Root ..."
    Copy-Item (Join-Path $Source '.architect') (Join-Path $Root '.architect') -Recurse -Force
  } else {
    throw ".architect\CORE_PERSONA.md not found. Run this script from the zero-backend-architect folder."
  }
}

$Block = ([IO.File]::ReadAllText((Join-Path $Root '.architect\adapters\entrypoint.md'))).Trim()

$Stages = @(
  @{ Slug = 'architect-discovery'; File = '01-architect-discovery.md'; Desc = 'Stage 1: Interactive discovery, framework comparison, and stack lock-in (no code yet)' },
  @{ Slug = 'architect-adr';       File = '02-generate-adr.md';        Desc = 'Stage 2: Generate PRD, ADR-001, ADR-002, and the Mermaid data-flow diagram' },
  @{ Slug = 'architect-scaffold';  File = '03-scaffold-app.md';        Desc = 'Stage 3: Scaffold the modular zero-backend app with typed Worker message passing' },
  @{ Slug = 'architect-audit';     File = '04-audit-zero-backend.md';  Desc = 'Stage 4: Audit for server dependencies, main-thread blocking, missing CSP, and bundle bloat' }
)

function Write-Utf8([string]$Path, [string]$Text) {
  $dir = Split-Path -Parent $Path
  if ($dir -and -not (Test-Path $dir)) { New-Item -ItemType Directory -Force $dir | Out-Null }
  [IO.File]::WriteAllText($Path, $Text, $Utf8)
}

function Say([string]$Status, [string]$Rel) { Write-Host ("  {0,-9} {1}" -f $Status, $Rel) }

# Dedicated file that belongs to this package: (re)written on every run.
function Set-Owned([string]$Rel, [string]$Text) {
  $p = Join-Path $Root $Rel
  $existed = Test-Path $p
  Write-Utf8 $p $Text
  Say ($(if ($existed) { 'updated' } else { 'created' })) $Rel
}

# Shared file the user may own: create it, or append our block once.
function Set-Block([string]$Rel) {
  $p = Join-Path $Root $Rel
  if (Test-Path $p -PathType Leaf) {
    $current = [IO.File]::ReadAllText($p)
    if ($current.Contains($Marker)) { Say 'ok' "$Rel (already configured)"; return }
    Write-Utf8 $p ($current.TrimEnd() + "`n`n" + $Block + "`n")
    Say 'appended' $Rel
  } else {
    Write-Utf8 $p ($Block + "`n")
    Say 'created' $Rel
  }
}

function Command-Body([hashtable]$S) {
  "Act as the Zero-Backend Architect. Read ``.architect/CORE_PERSONA.md`` completely, then read and execute ``.architect/workflows/$($S.File)`` exactly. Follow every gate and rule in those files."
}

function Install-Commands([string]$Dir, [string]$Frontmatter) {
  foreach ($s in $Stages) {
    $fm = ''
    if ($Frontmatter -eq 'desc') { $fm = "---`ndescription: `"$($s.Desc)`"`n---`n" }
    if ($Frontmatter -eq 'copilot') { $fm = "---`ndescription: `"$($s.Desc)`"`nagent: agent`n---`n" }
    Set-Owned "$Dir/$($s.Slug).md" ($fm + (Command-Body $s) + "`n")
  }
}

function Install-Copilot {
  Write-Host 'VS Code GitHub Copilot'
  Set-Block '.github/copilot-instructions.md'
  Set-Block 'AGENTS.md'
  foreach ($s in $Stages) {
    $body = "---`ndescription: `"$($s.Desc)`"`nagent: agent`n---`n" + (Command-Body $s) + "`n"
    Set-Owned ".github/prompts/$($s.Slug).prompt.md" $body
  }
  Write-Host '  tip: enable the VS Code setting "chat.useAgentsMdFile" if AGENTS.md is not picked up.'
}

function Install-Cline {
  Write-Host 'Cline (VS Code)'
  if (Test-Path (Join-Path $Root '.clinerules') -PathType Leaf) {
    Write-Host '  skipped   .clinerules is a single file; add the block from .architect/adapters/entrypoint.md manually.'
    return
  }
  Set-Owned '.clinerules/00-zero-backend-architect.md' ($Block + "`n")
  Install-Commands '.clinerules/workflows' 'none'
  Set-Block 'AGENTS.md'
}

function Install-Roo {
  Write-Host 'Roo Code (VS Code)'
  $modes = Join-Path $Root '.roomodes'
  $src = Join-Path $Root '.architect\adapters\roomodes.json'
  if (Test-Path $modes) {
    if (([IO.File]::ReadAllText($modes)).Contains('zero-backend-architect')) { Say 'ok' '.roomodes (mode already present)' }
    else { Write-Host '  skipped   .roomodes exists; merge the mode from .architect/adapters/roomodes.json manually.' }
  } else {
    Write-Utf8 $modes ([IO.File]::ReadAllText($src))
    Say 'created' '.roomodes'
  }
  Set-Owned '.roo/rules-zero-backend-architect/01-zero-backend-architect.md' ($Block + "`n")
  Install-Commands '.roo/commands' 'desc'
  Set-Block 'AGENTS.md'
}

function Install-Claude {
  Write-Host 'Claude Code (VS Code extension / CLI)'
  Set-Block 'CLAUDE.md'
  Install-Commands '.claude/commands' 'desc'
}

function Install-Cursor {
  Write-Host 'Cursor'
  $mdc = "---`ndescription: Zero-Backend Architect: client-side-only web app architecture workflow`nalwaysApply: true`n---`n" + $Block + "`n"
  Set-Owned '.cursor/rules/architect.mdc' $mdc
  Install-Commands '.cursor/commands' 'none'
  Set-Block 'AGENTS.md'
}

function Install-Windsurf {
  Write-Host 'Windsurf'
  Set-Block '.windsurfrules'
  Install-Commands '.windsurf/workflows' 'desc'
}

$Menu = [ordered]@{
  '1' = @{ Name = 'copilot';  Label = 'VS Code GitHub Copilot (copilot-instructions + /prompts)'; Run = { Install-Copilot } }
  '2' = @{ Name = 'cline';    Label = 'Cline (.clinerules)';                                       Run = { Install-Cline } }
  '3' = @{ Name = 'roo';      Label = 'Roo Code (.roomodes custom mode)';                          Run = { Install-Roo } }
  '4' = @{ Name = 'claude';   Label = 'Claude Code (CLAUDE.md + .claude/commands)';                Run = { Install-Claude } }
  '5' = @{ Name = 'cursor';   Label = 'Cursor (.cursor/rules/architect.mdc)';                      Run = { Install-Cursor } }
  '6' = @{ Name = 'windsurf'; Label = 'Windsurf (.windsurfrules)';                                 Run = { Install-Windsurf } }
}

$selected = @()
if ($Tool) {
  $names = $Tool | ForEach-Object { $_ -split ',' } | ForEach-Object { $_.Trim().ToLower() } | Where-Object { $_ }
  if ($names -contains 'all') { $selected = @($Menu.Keys) }
  else {
    foreach ($n in $names) {
      $key = $Menu.Keys | Where-Object { $Menu[$_].Name -eq $n }
      if (-not $key) { throw "Unknown tool '$n'. Valid: copilot, cline, roo, claude, cursor, windsurf, all" }
      $selected += $key
    }
  }
} else {
  Write-Host ''
  Write-Host 'Zero-Backend Architect installer'
  Write-Host 'Which AI tool(s) do you use? (comma-separated, e.g. 1,4)'
  foreach ($k in $Menu.Keys) { Write-Host ("  [{0}] {1}" -f $k, $Menu[$k].Label) }
  Write-Host '  [7] All of the above'
  $answer = Read-Host 'Choice'
  foreach ($c in ($answer -split '[,\s]+' | Where-Object { $_ })) {
    if ($c -eq '7') { $selected = @($Menu.Keys); break }
    if (-not $Menu.Contains($c)) { throw "Invalid choice '$c'." }
    $selected += $c
  }
  if (-not $selected) { throw 'Nothing selected.' }
}

Write-Host ''
foreach ($k in ($selected | Select-Object -Unique)) { & $Menu[$k].Run }

Write-Host ''
Write-Host 'Done. Open this folder in your editor and type /architect-discovery'
Write-Host '(or say: "Let''s start architectural discovery") in the AI chat.'
