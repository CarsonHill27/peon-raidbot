# Feature guide

The long version: every feature, command and setting, as written while the bot was built for <peon>. The [README](../README.md) has the short version.

A Discord raid bot for **<peon>** (Alliance, RP-PvP) on WoW: Forever. It handles raid signups, rosters, parties, soft reserves, loot, DKP, attendance, time off and scheduling. It does the same job as Raid-Helper or RaidPlanner, but it's ours, and it's set up for Forever's classes and the December 9 launch raids: Barrow Deeps (10), Hyjal Summit (20) and Onyxia's Lair (40).

## What it does

**Raid posts.** An officer posts a raid with a time like "thursday 8pm". The bot puts up a live signup card: the time shown in each person's own timezone, a countdown, and the roster split into Tanks / Healers / Melee / Ranged with a class count at the bottom.

**Timezones.** Every date on a raid post, the calendar, polls and reminders uses Discord's own timestamps, so each person sees it in their local time with no setup. Discord doesn't tell bots what timezone someone is in, so when a person *types* a time ("thursday 8pm") it's read as Eastern by default. Anyone elsewhere runs `/me timezone` once and their typed times are read in their own zone from then on.

**Typing times.** "thursday 8pm", "12/9 7:30pm", "tomorrow 9pm", "in 20 minutes" all work. A time with no am/pm, like "7:15", is read as the evening.

**Deleting a post.** If someone deletes a signup post in Discord, the bot treats the raid as cancelled and removes its Discord event.

**One-press signup.** Buttons for Sign Up, Late, Tentative, Bench and Absent, plus Character (bring an alt), Note (tell the leader something), Soft Reserve, and Remove me. Someone brand new just presses Sign Up, and the bot asks for their class, spec and character name right there, once, and remembers it.

**Role caps, bench and auto-promote.** Each raid has slots per role. If tanks are full, the next tank lands on the bench automatically. When a spot opens, the first person in line is moved up and pinged. People who chose Bench on purpose are left alone.

