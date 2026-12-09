# Claude Share Tracker

**Daily, 1 minute:** run `node track.mjs --push`. Your tracker page on GitHub Pages updates within a minute or two.

The page shows a bar: how much of **your share** of a Claude plan's weekly limit you used this week.
Live example: https://pouri96.github.io/claude-share-tracker/

---

## Who this is for

- **One person, one machine.** You use Claude Code on your own computer, and only the account you track is logged in there.
- **You want to stay at a share** of the weekly limit, for example 50 %.
- **You track only your own usage.** Nothing from anyone else is needed.

## Use it yourself (about 10 minutes, once)

1. **Fork** this repo on GitHub.
2. **Turn on GitHub Pages:** your fork → Settings → Pages → Source: *Deploy from a branch* → `main`, `/ (root)` → Save.
3. **Clone your fork** and open a terminal in it. Check Node with `node -v` (18 or newer).
4. **Edit `config.json`:**
   - `weekReset`: any past time your weekly limit reset, with your UTC offset, for example `"2026-12-04T07:00:00+01:00"`. Claude Code's `/usage` shows the reset day and time.
   - `weeklyLimitUsd`: your plan's full weekly limit in API-equivalent dollars (see below).
   - `share`: your part, `0.5` for half.
5. **Clear the example data:** delete `data/blocks.csv` and `data/daily.csv`.
6. **Run** `node track.mjs --push`. The first run fetches `ccusage`, about 30 seconds.
7. **Open** `https://<your-user>.github.io/claude-share-tracker/`. Share that link with whoever should see your bar.

**Change the reset time later?** Open the page → **Weekly limit** → set the date and time → **Save**. The week counts from that reset at once, in your browser. To make it the default for everyone, press **Copy for config.json**, paste it into `config.json` and push.

## Every day

1. `node track.mjs --push`

Missed days are filled in by the next run. A block reported twice is never counted twice.

## What the numbers mean

| Term | Meaning |
|---|---|
| Cost ($) | What the same tokens would cost on Anthropic's pay-per-use API. **Not** what you pay. A yardstick for usage. |
| Weekly limit | The plan's full weekly limit in those same dollars. Anthropic does not publish it, so it is an estimate. |
| My share | `share` × the weekly limit. The bar is amber at 80 % of it and red at 100 %. |
| Week | Starts at `weekReset`, lasts 7 days, repeats by itself. A 5-hour usage block counts, whole, at its start time. |
| Week at this pace | This week's cost so far, divided by the days elapsed, times 7. |

## How to estimate your weekly limit

Run out of your weekly limit once while you are the only user. The week's cost on the page at that moment is the limit.

Measured on **Max (5x)**, in two separate weeks:

| Week (Fri 07:00 reset) | Cost when the limit ran out |
|---|---|
| 20 Nov 2026 | $1,141 |
| 4 Dec 2026 | $1,115 |

- **Max (5x):** about **$1,130 per week** for this person's mix of models.
- **Ultra (20x):** this repo uses **$4,000 per week**, an estimate before measuring.
- **Where it fails:** a second account logged in on the same machine mixes into the logs (one such week showed $2,901). Track one account per machine.
- Your number depends on your models. Heavy Opus or Fable use changes how far a dollar goes.

## What is not counted

- claude.ai web chats.
- Claude Code on any other machine (run the script there too, into its own fork).

## Files

| File | What it does |
|---|---|
| `index.html` | The tracker page. Reads `config.json` and `data/blocks.csv`, no build step, no libraries. |
| `track.mjs` | Reads your Claude Code logs with [ccusage](https://github.com/ryoppippi/ccusage), prints this week in the terminal, updates `data/`. `--push` commits and pushes `data/`. `--line` prints a paste line for a Claude artifact copy. |
| `config.json` | `weekReset`, `weeklyLimitUsd`, `share`, and `ccusageVersion` (pinned to 19: ccusage 20.0.x has a monthly aggregation bug, issue 1097). |
| `data/blocks.csv` | One row per 5-hour block (columns below). |
| `data/daily.csv` | Cost per day. |

### Columns of `data/blocks.csv` (also the table on the page)

| Column | Meaning |
|---|---|
| `start`, `end` | When the 5-hour block started, and the last message in it (UTC). |
| `cost` | API-equivalent dollars for the block. |
| `input`, `output` | New input tokens sent, and tokens Claude wrote. |
| `cacheWrite`, `cacheRead` | Tokens written to the prompt cache, and tokens read back from it. Cache read is the conversation resent each turn, usually most of the total. |
| `total` | All four token counts added. |
| `models` | The models used in the block. |

## Privacy

A public fork publishes your usage: times, costs, token counts and models. It holds no prompts, code or file names. Make the fork private if that is too much (GitHub Pages on a private repo needs a paid GitHub plan).

## Note

This tracks usage. It does not decide who may use an account. Check Anthropic's current terms before sharing one.

## Licence

MIT, see `LICENSE`. Uses [ccusage](https://github.com/ryoppippi/ccusage) (MIT) through `npx`.
