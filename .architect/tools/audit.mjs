#!/usr/bin/env node
// Zero-Backend deterministic audit. Dependency-free (Node 18+).
// Usage: node .architect/tools/audit.mjs [--root <dir>] [--budget-kb <n>] [--json]
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, extname, sep } from 'node:path';
import { gzipSync } from 'node:zlib';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const ROOT = opt('--root', process.cwd());
const BUDGET_KB = Number(opt('--budget-kb', '170'));
const AS_JSON = args.includes('--json');

const findings = [];
const add = (severity, area, message, where = '', fix = '') =>
  findings.push({ severity, area, message, where, fix });

const BANNED_DEPS = [
  /^express$/, /^fastify$/, /^koa$/, /^@hapi\//, /^@nestjs\//, /^restify$/, /^json-server$/,
  /^firebase$/, /^firebase-admin$/, /^@supabase\//, /^mongoose$/, /^mongodb$/, /^pg$/, /^mysql2?$/,
  /^prisma$/, /^@prisma\/client$/, /^sequelize$/, /^typeorm$/, /^@planetscale\//, /^@neondatabase\//,
  /^appwrite$/, /^aws-sdk$/, /^@aws-sdk\//, /^@azure\//, /^@google-cloud\//,
  /^openai$/, /^@anthropic-ai\/sdk$/, /^@google\/generative-ai$/, /^stripe$/, /^twilio$/, /^@sendgrid\//,
  /^socket\.io$/, /^@remix-run\/node$/, /^@sveltejs\/adapter-node$/, /^@astrojs\/node$/,
  /^@astrojs\/(vercel|netlify|cloudflare)$/,
];
const WARN_DEPS = [/^lodash$/, /^moment$/, /^core-js$/, /^whatwg-fetch$/, /^axios$/, /^crypto-js$/, /^uuid$/, /^file-saver$/];
const SERVER_DIRS = ['server', 'api', 'functions', 'netlify/functions', 'pages/api', 'app/api', 'src/pages/api'];
const SERVER_FILES = ['Dockerfile', 'docker-compose.yml', 'serverless.yml', 'Procfile'];
const SKIP_DIRS = new Set(['node_modules', 'dist', 'build', '.git', '.architect', '.next', '.astro', 'coverage', '.svelte-kit']);
const SRC_EXT = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.svelte', '.vue', '.astro', '.html']);

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}
const rel = (p) => relative(ROOT, p).split(sep).join('/');
const lineOf = (text, index) => text.slice(0, index).split('\n').length;

// 1. package.json dependencies
const pkgPath = join(ROOT, 'package.json');
let pkg = null;
if (existsSync(pkgPath)) {
  try {
    pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
  } catch {
    add('FAIL', 'Server dependencies', 'package.json is not valid JSON', 'package.json');
  }
}
if (pkg) {
  const all = { ...pkg.dependencies, ...pkg.devDependencies, ...pkg.optionalDependencies };
  for (const name of Object.keys(all)) {
    if (BANNED_DEPS.some((re) => re.test(name))) {
      add('FAIL', 'Server dependencies', `Banned dependency "${name}"`, 'package.json',
        'Remove it or record an explicit OVERRIDE in ADR-001. See knowledge/zero-backend-guardrails.md');
    } else if (name === 'next' || name === 'nuxt' || name === '@sveltejs/kit') {
      add('WARN', 'Server dependencies', `"${name}" can run server code; make sure it is configured for static export only`, 'package.json',
        'Use static export (output: "export" / ssr: false / adapter-static) or switch to Vite or Astro static.');
    } else if (WARN_DEPS.some((re) => re.test(name))) {
      add('WARN', 'Bundle size', `"${name}" often has a native replacement`, 'package.json',
        'See the Native API first table in guardrails.');
    }
  }
} else if (!existsSync(join(ROOT, 'src'))) {
  add('INFO', 'General', 'No package.json or src/ found; nothing to audit yet', '', 'Run Stage 3 first.');
}

// 2. Server directories and files
for (const d of SERVER_DIRS) {
  if (existsSync(join(ROOT, d)) && statSync(join(ROOT, d)).isDirectory()) {
    add('FAIL', 'Server dependencies', `Server-style directory "${d}/" exists`, d, 'Remove it or move logic into src/core + a Web Worker.');
  }
}
for (const f of SERVER_FILES) {
  if (existsSync(join(ROOT, f))) add('FAIL', 'Server dependencies', `${f} found`, f, 'Zero-backend apps ship static files only.');
}

