#!/usr/bin/env node
// Your own Claude Code consumption on this machine, per day, with a projection
// of your weekly total at your current pace.
//
//   node track.mjs           show this week in the terminal, update data/*.csv
//   node track.mjs --push    same, then commit and push data/*.csv (GitHub Pages tracker)
//   node track.mjs --line    same, then print the paste line for a Claude artifact copy
//
// Each run also saves the daily totals to data/daily.csv, so a history builds up.
// Needs Node 18+ and network access once (npx fetches ccusage).
// ccusage: https://github.com/ryoppippi/ccusage (MIT), `blocks --json`.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const CSV = join(here, 'data', 'daily.csv');
const cfg = JSON.parse(readFileSync(join(here, 'config.json'), 'utf8'));
const DAY = 24 * 3600 * 1000;
const WEEK = 7 * DAY;
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const usd = (x) => `$${x.toFixed(2)}`;

// Week start: the reset time in config.json if set, else Monday 00:00 local.
const now = new Date();
let weekStart;
const reset = cfg.weekReset ? new Date(cfg.weekReset) : null;
if (reset && !Number.isNaN(reset.getTime()) && reset <= now) {
  weekStart = new Date(reset.getTime() + Math.floor((now - reset) / WEEK) * WEEK);
} else {
  weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
}

// Fetch 30 days so the history file fills in, not only this week.
const since = new Date(now.getTime() - 30 * DAY);
const version = String(cfg.ccusageVersion ?? '19');
if (!/^[0-9a-z.-]+$/.test(version)) { console.error('Bad ccusageVersion in config.json.'); process.exit(1); }
const npxArgs = ['npx', '-y', `ccusage@${version}`, 'blocks', '--json', '--since', ymd(since).replaceAll('-', '')];
const [cmd, args] = process.platform === 'win32' ? ['cmd.exe', ['/d', '/s', '/c', ...npxArgs]] : [npxArgs[0], npxArgs.slice(1)];
const blocks = JSON.parse(execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })).blocks ?? [];

// Cost per local day and this week's total. A 5-hour block counts, whole, at its start time.
const daily = new Map();
let week = 0;
for (const b of blocks) {
  if (b.isGap || !b.costUSD) continue;
  const s = new Date(b.startTime);
  daily.set(ymd(s), (daily.get(ymd(s)) ?? 0) + b.costUSD);
  if (s >= weekStart) week += b.costUSD;
}

// Merge into the history file: fresh values replace old ones for the same day.
const hist = new Map();
if (existsSync(CSV)) {
  for (const line of readFileSync(CSV, 'utf8').split(/\r?\n/).slice(1)) {
    const [d, c] = line.split(',');
    if (d && Number.isFinite(Number(c))) hist.set(d, Number(c));
  }
}
for (const [d, c] of daily) hist.set(d, c);
const days = [...hist.keys()].sort();
mkdirSync(dirname(CSV), { recursive: true });
writeFileSync(CSV, 'date,cost\n' + days.map((d) => `${d},${hist.get(d).toFixed(2)}`).join('\n') + '\n');

// One row per 5-hour block with every important ccusage field, merged into data/blocks.csv.
const row = (b) => {
  const t = b.tokenCounts ?? {};
  return {
    start: new Date(b.startTime).toISOString(),
    end: new Date(b.actualEndTime ?? b.endTime).toISOString(),
    cost: Number(b.costUSD.toFixed(4)),
    input: t.inputTokens ?? 0,
    output: t.outputTokens ?? 0,
    cacheWrite: t.cacheCreationInputTokens ?? 0,
    cacheRead: t.cacheReadInputTokens ?? 0,
    total: b.totalTokens ?? 0,
    models: (b.models ?? []).join(' '),
  };
};
const COLS = ['start', 'end', 'cost', 'input', 'output', 'cacheWrite', 'cacheRead', 'total', 'models'];
const BCSV = join(here, 'data', 'blocks.csv');
const byStart = new Map();
if (existsSync(BCSV)) {
  for (const line of readFileSync(BCSV, 'utf8').split(/\r?\n/).slice(1)) {
    const v = line.split(',');
    if (v.length === COLS.length) byStart.set(v[0], line);
  }
}
const rows = blocks.filter((b) => !b.isGap && b.costUSD).map(row);
for (const r of rows) byStart.set(r.start, COLS.map((c) => r[c]).join(','));
writeFileSync(BCSV, COLS.join(',') + '\n' + [...byStart.keys()].sort().map((k) => byStart.get(k)).join('\n') + '\n');

// Report.
console.log(`Week since ${ymd(weekStart)} ${pad(weekStart.getHours())}:${pad(weekStart.getMinutes())}`);
for (let t = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate()); t <= now; t = new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1)) {
  const d = ymd(t);
  console.log(`  ${d}  ${usd(hist.get(d) ?? 0).padStart(10)}`);
}
const elapsed = (now - weekStart) / DAY;
console.log(`This week so far:  ${usd(week)}`);
if (elapsed >= 1) {
  console.log(`Projected week:    ${usd(week / elapsed * 7)} at your pace so far (${usd(week / elapsed)} per day)`);
} else {
  console.log('Projected week:    shown after the first full day of the week');
}
const budget = Number(cfg.myWeeklyBudgetUsd) > 0 ? Number(cfg.myWeeklyBudgetUsd)
  : Number(cfg.weeklyLimitUsd) > 0 ? Number(cfg.weeklyLimitUsd) * (Number(cfg.share) > 0 ? Number(cfg.share) : 0.5) : 0;
if (budget > 0) {
  console.log(`Your share:        ${usd(budget)}, used ${(100 * week / budget).toFixed(0)} %, left ${usd(Math.max(0, budget - week))}`);
}
console.log('Costs are API-equivalent dollars from ccusage, Claude Code on this machine only.');

// --push: commit the data files and push, so the GitHub Pages tracker updates.
if (process.argv.includes('--push')) {
  const git = (...a) => execFileSync('git', a, { cwd: here, encoding: 'utf8' });
  git('add', 'data/blocks.csv', 'data/daily.csv');
  if (git('diff', '--cached', '--name-only').trim()) {
    git('commit', '-q', '-m', `📊 Usage: report ${now.toISOString().slice(0, 16).replace('T', ' ')} UTC`);
    git('push', '-q');
    console.log('\nPushed. The tracker page shows it within a minute or two.');
  } else {
    console.log('\nNothing new to push.');
  }
}

// One line to paste into a Claude artifact copy of the tracker (optional).
// Pasting again is safe: a block that was already reported is overwritten, not added twice.
if (process.argv.includes('--line')) {
  const recent = rows.filter((r) => now - new Date(r.start) < 8 * DAY);
  console.log('\nPaste this line into the Claude tracker page (Daily report box):\n');
  console.log('claude-usage-v2 ' + JSON.stringify(recent.map((r) => COLS.map((c) => r[c]))));
}
