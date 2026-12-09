# claude-share-tracker

**Daily, 1 minute:** run `node track.mjs`, copy its last line, paste it into the tracker page, press **Save report**.
The bar on the page then shows how much of your 50 % of the weekly limit you used.

---

## Who this is for

- **One person, one machine, one account.** You use Claude Code on your own PC, and only the shared account is logged in there.
- **Two people share the account.** Each one stays at 50 % of the weekly limit.
- **You never need the other person's data.** You track only what your own machine used.

## First-time setup (about 5 minutes)

1. Install Node 18 or newer. Check with `node -v`.
2. Clone this repo and open a terminal in its folder.
3. Run `node track.mjs` once. It fetches `ccusage` the first time, which takes about 30 seconds.
4. Open the tracker page. Under **Weekly limit**, enter when your weekly limit resets (any past reset, for example last Friday 07:00) and the full weekly limit in dollars.
5. Press **Save limit**. The bar now resets by itself every 7 days.

## Every day

1. `node track.mjs`
2. Copy the last line. It starts with `claude-usage-v2`.
3. Paste it into **Daily report** on the page and press **Save report**.

Missed a day? No problem. The line covers the last 8 days, and pasting the same usage twice never counts it twice.

## What the numbers mean

| Term | Meaning |
|---|---|
| Cost ($) | What the same tokens would cost on Anthropic's pay-per-use API. **Not** what you pay. A yardstick for usage. |
| Weekly limit | The account's full weekly limit in those same dollars. Anthropic does not publish it, so it is an estimate. |
| My half | 50 % of the weekly limit. The bar is amber at 80 % of it and red at 100 %. |
| Week | Starts at the reset time, lasts 7 days. Each 5-hour usage block counts, whole, at its start time. |
| Week at this pace | This week's cost so far, divided by the days elapsed, times 7. |

## Where the limit estimate comes from

On **Max (5x)**, two separate weeks ran out of the limit at almost the same cost:

| Week (Fri 07:00 reset) | Cost when the limit ran out |
|---|---|
| 20 Nov 2026 | $1,141 |
| 4 Dec 2026 | $1,115 |

- **Max (5x):** about **$1,130 per week**.
- **Ultra (20x):** the page starts at **$4,000 per week**. Change it on the page once a week on Ultra has run out.
- **Where it fails:** in a week when a second account was used on the same machine, the logs mixed both accounts and showed $2,901. Keep only the shared account logged in on your machine.

## What is not counted

- claude.ai web chats.
- Claude Code on any other machine.
- Usage of another account logged in on this machine (it is mixed in, so avoid it).

## Files

| File | What it does |
|---|---|
| `track.mjs` | Reads your Claude Code logs with [ccusage](https://github.com/ryoppippi/ccusage), prints this week per day, and prints the line for the page. |
| `config.json` | `weekReset` for the terminal summary. `myWeeklyBudgetUsd` (optional) prints your budget in the terminal too. `ccusageVersion` is pinned to 19 (ccusage 20.0.x has a monthly aggregation bug, issue 1097). |
| `data/daily.csv` | Your cost per day, kept up to date on each run. |
| `data/blocks.csv` | One row per 5-hour block with every important ccusage field (table below). |

### Columns of `data/blocks.csv` (also the table on the page)

| Column | Meaning |
|---|---|
| `start`, `end` | When the 5-hour block started, and your last message in it (UTC). |
| `cost` | API-equivalent dollars for the block. |
| `input`, `output` | New input tokens you sent, and tokens Claude wrote. |
| `cacheWrite`, `cacheRead` | Tokens written to the prompt cache, and tokens read back from it. Cache read is your conversation resent each turn, and usually most of the total. |
| `total` | All four token counts added. |
| `models` | The models used in the block. |

The tracker page is private until you share it. People you share it with see the bar. Only people with edit access can report or change the limit.
