# CLAUDE.md

The current game facts, their sources and the steps for updating them are in AGENTS.md:

@AGENTS.md

Notes for Claude Code working in this repo. Private deploy details (server address, key path) are in `CLAUDE.local.md`, which stays on Carson's PC and out of git. If it's missing, ask before deploying.

## What this is

A Discord bot for **&lt;peon&gt;**, a small Alliance RP-PvP guild of friends on **World of Warcraft: Forever**. It runs raid sign-ups, the guild roster, raid prep (guides, consumables, mats), crafting orders, a guild bank wishlist, and `#raid-reports` recaps built from Warcraft Logs. It runs 24/7 on a small Ubuntu server and the guild uses it every raid night, so a broken deploy breaks someone's evening.

Carson owns it. He likes short, casual answers, wants you to make the call rather than ask lots of questions, and likes a bit of technical jargon with an explanation of what you did and why.

## Stack and layout

- Node 22.13+, CommonJS, discord.js 14, SQLite through the built-in `node:sqlite` (wrapped in `src/db.js`), chrono-node for typed times, Luxon for time zones.
- `src/config.js` holds everything guild-specific: raids, role caps, classes, emojis, crafting desks, channels, report settings.
- Game data: `src/raidinfo.js` (raid guides), `src/consumes.js` (consumable lists and stacking rules), `src/mats.js` (recipes and where to farm), `src/quests.js`.
- `src/handlers/` has one file per command group and button family. `src/view.js` draws the raid cards. `src/scheduler.js` is the once-a-minute timer.
- `src/wcl.js` reads the Warcraft Logs API and crunches numbers. `src/reports.js` posts the recaps and the weekly report.
- `docs/GUIDE.md` covers every feature in detail. Update it when behavior changes.

## Use Graphify first

The repo is indexed in Graphify as `CarsonHill27/peon-raidbot`. If the Graphify tools aren't connected, add them once from this folder and sign in when it asks:

```
claude mcp add --transport http --scope project graphify "https://api.graphify.com/mcp?repo=CarsonHill27/peon-raidbot"
```

Use it before grepping for anything structural:

- Where something is defined: `graphify_find`, then `graphify_node` to read it.
- How a behavior works: `query_graph` with a full-sentence question.
- Who calls a function, and what a change touches: `graphify_callers`, `graphify_impact`.
- Which tests cover it: `graphify_tests_for`.
- Duplicated or unused code before a cleanup: `graphify_patterns` with `mode: findings`.

Results carry a `commitSha`. If it matches `git rev-parse HEAD`, trust the answer. If not, read the current files for anything changed since. Use plain text search for string literals and config values.

## Writing: humanizer on everything people read

Any text a person reads goes through the **humanizer** skill before it ships: bot replies, button labels, embeds, slash-command descriptions, DMs, `README.md`, `docs/GUIDE.md`, the GitHub description. If the skill isn't available, follow its main rules by hand:

- Don't glue sentences together with em-dashes. Use a period, comma, colon or parentheses. A dash is fine as a label ("`/roster` — everyone's mains", "**Boss** — what to do").
- No hype or stock AI words (seamless, robust, delve, elevate, game-changer). No "not just X, but Y". No closing one-liners that repeat the point.
- Say the specific thing: numbers, names, what to press.
- Cards use `·` between facts.

## The guild's voice

The bot talks like a guildie, not a product. Short, casual, a little cheeky, never corporate. Examples of the tone it already has:

- The roster's thank-you line to Logan: "He asked for this line to be bigger. It will not be bigger."
- Award names like "Floor Inspector", "Public Enemy #1" and "Flask? What Flask?"
- "Something broke on my end. Try again in a sec."

Keep jokes light and aimed at the game, never mean to a person. Plain words over jargon in anything players see.

## Rules the guild cares about

- **Few pings.** One reminder 15 minutes before a raid, pinging the temporary sign-up role. No DM reminders. Mentions inside embeds don't ping, so prefer them for names.
- **Names stay as people set them.** Never change anyone's Discord nickname.
- **Reports are guild-only.** "Ours" means in the in-game guild (Warcraft Logs' roster) or on the bot's roster. Pugs stay out of every personal stat and award. A log that's mostly pugs gets no recap.
- **Game facts must be current.** WoW: Forever changes with weekly hotfixes. Before changing raid, consumable or recipe info, check Wowhead's Forever pages and the official hotfix notes, and update the guide's "updated" date. Don't guess numbers.
- Only admins can run channel, voice and setup work. Officers can run raids.

## Discord limits that have bitten us

- Embed field values max out at 1024 characters, and the whole embed at 6000. Menus take at most 25 options, rows hold at most 5 buttons, and command descriptions max out at 100 characters.
- Inline fields sit three to a row on desktop and stack on mobile.
- `-#` small text doesn't render inside embed fields.
- After changing anything in `src/commands.js`, run `npm run deploy` (or `src/deploy-commands.js` on the server) or Discord won't show it.

## Tests

`npm test` runs 10 offline suites against a fake Discord (`test/fake.js`). It has threads, forums, roles and members. Run it before every commit. New features get tests. If you change user-facing wording, update the assertions that quote it. Date-dependent tests must compute dates relative to now (a hard-coded "12/20" broke once).

## Secrets and safety

- The bot token and Warcraft Logs keys live only in `.env` (git-ignored, mode 600 on the server). Never print them, log them, commit them or type them into anything. If a secret is needed somewhere, have Carson save it to a file and move it from there.
- The repo is public. Don't commit server addresses, local paths or anyone's private info.
- Back up the database before any deploy that touches data. Stop the bot before a one-off script writes to the database or logs into Discord.
- Never run `start.bat` with the live token while the server copy is up. Two copies fight over every button press.

## Commits

Small, focused commits with a message that says what changed and why. Push to `main` only when tests pass, then deploy (see `CLAUDE.local.md`).
