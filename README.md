# Road to 1000

A personal Rapid training log for 16 weeks beginning December 15, 2026. Open **site/index.html** for immediate use. On a Mac you can also run the following and visit http://localhost:8000/.

```sh
cd site
python3 -m http.server 8000 --bind 127.0.0.1
```

Use a consistent address. Local files, localhost, GitHub Pages and an installed web app may have separate browser storage. Export before moving. File storage behavior varies by browser. Prefer HTTPS for long-term use.

## Daily use

1. In Games enter your public Chess.com handle and select Refresh games. A link ending in `#player=YOUR_HANDLE` prefills the field. Your handle stays out of the repository.
2. Use the learning and puzzle links. Budget 10–15 minutes total for tactics. Choose rated 10+5 on Chess.com. Use a checkbox for the full quantity or Log progress for partial counts, study time, total session time and a manual closing rating. Clearing a checkbox resets its manual count.
3. In Games, open a review and record a lesson for each game. Copy the PGN into ChessDesk or Lichess if needed. A manual review can also be added from Mistake Journal. Use the actual game date. The daily lesson checkbox is a self-report, independent of saved journal text.
4. Open Weekly Plan to check mastery, log reflections and see recommendations. Progress includes the full skill catalog. Resource completion and topic status follow stable IDs. Week 15 reserves 50 personalised puzzles. Suggestions use the last 20 journal entries and fall back to hanging pieces. Changes require your action. Ratings never block advancement.

## Managing your curriculum

The supplied course lives in site/curriculum.js. Weekly schedules are generated as separate snapshots with stable plan and day IDs. Progress is recorded separately by date and skill ID. Changing the default course does not reset saved schedules. Week 1 follows the specified puzzle counts exactly. Subsequent weeks reserve extra matching motifs on focus days and fill remaining daily capacity evenly. Weekly completion averages daily completion, which averages the capped fractions of nonzero goals.

- Edit day adjusts the weekly total. Edit weekly targets redistributes changed activity goals. Changing puzzle totals rebalances the motifs across the week.
- Carry unfinished work puts reminders on the next scheduled day or today for overdue work. Log them against the original day. Repeat inserts a fresh copy. Extend adds a revision day. Skip archives an unused week. Dates with progress are protected from schedule shifts.
- Enter attempted puzzles including successful solves. Accuracy stays blank until attempts cover all solves. Mark one-move blunders in journal entries. Two repeated mistakes or two one-move blunders trigger advice. Known results include manual journal games and imported games matched by URL.

