# peon-raidbot

A Discord bot I built for my World of Warcraft: Forever guild, &lt;peon&gt;. It runs our raid sign-ups, keeps the guild roster, takes crafting orders, and posts a recap after every raid using our Warcraft Logs. It runs 24/7 on a small server and the guild uses it every raid night.

## What it does

- **Raid and dungeon sign-ups.** Each raid gets a live card with role caps, a bench that promotes people when a spot opens, late/tentative/absent, notes, alts and soft reserves. Times show in each person's own time zone, and everyone gets one ping 15 minutes before the pull.
- **Sign-up roles.** Everyone signed up for a raid gets a temporary role so anyone can ping the whole group. The bot deletes it when the raid ends.
- **Guild roster.** One post that keeps itself up to date with every main by role, plus alts, off-specs, levels and professions.
- **Raid prep.** Boss guides for Barrow Deeps, Hyjal Summit and Onyxia's Lair, consumable lists for each class and spec, an officer shopping list, and a gathering list that says where to farm the mats.
- **Crafting orders.** A forum where guildies request crafts from the guild's crafters. Orders are tracked from request to delivery, then archived.
- **Raid reports.** After a raid, the bot reads the log from Warcraft Logs and posts kills, wipes, kill times, top damage and healing, parses, deaths, and who skipped their flask. Pugs are left out of the stats. Every Tuesday it posts a weekly report with progression and awards.
- Loot history, DKP, attendance, time off, schedule polls and Discord events.

[docs/GUIDE.md](docs/GUIDE.md) covers every feature and command in detail.

## How it's built

- Node.js 22 and discord.js 14.
- SQLite through Node's built-in `node:sqlite`, so there's no database server to run.
- chrono-node reads times like "thursday 8pm" and Luxon handles time zones.
- The raid reports use the Warcraft Logs GraphQL API with an OAuth client-credentials key.
- In production it runs on an Ubuntu server under systemd as its own locked-down user. `deploy/server-setup.sh` sets the server up and applies updates.
- `npm test` runs the whole bot offline against a fake Discord (`test/fake.js`), clicking through commands, buttons, menus and pop-ups.

| Path | What's in it |
|---|---|
| `src/index.js` | Startup |
| `src/commands.js` | Slash command definitions |
| `src/handlers/` | One file per command group and set of buttons |
| `src/view.js` | The raid cards |
| `src/db.js` | SQLite tables and queries |
| `src/scheduler.js` | The once-a-minute timer: reminders, auto-finish, reports |
| `src/config.js` | Everything guild-specific: raids, role caps, classes, emojis, channels |
| `src/raidinfo.js`, `src/consumes.js`, `src/mats.js` | Raid guides, consumable lists and crafting materials |
| `src/wcl.js`, `src/reports.js` | The Warcraft Logs reader and the report posts |
| `test/` | Offline tests |

## Run it yourself

1. Create an application in the [Discord Developer Portal](https://discord.com/developers/applications), add a bot and copy its token. It doesn't need any privileged intents.
2. Run `npm install`, copy `.env.example` to `.env`, and fill in `DISCORD_TOKEN`, `CLIENT_ID` and `GUILD_ID`.
3. Run `npm run deploy` to register the slash commands, `npm run invite` to get an invite link, then `npm start`.
4. In Discord, run `/setup officer` to pick your officer role, then post a raid with `/raid create`.

The raid reports are optional. They need a Warcraft Logs API client (`WCL_CLIENT_ID`, `WCL_CLIENT_SECRET`), your guild's Warcraft Logs ID (`WCL_GUILD_ID`) and the channel to post in (`REPORTS_CHANNEL_ID`).

The bot was built for one guild, so `src/config.js` has &lt;peon&gt;'s name and the WoW: Forever raids. Change those for your own guild.

## License

[MIT](LICENSE)
