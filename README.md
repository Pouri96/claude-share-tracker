# claude-share-tracker

Two people share one Claude account and each wants to stay at 50 % of the weekly limit.
Each person tracks their own usage. Nobody needs the other's data.

The weekly limit is not published in dollars, so the cap is estimated from two numbers you can see alone:

- your own cost this week, from [ccusage](https://github.com/ryoppippi/ccusage) (API-equivalent dollars), and
- the account's percentage used, from `/usage` in Claude Code (it includes both of you).

Every reading gives `cap >= your_cost / (account_percent / 100)`, because the other person's use can only raise the cap.
The largest such value is kept. It is exact when the other person was idle and never too high,
so your half-share stops you a little early, never late.

## Use

1. Edit `config.json`: `who` (your name), `weekReset` (when your weekly limit last reset, local time, from `/usage`, for example `"2026-12-07T10:00"`).
2. Read the account percentage in `/usage`, then run:

   ```
   node track.mjs 37
   ```

   It prints your cost since the reset, the cap estimate, and how much of your share is left, and appends a line to `data/readings.csv`.
   `node track.mjs` without a number only shows the status from the saved readings.
3. Enter the printed numbers on the tracker page (the shared dashboard) so both of you see them.
4. Commit `data/readings.csv` if you want a backup. Keep the repo private.

Needs Node 18+. `ccusage` is fetched by `npx` and pinned to version 19, because 20.0.x has a monthly aggregation bug
(ccusage issue 1097). The script uses `blocks --json`, which reads only the logs on this machine.

## Limits

- Cost is a stand-in for the real limit, so expect an error of roughly 10 to 20 %.
- claude.ai web chats count in the account percentage but not in ccusage. Claude Code on another machine is missed unless you run the script there.
- A 5-hour block that straddles the weekly reset is counted for its share after the reset.
- Some plans have separate weekly caps per model. Then calibrate per model.
- This tracks usage. It does not change who may use the account. Check Anthropic's current terms on sharing an account.
