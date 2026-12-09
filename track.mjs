#!/usr/bin/env node
// Tracks your own Claude Code spend for the current weekly window and estimates
// the account's weekly cap, so you can stop at your half without knowing the
// other person's usage.
//
//   node track.mjs            show your cost this week and the saved cap estimate
//   node track.mjs 37         same, and record "the account shows 37 % used"
//
// Needs Node 18+ and network access once (npx fetches ccusage).
// ccusage: https://github.com/ryoppippi/ccusage (MIT), `blocks --json`.
import { execFileSync } from 'node:child_process';
import { readFileSync, appendFileSync, existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const CSV = join(here, 'data', 'readings.csv');
const cfg = JSON.parse(readFileSync(join(here, 'config.json'), 'utf8'));
const WEEK = 7 * 24 * 3600 * 1000;

const reset = new Date(cfg.weekReset);
if (!cfg.weekReset || Number.isNaN(reset.getTime())) {
  console.error('Set "weekReset" in config.json to the time your weekly limit last reset,\n' +
    'for example "2026-12-07T10:00" (local time). /usage shows "Resets <day> <time>".');
  process.exit(1);
}
const now = new Date();
if (now < reset) { console.error('"weekReset" is in the future.'); process.exit(1); }
const weekStart = new Date(reset.getTime() + Math.floor((now - reset) / WEEK) * WEEK);
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const since = new Date(weekStart.getTime() - 24 * 3600 * 1000);

// ccusage 19 on purpose: 20.0.x has a monthly aggregation bug (ccusage issue 1097).
const version = String(cfg.ccusageVersion ?? '19');
if (!/^[0-9a-z.-]+$/.test(version)) { console.error('Bad ccusageVersion in config.json.'); process.exit(1); }
const npxArgs = ['npx', '-y', `ccusage@${version}`, 'blocks', '--json', '--since', ymd(since).replaceAll('-', '')];
const [cmd, args] = process.platform === 'win32' ? ['cmd.exe', ['/d', '/s', '/c', ...npxArgs]] : [npxArgs[0], npxArgs.slice(1)];
const out = execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const blocks = JSON.parse(out).blocks ?? [];

// A 5-hour block that straddles the reset is counted for its share after the reset.
let cost = 0;
for (const b of blocks) {
  if (b.isGap) continue;
  const s = new Date(b.startTime).getTime();
  const e = new Date(b.endTime).getTime();
  const from = Math.max(s, weekStart.getTime());
  if (e <= from) continue;
  cost += (b.costUSD ?? 0) * Math.min(1, (e - from) / (e - s));
}

const pctArg = process.argv[2];
const pct = pctArg === undefined ? null : Number(pctArg);
if (pct !== null && !(pct > 0 && pct <= 100)) {
  console.error('The account percentage must be a number above 0 and up to 100.');
  process.exit(1);
}

if (!existsSync(CSV)) writeFileSync(CSV, 'at,who,pct,cost,weekStart\n');
const iso = now.toISOString();
const week = ymd(weekStart);
if (pct !== null) appendFileSync(CSV, `${iso},${cfg.who},${pct},${cost.toFixed(2)},${week}\n`);

// Cap estimate: every reading gives cap >= cost / (pct / 100). The largest one is kept.
const rows = readFileSync(CSV, 'utf8').trim().split('\n').slice(1).map((l) => l.split(','));
const bound = Math.max(0, ...rows.map((r) => Number(r[3]) / (Number(r[2]) / 100)).filter(Number.isFinite));
const share = cfg.share ?? 0.5;

console.log(`Week since ${week}: your cost $${cost.toFixed(2)} (API-equivalent, from ccusage)`);
if (bound > 0) {
  const budget = bound * share;
  console.log(`Cap estimate (at least): $${bound.toFixed(0)} per week`);
  console.log(`Your ${Math.round(share * 100)} % budget: $${budget.toFixed(0)}, used ${(100 * cost / budget).toFixed(0)} %, left $${Math.max(0, budget - cost).toFixed(2)}`);
} else {
  console.log('No cap estimate yet. Read the account usage in /usage and run: node track.mjs <percent>');
}
if (pct !== null) {
  console.log(`\nSaved to data/readings.csv. Enter on the page:\n  who ${cfg.who} | account ${pct} % | cost ${cost.toFixed(2)} | week ${week}`);
}