// 3. Source scan
const files = walk(ROOT).filter((f) => SRC_EXT.has(extname(f)));
const isWorkerFile = (f) => /\.worker\.[jt]s$/.test(f) || rel(f).includes('src/workers/');
const hasSrc = files.some((f) => rel(f).startsWith('src/'));
const rules = [
  { re: /fetch\(\s*[`'"]\/api\b/g, sev: 'FAIL', area: 'Server dependencies', msg: 'fetch() to a relative /api endpoint', fix: 'Replace with local logic (src/core) or a Web Worker.' },
  { re: /\b(sk-[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{30,}|AKIA[0-9A-Z]{16})\b/g, sev: 'FAIL', area: 'Server dependencies', msg: 'Possible API key/secret in source', fix: 'Remove it. Anything in the bundle is public.' },
  { re: /\beval\s*\(|new\s+Function\s*\(/g, sev: 'FAIL', area: 'CSP & headers', msg: 'eval / new Function', fix: 'Remove; it requires unsafe-eval in CSP.' },
  { re: /document\.write\s*\(/g, sev: 'WARN', area: 'CSP & headers', msg: 'document.write', fix: 'Use DOM APIs.' },
  { re: /\.(innerHTML|outerHTML)\s*=|insertAdjacentHTML\s*\(/g, sev: 'WARN', area: 'CSP & headers', msg: 'HTML injection sink; confirm data is trusted or sanitized', fix: 'Use textContent or sanitize.' },
  { re: /XMLHttpRequest[\s\S]{0,200}?\.open\(\s*['"][A-Z]+['"]\s*,[^,]+,\s*false/g, sev: 'FAIL', area: 'Main-thread blocking', msg: 'Synchronous XMLHttpRequest', fix: 'Use fetch.' },
  { re: /\bwhile\s*\(\s*(true|1)\s*\)/g, sev: 'WARN', area: 'Main-thread blocking', msg: 'while(true) loop; must not run on the main thread', fix: 'Move to a Web Worker or chunk the work.', mainOnly: true },
  { re: /\bfor\s*\(\s*;\s*;\s*\)/g, sev: 'WARN', area: 'Main-thread blocking', msg: 'Infinite for(;;) loop on main thread', fix: 'Move to a Web Worker.', mainOnly: true },
  { re: /\blocalStorage\.setItem\s*\(/g, sev: 'INFO', area: 'Storage & offline', msg: 'localStorage write; keep to small settings, use IndexedDB for data', fix: '' },
  { re: /new\s+WebSocket\s*\(\s*[`'"]wss?:\/\/(localhost|127\.0\.0\.1)/g, sev: 'FAIL', area: 'Server dependencies', msg: 'WebSocket to a local server', fix: 'Zero-backend apps cannot rely on a server.' },
];
const loopHeavy = /\bfor\s*\([^)]*;\s*\w+\s*<\s*(\d[\d_]{5,}|1e[6-9])\b/g;
const externalUrl = /<(script|link)\b[^>]*\b(src|href)\s*=\s*["'](https?:)?\/\/[^"']+["'][^>]*>/gi;

for (const f of files) {
  const text = readFileSync(f, 'utf8');
  const worker = isWorkerFile(f);
  for (const r of rules) {
    if (r.mainOnly && worker) continue;
    r.re.lastIndex = 0;
    let m;
    while ((m = r.re.exec(text))) {
      add(r.sev, r.area, r.msg, `${rel(f)}:${lineOf(text, m.index)}`, r.fix);
    }
  }
  if (!worker) {
    loopHeavy.lastIndex = 0;
    let m;
    while ((m = loopHeavy.exec(text))) {
      add('WARN', 'Main-thread blocking', 'Loop with a huge iteration count outside a worker', `${rel(f)}:${lineOf(text, m.index)}`, 'Move to a Web Worker.');
    }
  }
  if (extname(f) === '.html') {
    externalUrl.lastIndex = 0;
    let m;
    while ((m = externalUrl.exec(text))) {
      const hasSri = /\bintegrity\s*=/.test(m[0]);
      if (/rel\s*=\s*["']?(preconnect|dns-prefetch)/i.test(m[0])) continue;
      add('WARN', 'CSP & headers', `External ${m[1]} from a CDN${hasSri ? '' : ' without SRI'}; breaks offline and adds supply-chain risk`, `${rel(f)}:${lineOf(text, m.index)}`, 'Self-host it, or add integrity + crossorigin.');
    }
  }
}

// 4. CSP presence
const htmlFiles = [join(ROOT, 'index.html'), join(ROOT, 'public', 'index.html')].filter(existsSync);
const headerFiles = [join(ROOT, 'public', '_headers'), join(ROOT, '_headers'), join(ROOT, 'netlify.toml'), join(ROOT, 'vercel.json')].filter(existsSync);
let cspText = '';
for (const f of [...htmlFiles, ...headerFiles]) {
  const t = readFileSync(f, 'utf8');
  if (/content-security-policy/i.test(t)) cspText += `\n${t}`;
}
if (hasSrc || pkg) {
  if (!cspText) {
    add('FAIL', 'CSP & headers', 'No Content-Security-Policy found (index.html meta or _headers)', 'index.html',
      'Add the baseline CSP from knowledge/security-and-csp.md.');
  } else {
    if (/script-src[^;"]*'unsafe-eval'/i.test(cspText) || /default-src[^;"]*'unsafe-eval'/i.test(cspText)) {
      add('FAIL', 'CSP & headers', "CSP allows 'unsafe-eval'", 'CSP', "Remove it; use 'wasm-unsafe-eval' if WASM is needed.");
    }
    if (/script-src[^;"]*'unsafe-inline'/i.test(cspText)) {
      add('FAIL', 'CSP & headers', "CSP allows script 'unsafe-inline'", 'CSP', 'Move inline scripts to files or use hashes.');
    }
    if (/style-src[^;"]*'unsafe-inline'/i.test(cspText)) {
      add('INFO', 'CSP & headers', "style-src has 'unsafe-inline' (common with frameworks)", 'CSP', 'Use hashes/nonces if feasible.');
    }
    if (/(default|script|connect)-src[^;"]*\s\*(\s|;|"|$)/i.test(cspText)) {
      add('WARN', 'CSP & headers', 'CSP uses a wildcard source', 'CSP', "Prefer 'self' and explicit origins.");
    }
    if (!/object-src\s+'none'/i.test(cspText) && !/default-src\s+'none'/i.test(cspText)) {
      add('WARN', 'CSP & headers', "CSP missing object-src 'none'", 'CSP', "Add object-src 'none'.");
    }
  }
  const headersText = headerFiles.map((f) => readFileSync(f, 'utf8')).join('\n');
  if (!/x-content-type-options/i.test(headersText)) {
    add('INFO', 'CSP & headers', 'No X-Content-Type-Options header configured (public/_headers)', 'public/_headers', 'See knowledge/security-and-csp.md.');
  }
}

// 5. Bundle size
let bundle = null;
const distDir = join(ROOT, 'dist');
if (existsSync(distDir)) {
  const js = walk2(distDir).filter((f) => ['.js', '.mjs'].includes(extname(f)) && !/(^|[\\/])sw\.js$/.test(f));
  let gz = 0;
  const rows = [];
  for (const f of js) {
    const size = gzipSync(readFileSync(f)).length;
    gz += size;
    rows.push({ file: relative(distDir, f).split(sep).join('/'), gzKB: +(size / 1024).toFixed(1) });
  }
  rows.sort((a, b) => b.gzKB - a.gzKB);
  bundle = { totalGzKB: +(gz / 1024).toFixed(1), budgetKB: BUDGET_KB, largest: rows.slice(0, 5) };
  if (gz / 1024 > BUDGET_KB) {
    add('FAIL', 'Bundle size', `Total gzipped JS ${bundle.totalGzKB} KB exceeds budget ${BUDGET_KB} KB`, 'dist/',
      'Code-split, drop heavy deps, replace with native APIs. Largest: ' + rows.slice(0, 3).map((r) => `${r.file} (${r.gzKB} KB)`).join(', '));
  } else if (gz / 1024 > BUDGET_KB * 0.8) {
    add('WARN', 'Bundle size', `Gzipped JS ${bundle.totalGzKB} KB is above 80% of budget ${BUDGET_KB} KB`, 'dist/');
  }
} else if (pkg) {
  add('INFO', 'Bundle size', 'dist/ not found; run the build to check the bundle budget', 'dist/', 'npm run build');
}

function walk2(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk2(full, out);
    else out.push(full);
  }
  return out;
}

// Report
const order = { FAIL: 0, WARN: 1, INFO: 2 };
findings.sort((a, b) => order[a.severity] - order[b.severity]);
const fails = findings.filter((f) => f.severity === 'FAIL').length;
const warns = findings.filter((f) => f.severity === 'WARN').length;
const verdict = fails ? 'FAIL' : warns ? 'PASS WITH WARNINGS' : 'PASS';

if (AS_JSON) {
  console.log(JSON.stringify({ verdict, fails, warns, bundle, findings }, null, 2));
} else {
  console.log(`Zero-Backend Audit: ${verdict} (${fails} FAIL, ${warns} WARN)`);
  if (bundle) console.log(`Bundle: ${bundle.totalGzKB} KB gzipped JS (budget ${bundle.budgetKB} KB)`);
  for (const f of findings) {
    console.log(`\n[${f.severity}] ${f.area}: ${f.message}`);
    if (f.where) console.log(`  where: ${f.where}`);
    if (f.fix) console.log(`  fix:   ${f.fix}`);
  }
  if (!findings.length) console.log('\nNo findings.');
}
process.exit(fails ? 1 : 0);