**In progress and Finished.** When the start time arrives, the card switches to "In progress" and the signup buttons are replaced by a single **Finished** button (plus Quests, and Join in if there's still a spot). A run posted for "right now" keeps its normal signup buttons for its first ten minutes so the group can form. The raid leader or an officer presses it to close the raid, record attendance and end the Discord event; on dungeon runs anyone in the group can. If nobody presses it, the raid still closes by itself at its scheduled end.

**"Whenever" interest checks.** Type `whenever` (or `tbd`, `anytime`, `flexible`) as the time on `/lfg`, `/raid create` or `/event` to post it with no time, just to see who's in. The card says "🕓 Whenever · no time yet", signups work as normal (they read as "interested"), and the LFG chat heads-up says it's gauging interest. Nothing time-based happens to it: no voice channel, no Events-tab entry, no reminders, no auto-finish, no lockout warnings, no repeats or signup deadline. Once there's enough interest the leader (or an officer) presses **📅 Set a time** on the card (or `/raid reschedule`): it becomes a normal post, gets a voice channel and Events entry, and everyone who signed up gets one ping with the time. `/raid reschedule … when:whenever` turns a post back into an interest check. One nobody schedules closes itself after two weeks, and the leader gets a DM saying how many were interested. "Whenever" posts are listed after the timed ones in `/raid list` and the calendar.

**Official roster.** `/setup roster channel:#roster` puts one message there that keeps itself current: every main grouped by role (tanks, healers, melee, ranged) with spec and class, off-spec, professions and alts, plus member and class counts up top. It rebuilds itself a couple of seconds after anyone adds, edits or removes a character, whether from the roster's own buttons, `/char`, a raid signup or #professions. **Add an alt** is the same flow without the "is this your main?" question; alts show in small text right under their main ("└ Frostychills · lvl 22 · Frost Mage · Tailoring") and don't count as extra members. **Add a character** walks through class → spec → name (same name again updates the spec; "main? yes" makes it your main). Setting up a character always ends with **professions**: pick all that apply, or **🌱 None yet — just leveling**. That step shows after **Add a character**, after a first raid signup, and after `/char add`. Anyone whose character never answered gets the same question with their next signup (the signup always goes through) until they do. Character **level** and profession **skill** ("Alchemy 265") are optional. Set them with the Level box when adding a character or with the **📈 Levels** button. The Levels form always has Cooking and Fishing boxes too, and typing a skill there adds the profession. Both show on the roster ("Aluzu · lvl 47 · Shadow Priest", "Herbalism 300 · Alchemy 265").

**Skill gear.** Characters with Skinning, Mining or Herbalism get a **🧰 Skill gear** checklist in Edit character: Pip's Skinner (+10, The Beast in UBRS), Cartilage Shapers (+4), Goblin Mining Helm (+5), Miner's Cape (+2), Herbalist's Gloves (+5) and the glove enchants (+2/+5/+10; only the best one counts). The roster shows the total ("Skinning 300 +20 → 320") and a line up top listing who can skin raid bosses (315+ Skinning — creature level × 5, so a level-63 boss like Onyxia). The list lives in `src/config.js` (`skillGear`).

**Edit character** opens one panel per character: main spec, off-spec, professions (pre-ticked, with None yet; max two primaries), levels, rename, make main, and remove (it asks once more). Changes save as you pick them. Officers (and admins) see an extra **🛡️ Officers: edit someone else's** picker under Edit character. Pick a person and you get the same panel for their character (levels, spec, professions, rename…), and Level 60 goes to them. **Off-spec** is the quick version: just the off-spec menu. Off-specs show on each line and in the counts up top ("🛡️ 2 tanks (+1 off-spec)"). The roster never pings anyone. The thank-you line on it lives in `src/config.js` (`roster.thanks`).

**Raid info upkeep (Dec 13).** The raid guides now carry per-boss tactics, the real Hyjal wing layout (Verdant Labyrinth / Undergrove / Southern Peaks, then a 3-boss finale) and the corrected Barrow door (Ravus and Darlissa are behind it; Well of Sorrow is open). The Dec 11 hotfix's cheaper flask, elixir and potion recipes are in `src/mats.js`, stat elixirs last 1 hour, and firewater lasts 30 min. Each guide's footer shows when it was last updated. Every consumables list now shows Forever's stacking rules (elixirs stack when they give different stats; one crit elixir; one food + chili + one drink; one Blasted Lands buff; oils/stones main hand only), and each role fills every free slot: healers run Mageblood + Cleric's, casters add Mageblood, tanks add Mongoose, Gift of Arthas and a firewater, rogues add Juju Power. A test fails if any list ever puts two things from the same stacking group together.

**Raid prep.** Raid posts (Barrow Deeps, Hyjal Summit, Onyxia) get a third row: **📖 Raid guide** and **🧪 My consumes**, both private. The guide has size and comp, entrances with `/way` coords, attunement/door rules (the Barrow Deeps **Brooch of the Wardens** and **Watchers** rep), the boss list by section, reputation quests, tips and links. It lives in `src/raidinfo.js`; add boss mechanics as the guild learns them. **My consumes** picks the list for the character you signed up with (or your main): flask (plus the raid-only **Natural Flasks**), elixirs, food, weapon oil/stone/poison, potions and extras, every item linked to Wowhead (Forever), with a menu to look at other classes. The lists live in `src/consumes.js`. `/raidguide raid:` and `/consumes build:` do the same anywhere (`share:true` posts it for everyone). New Forever alchemy (Natural Flasks, Phalanx, Nature Power, Greater Mageblood, Frenzy/Spellblasting) is on the order desk.

**💰 Budget vs 🏆 Full.** Every consumables list (My consumes, `/consumes`, the shopping list) has a **💰 budget** version (the 🏆 full list has been the default since Dec 19, see below). Budget means cheap on the AH, or a trainer/vendor recipe our crafters can learn, or free. It also keeps the grindable-but-free stuff: Juju Power (Winterspring), the Blasted Lands buffs, Winterfall Firewater, runes, and sappers for engineers. What gets cut is what's pricey for what it gives: flasks (about 20g each since the Dec 17 herb buff, down from 35–60g at launch), Major Mana Potions, Greater Arcane Elixir, and the Major Frenzy/Spellblasting potions. In their place: Arcane Elixir (plus your school elixir), Superior Mana Potion, Elixir of Superior Defense + Greater Fortitude for tanks, Mongoose for melee, Poached Sunscale Salmon / Baked Salmon / Nightfin Soup / Savory Turtle Stew + Dragonbreath Chili, Great Rage Potion, and free healthstones, poisons and mana gems. Raid-specific must-haves are added for that raid only (`forRaid`: Onyxia adds Greater Fire Protection Potions). `/consumes budget:true` opens on budget. Budget lists live in `budget` in `src/consumes.js`. The budget items are on the order desks too (Enchanting got an **Oils** menu). Prices come from Dec 9–10 US auction house scans (timesaver.gg, bootybaybroker.com, umbralmarket.com). Recipe sources come from method.gg, and stacking rules from Wowhead's Forever guide.

**🧾 Shopping list (officers and the raid leader).** The third button on that row adds up everyone's consumables (budget by default, 🏆 Full button to switch; Post and Order use whichever you're looking at) for the people on the roster (not the bench), split into flasks, elixirs, food, weapon, potions and extras. Each item shows a rough amount for one night (flasks ×2, elixirs ×3, food ×2, weapon ×4, potions ×3 per person who uses it, in `perNight` in `src/consumes.js`), how many people use it, and who makes it (a desk emoji, or 📜 plus where it comes from: quest, drop, class-made, vendor). **📣 Post in channel** shares it. **🛒 Put on the order board** turns every craftable item into an order on the right desk, due at raid time, marked `🧾 Raid #id`, with no ping per order. Crafters taking orders get one ping in the order board post instead. Pressing it twice does nothing the second time.

