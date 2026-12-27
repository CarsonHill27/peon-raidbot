# AGENTS.md

For any coding agent working in this repo. [CLAUDE.md](CLAUDE.md) has the house rules (the guild's voice, writing style, pings, Discord limits, commits) and they apply to every agent, so read both. This file covers what the game looks like right now and how to keep the bot's game data right.

## The project in short

A Discord bot for &lt;peon&gt;, a small Alliance RP-PvP guild on World of Warcraft: Forever. Node 22.13+, CommonJS, discord.js 14, SQLite through `node:sqlite`. The guild uses it every raid night.

```
npm install
npm test          # 10 offline suites against a fake Discord, no token needed
npm run deploy    # registers slash commands, only after src/commands.js changes
```

`npm test` runs the suites one after another. They're independent (each uses an in-memory database), so you can run the `test/*.test.js` files in parallel.

Rules that can't wait until you've read CLAUDE.md:

- Never run `start.bat` or `npm start` with the live token. The bot already runs on a server, and two copies fight over every button press.
- Never print, log or commit anything from `.env`. The repo is public, so keep server addresses and private info out of it too.
- Don't guess game numbers. If you can't confirm one, leave it out or say it's unconfirmed.
- Deploying is Carson's call. Without `CLAUDE.local.md` you don't have the steps, so ask.

## Where game data lives

| File | What's in it | Shown by |
|---|---|---|
| `src/raidinfo.js` | Boss tactics, entrances, rep, tips and an `updated` date per raid | 📖 Raid guide, `/raidguide` |
| `src/consumes.js` | 🏆 full and 💰 budget lists per spec, stacking rules, amounts per night | 🧪 My consumes, `/consumes`, 🧾 shopping list |
| `src/mats.js` | Recipes (`[profession, mats, makes, note]`) and where each material comes from | 🧺 Mats posts, gather list |
| `src/config.js` | Raid sizes, weekly reset, order desk menus and their one-line tooltips, `reports.optionalBosses` | Sign-ups, order desks, reports |
| `src/quests.js` | Alliance quest sheet per dungeon and raid | 📜 Quests, `/quests` |
| `src/reports.js`, `src/wcl.js` | Recaps and the weekly report from Warcraft Logs | `#raid-reports` |

## State of the game (checked Dec 26, 2026)

Live build 1.60.1.71619. Blizzard's newest hotfix list is Dec 18. Small unlisted changes went in on Dec 21–23.

**Raids.** All level 60. Reset is Tuesday 7 AM Pacific (10 AM Eastern).

| Raid | Size | Bosses | Getting in |
|---|---|---|---|
| Barrow Deeps | 10 | 8, plus Umbrinoth (optional) | Open. The last three need one Brooch of the Wardens in the raid |
| Hyjal Summit | 20 | 13 | Open |
| Onyxia's Lair | 40 | 1 | Drakefire Amulet in everyone's bags |

- Umbrinoth is the secret boss behind Sonya. He doesn't count toward the achievement or toward "8/8" in reports. Warcraft Logs lists him as a 9th Barrow boss (confirmed Dec 27), so counting its list directly gives 5/9 where it should say 5/8. Use `bossCount()` and `mainKills()` in `src/reports.js`.
- The Dec 16 hotfix cut trash and boss health in every raid. Older tactics pages may describe harder fights.
- Two new raids (10 and 20 players) are planned for spring 2027 and a Molten Core revamp for summer 2027. Zul'Gurub isn't announced.

**Consumables.**

- Natural Flasks give +30 Stamina, plus 2% crit, hit, haste or less dodged/parried inside Barrow Deeps, Hyjal Summit and Mount Hyjal. Guides that say +60 Stamina and 4–5% are quoting the beta.
- Dragonbreath Chili, Shadow Oil and Frost Oil stopped scaling with spell power on Dec 22. Don't put them back on caster, Ret or Enhancement lists for damage scaling.
- One flask at a time. Elixirs stack when they give different stats, and only one 2% crit elixir counts (Mongoose, Grizzly, Owl, Sages, Whale). Stat elixirs last 1 hour.
- Stonescale, Fire, Shadow and Frost Oil make 2 per craft.
- Brilliant oils need Zandalar Tribe rep from Zul'Gurub, so they stay off every list and desk.
- Healing potions are First Aid, not Alchemy.
- World buffs don't work in raids.
- Flask prices (Dec 24–26, Americas AH): Titans, Supreme Power and Distilled Wisdom 14–18g, Chromatic 10–12g, Natural 23–50g. If they climb, set `defaultTier` in `src/consumes.js` to `'budget'`.

## What updates by itself, and what doesn't

Pushing to GitHub doesn't change the live bot. It runs on its own server and needs a deploy.

After a deploy and restart:

- **New straight away:** anything opened from a button or command (raid guide, My consumes, shopping list), and every new order, recap and quest sheet.
- **Redrawn by the bot:** the order board, wishlist, roster and calendar.
- **Stays as it was posted:** 🧺 Mats posts, quest sheets, gather lists, shared guides and shopping lists, recaps and weekly reports. The bot never edits these.

So after a data fix, check the bot's older posts for the wrong info. If Carson wants them corrected, edit the message in place with a one-off REST script, which doesn't ping anyone or need the bot stopped. Confirm the bot wrote the message, change only what's wrong, and delete the script afterwards. An order's post is deleted once it's delivered or cancelled, so only open orders have a 🧺 Mats post.

As of Dec 27, 2026, everything in this file is live. There were no open orders, and the old Barrow quest sheet, the Dec 20 recap and the Dec 15–22 weekly report have been corrected.

## Updating game data

1. Read [Blizzard's hotfix notes](https://worldofwarcraft.blizzard.com/en-us/news/24315281) for anything newer than the date above, then [foreverchanges.pro](https://foreverchanges.pro/patch-notes) for changes Blizzard didn't list.
2. Check numbers against live tooltips: [foreverchanges.pro professions](https://foreverchanges.pro/professions/alchemy) and Wowhead's Forever pages. Wowhead blocks most automated reads, so say so if you couldn't open it.
3. For tactics, use at least two sources: [Warcraft Tavern](https://www.warcrafttavern.com/forever/guides/barrow-deeps/), [Conquest Capped](https://conquestcapped.com/guides/wow-forever/raid-consumables/), [wowcalc](https://wowcalc.net/en/forever/guides/raid-consumables). When they disagree, leave the detail out.
4. Change the data, then the same fact everywhere else it appears. A flask number can be in `consumes.js`, `raidinfo.js`, `config.js` and `docs/GUIDE.md`.
5. Update `updated` in `src/raidinfo.js`, the "checked" date in this file, and the upkeep notes in `docs/GUIDE.md`.
6. Run `npm test`. It catches cut-off guide text, missing recipes, two elixirs in one slot, and old numbers creeping back.
7. Once it's deployed, look for older posts that still show the old info (see the section above).

Easy to trip on:

- An item's name must match exactly in `config.js`, `consumes.js` and `mats.js`. If it doesn't, orders silently get no 🧺 Mats post.
- `makes` is the third value in a recipe. Leave it out and the bot assumes 1 per craft and asks for too many mats.
- Every material needs a line in `sources` or a recipe of its own.
- Order desk tooltips max out at 100 characters, guide sections at 1024, and a whole guide at 6000. Barrow's guide is around 5,350, so trim something before adding more.
- A new optional or secret boss goes in `reports.optionalBosses`. Otherwise a full clear stops reading as one.