The [Chess.com public API](https://support.chess.com/en/articles/9650547-what-is-the-pubapi-and-how-do-i-use-it) is read-only. The app uses player stats and all available monthly game archives, refreshes the latest two on subsequent imports, retains earlier imports for the same handle, deduplicates by game URL and refreshes on launch after an hour. Refresh manually to retry. Switching handles replaces imported history. All rated standard Rapid controls count. Game dates use local finish time. The chart uses daily closing ratings from games, then stats, then manual overrides, with equally spaced observations since training began. API caching, browser restrictions or outages can delay imports. Manual game, review and lesson counts are daily totals. Each is combined with the automatic count using the maximum. Journal entries count toward reviews and lessons, not rated games.

## Deployment

No package installation, build, server secret or environment variable is needed. The app uses static HTML, CSS and classic JavaScript so it can also open from disk. Node 20+ runs the tests. React and Vite would add a build step with little benefit for these views.

1. Use an empty GitHub repository at [ItezazulHassan/elo](https://github.com/ItezazulHassan/elo). [GitHub Free supports Pages on public repos](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site). A private repo may require a paid plan. Check visibility before publishing.
2. In the repo choose **Settings → Pages → Build and deployment → Source → GitHub Actions**. If unavailable before the initial push, do this afterward and rerun Publish dashboard in Actions.
3. From this folder run `bash publish.sh` with Git authenticated for repository and workflow writes. It tests, initializes main if necessary, checks origin, stages named files, commits and pushes without force. If Git needs an identity, configure user.name and user.email locally. For subsequent changes, commit any newly added files intentionally. Only site/ becomes the Pages artifact. Keep backups outside it.
4. Check Actions for a green deployment, then open [the dashboard](https://itezazulhassan.github.io/elo/). On iPhone open in Safari and use Share → Add to Home Screen. Open online once to cache the shell. External training links, optional sync and game refresh require internet access. Bump cacheName in site/sw.js when changing the offline asset list.

## Personalised plan imports

In Settings download the weekly plan JSON Schema and export a selected plan as an example. Supply both to ChatGPT with the weekly assessment. Ask for one JSON object matching the example, with a new start date, unique IDs, HTTPS links, valid resource references and seven daily entries. Extended schedules support up to 28 days. Keep the four game and analysis resources. Weekly totals derive from daily quantities. Review links before opening them.

Import personalised plan checks the bundled schema, references and dates. Append after the final week or match the exact dates of an unused future week and confirm replacement. Export backup and Restore backup instead move the complete training state. Pairing details are excluded.

## Storage, backups and device transfers

Settings → Export backup downloads a plaintext JSON snapshot including journal text, plans, games and PGNs. Keep it private. Settings → Restore backup validates and replaces local training data after confirmation. Export first. The original chess-tracker.html backup is supported. Earlier puzzle totals stay unclassified and cannot fill specific category quotas. Old lesson flags lack duration and are not converted to minutes. Browser quotas can fill with extensive PGN history. Back up regularly. Other apps on the same web origin can access local storage, so use a trusted origin.

No dashboard account is required. Progress stays in each browser unless you enable sync. To transfer it manually, export a backup to iCloud Drive or AirDrop it to your other device, then use Settings → Restore backup there. Restore replaces the full snapshot. If you trained on both devices, export each first and reapply any missing changes manually.

## Optional Supabase sync without user accounts

For the existing elo project, the database is already provisioned. Skip step 1 and use the values in the local, Git-ignored elo-pairing.txt file for step 2. Keep that file outside site/ and never commit it.

Use a dedicated Supabase project. There is no Supabase Auth, email, password or account creation in the dashboard. The private pairing code grants access to one training snapshot. Protect it like a password.

1. Run `supabase.sql` once in the Supabase SQL Editor. Save the generated pairing code privately. The script provisions one private row and exposes only a code-checked [database function](https://supabase.com/docs/guides/database/functions) for the dashboard. Leave road_private outside the exposed schemas.
2. Export a backup on each device. In Settings → Supabase sync on the device with your progress, enter the project URL, [publishable key](https://supabase.com/docs/guides/api/api-keys) beginning with sb_publishable_, and pairing code. Connect and approve the initial upload. Never paste a secret or service-role key.
3. On the other device, enter the same details and approve loading the cloud copy. Pair the installed iPhone web app separately if needed. Local browser storage remembers these details. They are excluded from exported backups, plan files and the cloud snapshot. Use a trusted browser and origin.
4. Edits save locally first and upload after a short delay. The app checks for changes on launch, every 15 seconds while visible, on return to the foreground and on reconnect. Check the sync status before switching devices or use Sync now. Keep one tab active at a time. If two devices edit the same revision, the second upload stops. Export the unsynced device, Load cloud copy, then reapply missing changes manually. Backups restored on a paired device also sync.
5. Disconnect forgets the local pairing while retaining training data. To revoke a lost code, rerun only the last statement in supabase.sql and reconnect both devices. The code travels by HTTPS and the database stores its hash. Never put the code in Git or a public URL. No project URL or API key is bundled.

Run `node test.cjs` for dependency-free smoke tests using mocked browser storage, network and forms of data. Verify live API access, actual device layout, offline reload, device transfers and the deployed URL separately.

## Browser regression checks

With Playwright and Chromium available locally, run `node ui-test.cjs` from the repository root. Optionally set `CHROMIUM_PATH` to the browser executable and `UI_SCREENSHOTS` to an output directory outside site/. This optional test uses temporary browser profiles, serves only site/ on loopback, blocks external requests and fixes the test date to the first training day. The phone widths emulate touch in Chromium. They do not cover iOS Safari or home-screen installation.