**Day but no time.** `sunday whenever` (or `friday tbd`, `12/13 anytime`) posts a run for that day with the time TBD: "🕓 Sunday, Dec 13 · time TBD". Like other whenever posts it has no voice channel, reminders or Events entry yet. **Set a time** then only needs `8pm`. It lands on that Sunday and pings everyone signed up. If nobody sets a time it closes at the end of that day.

**Level 60 role.** The bot creates a **Level 60** role and gives it to anyone with a level-60 character on the roster: when they type 60 in **📈 Levels** (they get a little "Ding!"), and on every startup for anyone already there. It only ever adds the role, so admins can hand it out by hand too. New raid posts (Barrow Deeps, Hyjal, Onyxia) ping it automatically unless you pick another role with `mention:`; dungeon runs and events don't.

**Channel routing.** `/setup channels` sets three places: a raid-recruitment channel where raid signups are posted, a dungeon-recruitment channel where `/lfg` groups are posted, and an LFG chat. People can use the commands from anywhere. The signup always lands in the right recruitment channel, and the LFG chat gets a one-line heads-up with a button that jumps to it. Reminders, bench call-ups and quest sheets also go to the LFG chat, so the recruitment channels stay nothing but signups. (To limit where commands can be typed at all, use Discord's own Server Settings → Integrations.)

**Voice channels.** Tell the bot which voice channels it can use (`/setup voice`, once per channel; each can be for raids, dungeons or both). Every new raid or run is then given the first channel that's free for its whole time slot, so two events never land in the same room. It shows on the signup, in the Discord event and in the reminder ping. If everything is taken the raid has no channel; an officer can always set one by hand.

**Deadlines and locking.** A raid can close signups a set number of hours before start, or an officer can lock it by hand. While locked, people can still mark themselves Absent so the leader knows.

**Reminders.** One ping for the roster 15 minutes before start, in the LFG chat with the voice channel. No DMs by default. Officers can change the timing, or turn DMs back on, with `/setup reminders`.

**Repeating raids.** Mark a raid weekly or every two weeks and the next one posts itself when this one ends, with the same settings.

**Soft reserves.** Turn on 1–5 reserves per player for a raid. People type their items in a pop-up; anyone can see who reserved what, grouped by item.

**Parties.** One command splits the roster into 5-man groups: tanks and healers spread out, melee together, ranged together. Officers can pin specific people to specific groups and the rest fills in around them.

**Export.** Download the roster as a spreadsheet file, plus ready-to-paste in-game invite macros.

**Loot log and DKP.** Record who got what and how (main spec, off spec, soft reserve, DKP…). DKP is optional: award it by hand, per raid, or automatically for attending; spending it on loot comes off the balance.

**Attendance.** Recorded automatically when a raid finishes. Officers can correct no-shows or excuse someone. Everyone can see their own percentage; there's a guild-wide table too.

**Time off.** Members say when they're away; they're marked Absent on every raid in that window, including ones posted later.

**Schedule polls.** Not sure which night works? Post a few candidate times, people tick every one they can make, and the bot shows the winner.

**Lockout and attunement warnings.** If someone signs the same character into the same raid twice in one weekly reset, they get a heads-up. On Onyxia posts, anyone not yet marked as having the Drakefire Amulet shows a key icon.

**Calendar channel.** An always-current list of upcoming raids in a channel of your choice. Every raid and scheduled dungeon run also appears in Discord's own Events tab, with the time, place, leader, notes and a link back to the signup. The event follows the raid: reschedule, edit or cancel it and the event updates or disappears. (Dungeon runs posted for "now" are skipped, because Discord only takes future events.)

**Quest sheets.** Every dungeon and raid has an Alliance quest sheet: which quests to grab before you go and from whom, which start inside, the chains that lead up to them, and keys or attunements (the full Onyxia chain is in there). The 📜 Quests button on a signup posts the sheet in the channel for everyone (once per raid; after that it links to the post), and `/quests` gives you a private copy any time. New Forever dungeons that nobody has documented yet say so rather than guess.

**Professions.** An admin points the bot at the professions channel once (`/setup professions`). It reads every post there, like "mining herbalism", "skinning/leather", "Bianca Davri: smith and mineing", even "engineer instead of alchemy", and puts the professions on each person's main (or the character they named). Questions are ignored. Anyone who hasn't added a character yet is remembered and gets their professions the moment they do. New and edited posts are picked up automatically after that. The bot also keeps a board at the bottom of that channel showing who has which profession, with buttons to **Set my professions** (pick from a menu, no typing), **Find a crafter**, and **Clear mine**. People without a character yet can still register; it attaches when they add one. `/professions` shows who has what (or one profession, or one person), `/char list` shows them per character, and `/char professions` sets them by hand. This needs **Message Content Intent** switched on in the Discord developer portal (it is).

**Casual events.** `/event` posts something lighter than a raid: RP night, world PvP, "anyone doing Strat tonight?" No roles and no character needed: just Going, Maybe and Can't. It gets the same reminders, voice channel and Discord event as everything else, and anyone who's going can press Finished.

**Finished posts get deleted.** When an order is delivered, its record goes to #crafting-archive (with no link to the post) and the forum post is deleted. A cancelled order's post is deleted too, with no archive entry. If the bot can't delete a post, it closes and locks it instead.

**🧺 Mats.** Every order whose recipe we know gets a second post in its thread with the materials it takes for that amount and where each one comes from: 🎣 fish (with the zone, and the time window for Nightfin 6pm–midnight / Sunscale 6am–noon server time), 🌿 herbs by zone, ⛏️ ore, ✨ disenchant mats, 🥩 drops, 🛒 vendor stuff. Stonescale Oil and Fire Oil are counted as the fish they're made from. On a raid's 🧾 shopping list, **🧺 Mats to gather** adds it all up for the whole raid, grouped by who gathers it. That list also gets posted with the orders when you press 🛒. Recipes and sources live in `src/mats.js`, from Forever data (foreverchanges.pro, wowf.io, wow.gg, metaforge), warcraft.wiki.gg herb zones and Icy Veins' Forever fishing guide. Forever changes this caught:
- Major Healing Potion is First Aid now (anyone can make it), so it's off the alchemy desk.
- Elixir of Superior Defense is now **Elixir of Greater Defense**.
- Greater Firepower is gone (that item is Elixir of Holy Power now; fire gets the small Elixir of Fire Power).
- Nightfin Soup is +22 spell damage (caster food), so healers get Sage's Tea.
- The raid flasks are **Flask of Natural Accuracy/Aggression/Precision/Swiftness**.

Only the transmutes, Philosopher's Stone, Goblin Jumper Cables XL and Bottomless Bag have no mats on file. Elixir of Greater Strength turned out to be Classic's Elixir of Giants under a new name.

**Raid and consumables upkeep (Dec 26).** Everything was checked against the live client data (build 1.60.1.71619) and Blizzard's hotfix notes, whose newest list is Dec 18:
- **Umbrinoth:** Barrow Deeps has a secret 9th boss, and the raid guide has a box on how to find and fight him. He's optional, so recaps and the weekly report still count Barrow out of 8 and show "+ Umbrinoth 😈" when he dies. The list is `reports.optionalBosses` in `src/config.js`.
- **Prison bosses:** newer tactics for Ravus and Darlissa, Del'lynar and Sonya. The Barrow and Hyjal guides also say which protection potion helps on which boss.
- **Quests:** the Brooch quest and The Darkened Glaive are on Barrow's quest sheet. The Wild King Must Die has had a reward since Dec 15.
- **Natural flasks:** +30 Stamina and 2% (crit, hit, less dodged/parried or haste). The +60 Stamina and 4–5% we had were beta numbers.
- **Spell power scaling:** Dragonbreath Chili, Shadow Oil and Frost Oil lost it on Dec 22. Blizzard didn't list that change; it was found in the game data. Ret and Enhancement now get sharpening stones, and casters no longer get the chili.
- **Healers:** Major Mender's Potion (+88 healing for 30 sec) is on the 🏆 full list.
- **Mats:** Stonescale, Fire, Shadow and Frost Oil make 2 per craft and Chimaerok Chops makes 5, so gather lists used to ask for too much. Natural flask orders now get their 🧺 Mats post (the names didn't match before). Another 25 recipes are on file, including the protection potions, Swiftstrike Steak, Devilsaur gear and Runecloth Bags.
- **Desk tooltips:** vague ones ("+healing") now have numbers.
- **Couldn't check:** Wowhead blocks automated reads, so compare against its Forever pages by hand when something looks off.

**Data upkeep (Dec 15).** Checked every desk item against Forever's own item data:
- **Renames:** Elixir of Giants → Elixir of Greater Strength, Mageblood Potion → Mageblood Elixir, and the +120 health elixir is Lesser Fortitude now.
- **Potions:** Major Mana 1350–2250, Superior Mana 900–1500, Mighty Rage +45–75 rage. Greater Fire Protection absorbs 1950–3250 and lasts 2 min, not 1 hr.
- **Food:** Grilled Squid +1% crit, Runn Tum +15 Int, Monster Omelet +15 Stam, Tender Wolf Steak +15 Agi.
- **Mats:** recipes for the renamed elixirs and the menu foods are in `src/mats.js`.
- **Raid guides:** the Dec 14 hotfixes are in, and the guides note that world buffs don't work in raids.

**🏆 Full is the default (Dec 19).** Every consumables list now opens on the 🏆 full list, flasks included: My consumes, `/consumes`, and the officer shopping list, gather list and 🛒 order button. 💰 Budget is the toggle (`/consumes budget:true`). Flasks got cheap, about 19–22g on the Americas AH by Dec 18, down from 35–60g on raid day. That's thanks to the Dec 11 recipe cuts and the Dec 17 hotfix that doubled herbs per node and added a bonus Black Lotus chance. By Dec 26 the common ones were around 14–18g. If prices climb again, flip `defaultTier` in `src/consumes.js` back to `'budget'`.

**Crit elixir + no Brilliant oils (Dec 19).** Healers and casters now get **Elixir of the Owl** (+25 Int, +2% crit) on top of Mageblood/Cleric's or Arcane. It's the 2% crit slot, so it stacks, and only one crit elixir counts. **Brilliant Mana Oil and Brilliant Wizard Oil are gone** from every list and from the Enchanting desk: both formulas need Zandalar Tribe rep, which comes from Zul'Gurub, and ZG isn't in Forever yet. Lesser Mana Oil / Wizard Oil fill the slot. Put the Brilliant oils back if ZG comes out.

**Compact raid cards (Dec 17).** Raid and dungeon posts are laid out like Raid-Helper:
- **Header:** a short status line ("8/10 signed · 2 to go").
- **Columns:** 🛡️ Tanks | 💚 Healers | ⚔️ DPS side by side, with each heading showing its cap (2/2) and DPS split into melee and ranged. Tentative, Bench and Absent go on the next row.
- **Each line:** class emoji + name, with ⏰ for late, 🔑 for no key and 📝 for a note. The notes themselves sit in one section under the columns.
- **Casual events:** Going | Maybe | Can't columns.

On PC, Discord shows these as side-by-side columns. On phones it stacks them, so mobile reads as a simple list like before.

**Raid upkeep (Dec 17).**
- **Nerfs:** the Dec 16 raid nerfs are in every guide (trash −15% health, every boss weaker, The Wild King −40% health, Onyxia −33%).
- **Prison bosses:** Barrow's three prison bosses have tactics from the first kills.
- **Brooch:** fixed. It needs **Honored** with the Watchers (the Intricate Filigree), and only the person forging it needs the rep.
- **Tests:** a new test fails if any guide section would get cut off by Discord's limit.
- **Classes:** the Dec 15 class changes (healer buffs, warrior buffs) don't change any consumable picks.

**Enchanting desk (Dec 15).** The desk now covers Forever's enchants, split into Weapon & off-hand / Chest, bracer & gloves / Cloak, boots, shield & neck / Oils:
- **Changed from Classic:** Major Health is now Major Stamina (+10), Major Mana is now Major Intellect (+10), and the 2H enchant is just "Agility" (+25). Bracer and weapon Healing Power also give spell damage.
- **New:** the Merchant's Favor formulas, including necklace enchants (Strength +5, Agility +5, Spell Power +6, Healing +11), Bracer Greater Spellpower (+16), Gloves Superior Strength (+15), Arcane/Holy/Natural Power gloves (+20), 2H Spellblasting (+65), Off-Hand Wisdom, Cloak Agility (+5) and Shield Excellent Stamina (+12).
- **Not out yet:** Weapon Spell Power and Healing Power are marked as not obtainable, because the formulas come from Molten Core. Mighty Intellect and Mighty Spirit (from Blackrock Depths) are listed as the stand-ins.

Mooncloth shows its 3-day cooldown, and the Hyjal encounter is now named Sylvestris and Stormwraith.

**Crafting orders.** Every crafting profession has an order desk: Alchemy, Enchanting, Blacksmithing, Engineering, Leatherworking, Tailoring, Cooking, and **Fishing** for ordering high-end fish (Stonescale Eel, Nightfin Snapper, Mightfish, Sagefish, Oily Blackmouth, Firefin Snapper…). A desk added to the config gets its forum tag automatically on the next restart. Each has a short menu of common orders with a one-line "what it does" (Major Mana Potion: restores 1350–2250 mana), plus "Something else" to type anything. `/setup commissions` takes up to three channels:

- **forum** — the orders forum. Every order becomes its own post, tagged with its profession and its status (Open → Being made → Ready → Delivered). A pinned "📌 Order board — start here" post at the top has the buttons. People can also just make a post themselves (title = what they need, like "Major Mana Potion x5" or "5x Dense Weightstone", tagged with the profession) and the bot replies under it with the order card. No tag? The bot asks which crafter it's for. Deleting a post cancels its order. The bot adds the tags itself; status tags are bot-only so they can't be faked.
- **archive** — every delivered order gets a short record here (who ordered, who made it, how long it took, link to the post), and its forum post is deleted. Cancelled orders are deleted without a record. The archive never pings anyone.
- **channel** — an extra copy of the order board in a normal text channel (orders go there as cards if there's no forum).

The flow: **Order** → pick the profession → pick the item → how many, need-by, mats, notes. The crafter presses "I'll make it", then "Ready" (pings the person who ordered), then "Delivered". The board shows who has each profession (🟢 taking orders / ⚪ on break), the queue sorted by need-by date, and what's ready for pickup.

Only crafters who press **Taking orders on/off** get pinged for new orders of their professions, and only once per order. One switch covers all your crafting professions. Alchemists can press **Used transmute** to start a 48-hour timer and get a DM when it's ready again. "Crafter" means anyone with that profession in `/professions`. Menus live in `src/config.js` (`commissions`). `/craft` for any of these professions drops into the same queue.

**Guild bank wishlist.** A "🧺 Guild bank wishlist" post sits in the orders forum (tagged Wishlist, linked from the order board), or in the commissions channel if there's no forum. It's for mats rather than crafts: someone leveling Tailoring presses **Add to my list** → "Runecloth, 400, leveling Tailoring 260→300". Anyone with spares drops them in the guild bank and presses **I put some in** → picks the request → how many. The list counts down with a little progress bar, the person gets one ping in the wishlist post per drop-off, and it comes off the list once it's filled. **My list** shows your own requests and lets you take things off; adding the same item again changes the amount. Up to 15 things per person, and requests nobody updates for 30 days clear themselves so the list stays current. The list itself never pings anyone.

For the forum, the bot needs (on that forum only) **Manage Channels** to add the tags and **Manage Threads** to pin the board, retag posts people make themselves and lock finished orders. Without them orders still work, just with fewer tags.

**Craft requests.** `/craft` asks for something to be made: it posts in the professions channel and pings only the people who have that profession. Someone presses "I can make it", the person who asked gets a ping, and "Done" closes it.

**Lockouts.** `/lockouts` shows who's already saved to each raid this week (and which mains are still free for an alt run), worked out from who was on the roster of runs that started since the weekly reset.

**Kept simple for a small guild.** DKP and the attendance commands are switched off in `src/config.js` (`features`). Attendance is still recorded quietly in the background because lockouts use it. Set either to `true` and restart to bring it back.

**Dungeon groups.** Anyone can post a quick 5-man for any of Forever's 28 dungeons.

**Discord roles.** Optional: the bot creates Raider, Tank/Healer/Melee/Ranged and one role per class, and keeps each member's tags matched to their main, so you can ping @Healer or @Shaman.

**Audit log.** Optional channel where every signup change and officer action is noted.

## Commands

| Command | Who | What |
|---|---|---|
| /help | Anyone | Short guide inside Discord |
| /char add · list · main · remove · attune | Anyone | Manage your characters |
| /roster | Anyone | Everyone's mains by role and class |
| /raid list · /me raids | Anyone | What's coming up, and what you answered |
| /raid groups · /raid missing | Anyone | Party layout; who hasn't answered |
| /lfg | Anyone | Post a 5-man dungeon group |
| /event | Anyone | Post a casual event (Going / Maybe / Can't) |
| /craft | Anyone | Ask the guild's crafters to make something |
| /lockouts | Anyone | Who's saved to which raid this week |
| /quests | Anyone | Alliance quests and chains for a dungeon or raid |
| /professions | Anyone | Who has which profession |
| /char professions | Anyone | Set a character's professions |
| /away set · list · clear | Anyone | Time off |
| /sr list | Anyone | Soft reserves on a raid |
| /loot history · /dkp show · /dkp standings | Anyone | Loot and points |
| /attendance show · standings | Anyone | Attendance |
| /me timezone | Anyone | Set the timezone used for times you type |
| /me dms | Anyone | Turn your DM reminders on or off |
| /raid create · edit · reschedule | Officers | Post and change raids |
| /raid lock · unlock · cancel · finish | Officers, raid leader | Control a raid |
| /raid add · remove · group · ping · export | Officers, raid leader | Manage the roster |
| /loot add · remove · /dkp award · /attendance mark · /sr clear | Officers | Records |
| /schedule poll · close | Officers | Find a time that works |
| /setup … | Admins | Officer role, role tags, channel routing, professions channel, crafting orders (forum, archive, board), voice channels, calendar, log, reminders, Events tab, automatic DKP |

"Admin" means the server owner or anyone with Discord's Administrator permission. Only admins can run `/setup`, and only admins can hand-pick a text or voice channel for a raid. Officers and members always get the channels the admins configured.

"Officer" means anyone with Manage Server or Manage Events, plus the role you choose with /setup officer. Whoever posted a raid can always manage that raid.

## Setting it up

The Discord application already exists (it's called **<peon> Raid Bot** in the Developer Portal). What's left:

1. **Get the bot's token.** Developer Portal → <peon> Raid Bot → **Bot** → **Reset Token** → copy it. This is the bot's password; never share or post it.
2. **Fill in the settings file.** In this folder, make a copy of `.env.example` named `.env`. Paste the token after `DISCORD_TOKEN=`. Put your server's ID after `GUILD_ID=` (in Discord: Settings → Advanced → turn on Developer Mode, then right-click the server icon → Copy Server ID).
3. **Invite the bot.** Double-click `invite-link.bat` (or run `npm run invite`) and open the link it prints. Pick the <peon> server and approve.
4. **Start it.** Double-click `start.bat`. The first run installs what it needs and registers the slash commands; after that it just starts. Leave the window open; closing it turns the bot off. Only one copy can run at a time; starting a second one just tells you it's already running.
5. **In Discord:**
   - `/setup officer` — pick your officer role.
   - `/setup roles` — optional role tags. Afterwards drag the bot's own role **above** the new roles in Server Settings → Roles.
   - `/setup calendar` and `/setup log` — optional channels.
   - Post your first raid with `/raid create`.

No "privileged intents" need switching on in the Developer Portal.

### Where it runs

The bot lives on a small Ubuntu server (an AWS Lightsail box, about $5/month), not on anyone's PC. There it:

- starts by itself when the server boots and restarts itself if it ever crashes,
- runs as its own locked-down user that can only write to its data folder,
- installs security updates automatically,
- copies its data file to a backups folder every night and keeps 14 days,
- accepts no incoming connections except SSH with a key file.

Everything it knows is in one file on the server, `/opt/raidbot/data/raidbot.db`.

To ship a change: upload the folder to the server and run `deploy/server-setup.sh` again. It replaces the code and leaves the data, backups and token alone. `start.bat` still works for trying things on a PC, but never run it against the live bot's token while the server copy is up, or the two will fight over every button press.

## Tweaking it

Everything you'd want to change is in `src/config.js`, written to be readable without knowing code: raid sizes and role caps, the class and spec list, the icon used for each class and role (swap in custom server emojis), default reminder times, the weekly reset day, the dungeon list, and loot types. The quest sheets live in `src/quests.js`, one readable line per quest. Fix or add lines there as the guild learns more. When Blizzard adds raids, add a line there and run `npm run deploy` so it appears in the raid picker.

Two settings worth knowing about:

- **Role caps** (Onyxia 4 tanks / 10 healers / 26 DPS, Hyjal 3/5/12, Barrow 2/2/6). These are our guess at a good group, so change them if ours works better another way.
- **Weekly reset** — set to Tuesday 10am Eastern. That's Blizzard's published time for the Americas (7am Pacific). The raid guides' "next reset" line, `/lockouts` and the "same lockout" warning use it.

`npm test` runs an offline rehearsal, a pretend guild week covering every command, button and pop-up, without touching Discord.

**📣 Sign-up roles (Dec 19).** Everyone signed up for a raid, dungeon, event or "whenever" post gets a temporary, pingable role named like `📣 Barrow Deeps · Sun 12/21`, so anyone can @ the whole group. Roster, late, bench and tentative/maybe all count; "absent" / "can't make it" doesn't. Hitting Remove me or switching to absent takes the role away, and signing back up gives it back. The card shows `📣 Ping everyone signed up: @role`, and the 15-minute reminder pings the role once instead of listing every name. The role is made on the first sign-up (no empty roles), renamed if the raid moves, and **deleted when the event finishes or is cancelled**. Changes made by officer commands are picked up within a minute by the timer. If someone deletes a role by hand, the bot makes a new one. Roles left over from events that ended while the bot was off are cleaned up on startup. To turn it off, set `squadRoles.enabled` to `false` in `src/config.js`. Code: `src/raidroles.js`.

**📊 #raid-reports (Dec 20).** A read-only channel the bot posts to (everyone can read and react):
- **🧾 Recap after every logged session.** Every 10 minutes the bot checks the guild's Warcraft Logs (forever.warcraftlogs.com/guild/id/844340). Once a log hasn't grown for 30 minutes, it posts: bosses killed / wiped (with best % on wipes), kill times, pulls, total time, top 3 damage and healing on kills, best parses, deaths (floor inspector + what killed us most), and a link to that night's bot event.
- **🏆 First kill shoutouts** the first time the guild kills a boss, with the kill time and everyone who was there.
- **📈 Weekly report, Tuesdays 11 AM** (an hour after reset): progression per raid (like 7/8, new kills marked 🆕, optional bosses shown as a bonus), sessions / kills / wipes / time raided, fastest full clear, and awards. The awards are Parse of the Week, Damage King, Top Healer, Floor Inspector, Public Enemy #1 (the ability that killed us most), Most Improved (average parse vs last week) and Iron Raider. It also has a "This week on the bot" section (events run, who showed up most, craft orders delivered) and "Coming up". Without a Warcraft Logs key it still posts the bot's side.
- The first time the key is in, the bot reads the last 60 days of logs **quietly** to learn the guild's progression. It only recaps logs that ended in the last 36 hours, so the channel doesn't get flooded.
- `/logs status` (anyone), `/logs weekly` (officers: private preview, or `post:true`), `/logs recap` (officers: post the newest log's recap now).
- **Guild only.** "Ours" = anyone in the in-game guild (Warcraft Logs keeps the guild's roster, refreshed every 6 hours) or on the bot's roster. Pugs are left out of every personal stat and award (the header just says "+2 pugs"). A log with fewer than 5 of us (or under half of a smaller group) gets no recap and doesn't count toward progression.
- **Also in recaps:** 🧪 consumables at the pull (who skipped flask / elixirs / food), 🔥 kill-time records, and names shown as @person (Character Name). Link buttons under each post: Full log · Damage · Deaths · Guild page · Raid post; first kills get Watch the kill.
- The key is `WCL_CLIENT_ID` + `WCL_CLIENT_SECRET` in the server's `.env` (a V2 client from the Warcraft Logs Forever site). It can only read public logs, so keep the guild's logs public. Settings are in `config.reports`. Code is in `src/wcl.js` (API + number crunching) and `src/reports.js` (posts).
