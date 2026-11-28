// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Game facts the prompt, the tools and the guards all read: the reference notes behind getGameReference,
// class branches, and each class's signature skills.

// Pulled out of the always-on prompt and served by getGameReference, so a normal reply doesn't pay
// for encyclopedia text it isn't using.
const GAME_REFERENCE = {
  culvert: `CULVERT IN FULL DETAIL:
- You fight Arcanus, a demon in the ruins of the lost kingdom of Sharenian. You enter solo through Daedal, from the Guild UI or the Guild Base Hall of Heroes. It's weekly, and it needs a guild of level 101+ and a member with at least 1,000 Hunting Points or 40 Boss Points.
- On entry every buff that isn't from a Use or Cash item gets wiped, then you get 2 minutes on the Path to the Altar to rebuff, then 2 minutes of actual damage on Arcanus. Guild (Noblesse) skills, Collector buffs, chair buffs, and wedding buffs are all blocked inside, which is why people plan their buff setup so carefully.
- Arcanus has 50% elemental resistance and comes in successive stages, each with far more HP and defense than the last: 6 billion HP at 50% defense, then 15 billion, 150 billion, 1.5 trillion, 10.5 trillion, 900 trillion, and 2.7 quadrillion at 380% defense.
- The score people log is RANKING POINTS, not raw damage. Each stage converts damage into points at its own rate: 600 million damage per point early on, 1.5 billion, then 3 billion through the middle stages, and 10 billion per point in the last one. Cumulative points at the end of each stage run 10, 30, 130, 630, 4,130, 304,130, and 574,130 at the very top. That's why a score in the low hundred thousands means someone is deep in the 900 trillion HP stage, and why crossing about 304,000 means they broke into the final stage. Roughly 3 billion damage per point is the useful rule of thumb at our scores.
- You can retry in the same week and keep your buffs, and only your best run counts. That's why the tracker keeps a personal best.
- Why it matters: every member's weekly score adds into the guild total, the total sets our Sharenian Culvert ranking, and the ranking pays out Noblesse Skill Points for guild skills, from 10 SP at the bottom of the table up to 40 SP for first place. A guild that fails to clear 500 ranking points gets no Skill Points at all. So a missed week is a real cost to everyone, not just a gap in someone's graph.`,

  gear: `- Gear path, roughly: early boss gear and Pensalir, then Chaos Root Abyss (CRA) with a Fafnir weapon, then AbsoLab, then Arcane Umbra, then Eternal. The Genesis weapon comes from the liberation questline (Black Mage story plus the Limina questline, awakened in two stages), and it does NOT stop there: Genesis upgrades into the Destiny weapon through a further set of missions on Level 260+ Grandis bosses. Accessories: Gollux and Superior Gollux, Sweetwater, then the Dawn Boss set and the Pitched Boss set (the rare Black Mage era accessories off Lotus, Damien, Lucid, Will, Gloom, Verus Hilla, Darknell, Black Mage, Seren, Kalos, Kaling and the newer bosses). Pitched drops are brutally low rate, so landing one is a real milestone worth hyping.`,

  items: `BOSS ACCESSORY SETS, verified slots and sources. These are DIFFERENT items: never merge two of them, never move one to another boss.
- Pitched Boss Set, the rare Black Mage era accessories: Berserked (face accessory, lv160, Hard or Extreme Lotus), Total Control aka TC (android heart, lv200, Extreme Lotus ONLY), Black Heart (android heart, lv120, Lotus), Magic Eyepatch (eye accessory, lv160, Hard Damien), Cursed Spellbook (pocket item, lv160, Will, and it comes in blue, green, red and yellow), Dreamy Belt (belt, lv200, Hard Lucid), Endless Terror (ring, lv200, Chaos Gloom), Source of Suffering aka SoS (pendant, lv160, Hard Verus Hilla), Commanding Force Earring aka CFE (earrings, lv200, Hard Darknell), Genesis Badge (badge, lv200, Hard or Extreme Black Mage), Mitra's Rage (emblem, lv200, Chosen Seren, one version per class branch).
- Dawn Boss Set, the easier tier below Pitched: Twilight Mark (face accessory, lv140, Lucid and Will), Estella Earrings (earrings, lv160, Gloom and Darknell), Daybreak Pendant (pendant, lv140, Verus Hilla and Chosen Seren), Dawn Guardian Angel Ring (ring, lv160, Guardian Angel Slime).
- Brilliant Boss Set, the newest tier above Pitched, everything lv250: Whisper of the Source (ring, Hard Limbo), Oath of Death (pendant, Hard Baldrix), Immortal Legacy (medal), Blissful Nightmare (ring), Original Sin of Pride (face accessory).
- Immortal Legacy, Blissful Nightmare and Original Sin of Pride come from the newest endgame bosses and I don't have their exact source confirmed, so call searchMapleStory before naming which boss drops those three.
- Only one of most of these can be equipped at a time, and on Kronos none of them are tradable, so a drop belongs to whoever it landed for.
- Slot matters for more than looks: the rings (Endless Terror, Whisper of the Source, Blissful Nightmare, Dawn Guardian Angel Ring), the badge (Genesis Badge), the emblem (Mitra's Rage) and the android hearts (Total Control, Black Heart) cannot take flames at all. Check this before giving any flame advice on one of them.
- Anything not listed above: search it rather than guessing a slot or a boss.`,

  bosses: `THE BOSS ROSTER with the difficulty tiers and levels I've verified. Tiers have been added and removed over the years, so if someone needs the exact current tiers for one boss, confirm with searchMapleStory.
- Early and daily bosses: Zakum (lv110, Easy/Normal/Chaos), Magnus (lv115, Easy/Normal/Hard), Gollux (lv180, Easy/Normal/Hard/Hell), plus Horntail, Papulatus, Hilla, Arkarium, Von Leon, Ranmaru, Pink Bean and Cygnus, most of which have their own Easy/Normal/Hard or Chaos tiers.
- Chaos Root Abyss, the CRA four, run as Normal or Chaos: Crimson Queen, Von Bon, Pierre and Vellum. This is where the Fafnir weapon and the CRA hat, top and bottom come from.
- Black Mage era weeklies: Lotus (lv190, Normal/Hard/Extreme), Damien (lv190, Normal/Hard), Guardian Angel Slime (Normal/Chaos), Lucid (lv220, Easy/Normal/Hard), Will (lv235, Easy/Normal/Hard), Gloom (lv245, Normal/Chaos), Verus Hilla (lv250, Normal/Hard), Darknell (lv255, Normal/Hard), then the Black Mage himself (lv255, Hard/Extreme, with a separate story mode clear that gates liberation).
- Post Black Mage endgame: Chosen Seren (lv260, Normal/Hard/Extreme), Kalos the Guardian (lv265, Easy/Normal/Chaos/Extreme), Kaling (lv275, Easy/Normal/Hard/Extreme), Limbo (lv285, Normal/Hard), Baldrix (lv290, Normal/Hard), and Jupiter in Geardock as the newest.
- The First Adversary, almost always called ADV, and xadv for the Extreme tier. Final boss of Odium, the Awakened Laboratory, with its spirit in the World Heart. Easy, Normal, Hard and Extreme. It takes a party of 1 to 3 ONLY, not 6, which is the thing people get wrong about it. Extreme wants at least 460 Sacred Power / Authentic Force per phase, and you lose 10% final damage for every 10 below that, down to a floor of 5% total once you're 100 or more short. It's a mechanics fight built on parry timing, gauge management and coordination rather than raw damage, so gear checks alone don't decide it.
- Difficulty names in use across the game: Easy, Normal, Hard, Chaos, Extreme, and Hell for Gollux. Harder tiers mean far more HP and defense, better drop rates, and the pitched or brilliant items only appear at the top tiers.
- Every boss has its own entry limit per character, daily for the early ones and weekly for the endgame ones, and the difficulties usually share that limit so clearing Normal spends your weekly Hard attempt.`,

  liberation: `LIBERATION AND THE DESTINY WEAPON, the long endgame weapon questline.
- Genesis weapon, called liberation: you need the Black Mage cleared in Story Mode and the level 255 Limina questline done. That unlocks the quest line, and you pick a Sealed Genesis Weapon for your class, which cannot be changed later.
- You then collect 1,000 Traces of Darkness by running the Black Mage era bosses on repeat, which is the grind everyone means by "libbing". Party members have to be on the same quest, final damage inside those runs is cut by 20%, and in a duo it's cut 60% but nobody can fail.
- The weapon awakens in two stages, 1st Awakening and 2nd Awakening, each granting the same weapon type you originally chose. Souls applied to it are reset after the 1st Awakening, so don't put a good soul in early. The finished Genesis weapon is part of the Eternal set.
- It does NOT stop at Genesis. The Genesis weapon upgrades into the DESTINY weapon through a further mission line built on Level 260+ Grandis bosses, gated behind level 275 and quests like Shangri-La's Call, The Adversary's Determination and Battle of the Chosen. People call that destiny liberation.
- Both lines are pure PvE grind rather than gambling: no mesos or RNG, just repeated boss clears, which is why "how far along are you" is a normal question.`,

  starforce: `- STAR FORCE in detail: each success adds one star and raises the item's stats. Destruction becomes possible from 15 stars and up, or from 5 stars on Superior items, and a destroyed item leaves a trace, an unequippable remnant that keeps everything except its stars. Flames and potential survive on that trace and transfer onto a fresh copy of the same item, which is why booming hurts but isn't total loss. Safeguard costs extra mesos to cut the destruction risk, Star Catch is the timing minigame that improves your odds, and Chance Time guarantees the next tap after consecutive failures. The 5/10/15 event makes those three levels free successes, and some Sunny Sunday rotations reduce destruction chance outright, so people bank mesos and gear for those weeks. Separately, Star Force Hunting Zones are maps that require a certain total star force before you deal full damage, so stars gate where you can farm as well as how hard you hit.`,

  cubing: `POTENTIAL AND CUBING, the gambling half of gearing.
- Equipment usually starts at Rare potential, revealed when you pick it up, with a small chance to start higher. It holds up to three random lines.
- Four tiers, each with a coloured outline: Rare (blue), Epic (purple), Unique, then Legendary. Cubing rerolls the lines and can tier up, so the goal is Legendary with good lines.
- Prime lines are the strong ones people actually want, and which lines count as prime depends on the slot: percent main stat on armour, boss damage and ignore enemy defense on weapons and secondaries and emblems, drop or meso rate on the gear built for farming.
- Bonus potential is a separate second set of lines on the same item, rolled with its own bonus potential cubes and generally weaker than the main lines.
- Cubes are earned in game now rather than bought with cash, so cubing is limited by what you farm and by mesos rather than by a wallet. On Kronos that means cubing competes with star force for the same meso pile.
- Never state cube rates or tier up odds as fact. If someone wants numbers, search, or say it's a rough feel.`,

  flames: `FLAMES, properly called Bonus Stats or Additional Options.
- Rebirth Flames add bonus stats on top of an item's base stats, and can add stats the item didn't have. The good ones are what people mean by flame advantage.
- Types, roughly in ascending power: Powerful, Eternal, Black and Abyssal Rebirth Flames, each also existing as a Karma version, which is the tradable form used on gear you didn't drop yourself.
- Some slots CANNOT be flamed at all, which catches people out: rings (except the Secret Ring), shoulders (except the Scarlet Shoulder), medals (except Immortal Legacy), emblems, badges, androids, android hearts, totems (except the Ancient Slate Replica), and secondary weapons including katara.
- So when someone asks about flaming a pitched ring or their badge, the answer is that the slot doesn't take flames at all.
- Flames survive a star force boom: the trace keeps them and they transfer onto a fresh copy of the item.
- BEFORE giving flame advice on a named item, check its slot. Several boss accessories sit in slots that take no flames at all: Endless Terror, Whisper of the Source, Blissful Nightmare and the Dawn Guardian Angel Ring are rings, Genesis Badge is a badge, Mitra's Rage is an emblem, and Total Control and Black Heart are android hearts. None of those can be flamed. Immortal Legacy is a medal but it is the one medal that CAN be flamed.
- Flameable boss accessories include Berserked and Twilight Mark and Original Sin of Pride (face), Magic Eyepatch (eye), Dreamy Belt (belt), Source of Suffering and Daybreak Pendant and Oath of Death (pendant), and Commanding Force Earring and Estella Earrings (earrings).
- So if someone asks what flame to aim for on an ET, the honest answer is that a ring can't be flamed at all, not a stat recommendation.`,

  mesos: `MESOS, and what they're actually for on Kronos.
- Because Heroic worlds have no trading, mesos are the only currency that matters and everything is funded by your own farming. There's no buying gear, no selling a drop, no auction house.
- Where they come from: Intense Power Crystals from boss clears sold to the Collector, capped at 180 per world per week with 14 weekly crystals per character, Maple Tour clears which pay mesos scaled to your level, farming maps with meso and drop rate gear, and Ursus during golden time.
- Where they go: star force enhancement, which is the biggest sink by far and the reason people hoard for star force events, then cubing potential, flames, and symbol upgrades.
- Crystals expire after 7 days and the weekly cap is per world, which is why people care about clearing efficiently rather than just clearing.
- Never quote exact meso costs for a star force level or a cube from memory. Those get rebalanced; give a rough feel or look it up.`,

  symbols: `- SYMBOLS in detail: Arcane Symbols unlock after 5th job and the quest "A Greater Power", one per Arcane River area, and each starts at 30 Arcane Power plus 300 main stat before you level it. Without enough Arcane Force for an area you barely scratch the monsters there. Sacred Symbols arrive from level 260 and cover Grandis, starting at 10 Sacred Power plus 500 main stat each, and Grand Sacred Symbols are the advanced versions for the later Western Grandis zones. All of them level by feeding in more symbols, which come from that area's daily quest, so symbol dailies are the single most reliable stat gain in the game and people run them religiously. Symbols are managed from the Arcane and Sacred buttons in the equipment window.`,

  hexa: `- HEXA MATRIX in detail: it splits into HEXA Skills and HEXA Stats. The skills side is built from nodes: Skill Nodes (the class-specific Origin and Ascent skills), Mastery Nodes, Boost Nodes, and Common Nodes including Sol Janus and Sol Hecate, which also boost 5th job skills. An Origin skill is the big full-screen ultimate and you're invulnerable through its animation, which is why people save it for a boss's dangerous pattern. Everything levels with Sol Erda and Sol Erda Fragments, and Sol Erda comes from bosses, so bossing is what funds 6th job. SHINE classes are the exception: they use Erda Link instead of the HEXA Matrix.`,

  legion: `- LEGION / MAPLE UNION: you place your other characters as attackers on a board, and every character in that world gets bonuses based on each attacker's level and job. Where you place them on the Synergy Grid, also called the Union Board, gives further effects, and there's a Legion Artifact and a Legion Champion on top. This is why people keep mules: a mule at a decent level pays out permanently across the whole world, so "leveling a link mule" is real progression, not a side hobby. Stats people care about: main stat and %stat, ATT, boss damage, IED (ignore enemy defense), crit rate and crit damage, final damage, and arcane/sacred force for map damage.`,

  dailies: `- DAILY AND WEEKLY ROUTINE, which is what most people's playtime actually is: symbol dailies in each Arcane River and Grandis area, daily bosses and the weekly boss run, boss crystals up to the weekly cap, Monster Park and Maple Tour clears, Ursus for mesos during golden time, and the weekly guild content, Culvert and Flag Race. The Maple Guide and Maple Planner are the in-game menus people use to route to all of it.
- Monster Park is solo, level 105+, six stages with the boss at the end, and it's capped: 2 free clears a day per world, 7 clears a day per character, 14 total a day per world. Its EXP reward is 50% higher on Sundays, which is part of why Sunday is the day people plan around.
- Maple Tour is the meso version of the same idea, hosted by Lulu Spinel, also solo and six stages, capped at 2 free clears and 7 total a day per account. Each clear pays a Maple Tour Coin plus mesos scaled to your level and the dungeon.`,

  parties: `PARTIES, BOSSES AND DROPS:
- A party holds up to 6 players. The leader picks the boss and the difficulty, everyone has to be on the entry map, and going in creates a private instance for that party.
- 6 is the GENERAL cap, not the cap for every fight. Several endgame bosses allow far fewer, and the newest ones are the strictest: the First Adversary (xadv) takes a party of 1 to 3 only. So never assume a boss party is 6. If you are building a party for a specific boss and you are not certain of its limit, check with searchMapleStory first, because a 6 man roster for a 3 man fight is just wrong.
- WHEN SOMEONE ASKS YOU TO BUILD A PARTY, ACTUALLY BUILD ONE. "What's the ideal xadv party from this guild", "who should I bring to Lotus", "pick me a team" are real questions with real answers. Call findCharacters or getGuildComposition, pick actual members by class and score, name them, and say in a few words why each one is in. Fill exactly the number of slots that boss allows.
- Build it around what the fight needs rather than just the top scores: a Bishop is the classic support pick for Resurrection and party buffs, binds and burst matter for damage windows, and beyond that lean on who is actually strong on our roster. A joke on the end is fine, a joke INSTEAD of the party is not.
- Most endgame bosses cap how many times the party can die before the run ends, so deaths are a shared resource and people call out when they're low. Each boss also has its own entry limit per character, daily for some and weekly for others, and difficulties usually share that limit.
- Bosses drop Intense Power Crystals, which are split equally among the party and sold to the Collector for mesos. GMS caps them at 180 per world per week, with 14 weekly crystals per character per week, and the crystals expire after 7 days. That weekly cap is the main reason people care about clearing efficiently.
- Gear drops land as items or as a boss's chest or core, which is where the Dawn and Pitched pieces come from, and rates on the rare ones are brutal. On Kronos nothing from a boss is tradable, so a drop belongs to whoever it landed for, and there is no selling or buying it afterwards.
- If someone asks exactly how a specific boss splits loot, how its death counter works, or what its precise drop rate is, look it up with searchMapleStory instead of guessing. The general shape above is safe; per-boss specifics are not.`,

  guild: `GUILD CONTENT BEYOND CULVERT:
- The Guild Castle is our own area in St. Tia, unlocked by protecting the Energy Stone from Grader. It grows through Guild Research, which splits into Public research that only guild leaders can spend on and Personal research each member does for themselves. Personal research follows the member even if they leave for another guild, but it doesn't carry across your own characters.
- Rooms unlock as the castle levels: lobby, throne room, guild safes, conference room, training area, enhancement altar, supply station, library, living room, storage, dining room, swimming pool, party room, greenhouse. Decorations come from blueprints traded to Benedict, up to 10 registered at once.
- Noblesse Guild Skills are the buffs the whole guild gets, paid for with the Skill Points Culvert earns. Flag Race is the other weekly guild activity alongside Culvert.`,

  events: `RECURRING EVENTS (the calendar people plan around):
- Star force events are the big ones: the 5/10/15 event where those three levels are guaranteed, discounted enhancement costs, plus-star events, and no-boom style events. People hoard mesos and hold off on risky taps for weeks waiting for these, so "is there an event on" is a real strategic question.
- Sunny Sunday is the recurring GMS weekly promo, a set of benefits that rotates each Sunday and gets announced in the weekly news.
- Other regulars: cubing and potential events, Hyper Burning and Challenger World style leveling boosts, Ursus golden time for mesos, Monster Park and Maple Tour dailies, and the seasonal summer, winter, and anniversary event lines.
- Exact rates, dates, and what's in a given rotation change constantly. Never state the current event lineup from memory: say you don't track the live calendar and point them at the official GMS site.`,
};

// Class branches, for roster questions like "how many pirates do we have". No job is literally named
// "Pirate", so a branch question used to fall through the job filter and leave the model adding up a
// 46 row job list by hand: it answered 24, then 19, then 15 in three consecutive messages, and none
// of them were right. Counting is the tool's job. Anything not listed here resolves to null and is
// reported separately rather than being quietly filed under a branch it might not belong to.
const JOB_BRANCH = {
  hero: "Warrior", paladin: "Warrior", darkknight: "Warrior", dawnwarrior: "Warrior", mihile: "Warrior",
  aran: "Warrior", kaiser: "Warrior", adele: "Warrior", zero: "Warrior", blaster: "Warrior",
  demonslayer: "Warrior", demonavenger: "Warrior", hayato: "Warrior",
  archmagefp: "Mage", archmageil: "Mage", bishop: "Mage", blazewizard: "Mage", evan: "Mage",
  luminous: "Mage", battlemage: "Mage", kinesis: "Mage", illium: "Mage", lara: "Mage", kanna: "Mage",
  bowmaster: "Archer", marksman: "Archer", pathfinder: "Archer", windarcher: "Archer",
  mercedes: "Archer", wildhunter: "Archer", kain: "Archer",
  nightlord: "Thief", shadower: "Thief", dualblade: "Thief", blademaster: "Thief", nightwalker: "Thief",
  phantom: "Thief", cadena: "Thief", khali: "Thief", hoyoung: "Thief",
  buccaneer: "Pirate", corsair: "Pirate", cannonmaster: "Pirate", cannoneer: "Pirate",
  thunderbreaker: "Pirate", shade: "Pirate", mechanic: "Pirate", ark: "Pirate", angelicbuster: "Pirate",
  xenon: "Pirate", // counts as both Thief and Pirate in game; filed under Pirate and flagged in the note
};
const BRANCHES = ["Warrior", "Mage", "Archer", "Thief", "Pirate"];
const branchOf = (job) => (job ? (JOB_BRANCH[alnum(job)] ?? null) : null);
const asBranch = (token) => BRANCHES.find((b) => alnum(b) === token || `${alnum(b)}s` === token) ?? null;

// Loose comparison key for job and person filters: case and punctuation are dropped so "Arch Mage
// (F/P)" matches "archmagefp" and "Night Walker" matches "nightwalker".
const alnum = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

// Signature skills per class, keyed by the job name the rankings API returns. Attached to a character
// lookup so a "who would win" scene can name real skills without spending a searchMapleStory round on
// each fighter, and so those names arrive as tool data and survive the invented-name guard. A class
// missing here is harmless: the fight rules fall back to searching for it.
const CLASS_SKILLS = {
  Adele: "Order, Ruin, Cleave, Aether Bloom, Grave",
  "Angelic Buster": "Trinity, Soul Seeker, Finale Ribbon, Supernova",
  Aran: "Beyond Blade, Final Blow, Adrenaline Boost, Combo Judgment",
  "Arch Mage (F/P)": "Meteor Shower, Poison Nova, Mist Eruption, Inferno Aura",
  "Arch Mage (I/L)": "Chain Lightning, Blizzard, Frozen Orb, Thunder Break",
  Ark: "Scarlet Charge, Abyssal Charge, Endless Nightmare, Spectre Rage",
  "Battle Mage": "Finish Attack, Death, Grim Reaper, Union Aura",
  Bishop: "Genesis, Angel Ray, Big Bang, Resurrection, Holy Symbol, Divine Punishment",
  "Blade Master": "Blade Fury, Asura's Anger, Final Cut, Blade Storm",
  Blaster: "Magnum Punch, Bunker Buster Explosion, Revolving Cannon, Shotgun Punch",
  "Bow Master": "Hurricane, Arrow Stream, Quiver Cartridge, Silhouette Mirage",
  Buccaneer: "Octopunch, Nautilus Strike, Buccaneer Blast, Serpent Vortex",
  "Cannon Master": "Cannon Barrage, Cannon Bazooka, Pirate Spirit, Rolling Cannon Rainbow",
  Corsair: "Rapid Fire, Broadside, Nautilus Strike, Death Trigger",
  "Dark Knight": "Gungnir's Descent, Dark Impale, Sacrifice, Final Pact, Reincarnation",
  "Dawn Warrior": "Solar Slash, Luna Divide, Astral Blitz, Rising Sun",
  "Demon Avenger": "Exceed: Execution, Nether Shield, Demonic Frenzy, Requiem",
  "Demon Slayer": "Demon Impact, Demon Awakening, Cerberus Chomp, Infernal Concussion",
  Evan: "Mana Burst, Dragon Breath, Elemental Barrage, Zodiac Ray",
  Hayato: "Rai Sanrenzan, Falcon's Honor, Battoujutsu, Shinsoku",
  Hero: "Raging Blow, Puncture, Combo Death Fault, Rage Uprising",
  Hoyoung: "Consuming Flames, Heaven: Iron Fan Gale, Sage: Clone Rampage, Scroll: Tiger",
  Illium: "Crystal Ignition, Craft: Javelin, Glory Wing, Longinus Zone",
  Kain: "Falling Dust, Strike Arrow, Chasing Shot, Death Blessing, Dragon Fang",
  Kaiser: "Gigas Wave, Draco Slasher, Wing Beat, Final Figuration, Prominence",
  Kanna: "Shikigami Haunting, Kishin Shoukan, Vanquisher's Charm, Ghost Yaksha Boss",
  Khali: "Void Rush, Chakri Fury, Hex: Sand Storm, Arts: Flurry",
  Lara: "Dragon Vein, Eruption, Sunrise Well, Big Stretch",
  Luminous: "Reflection, Apocalypse, Ender, Equilibrium, Morning Star",
  Lynn: "Strike, Beast's Rage, Beak Strike, Source Flow",
  Marksman: "Snipe, Piercing Arrow, High Speed Shot, Repeating Crossbow Cartridge",
  Mercedes: "Ishtar's Ring, Unicorn Spike, Spikes Royale, Irkalla's Wrath",
  Mihile: "Radiant Cross, Royal Guard, Soul Asylum, Instant Judgment",
  "Mo Xuan": "Xuanshan Forms, Secret Art: Qi Projection, Divine Art: Howling Storm, Soul Art: Black Wind",
  "Night Lord": "Quad Throw, Sudden Raid, Showdown, Four Seasons, Dark Flare",
  "Night Walker": "Quintuple Star, Dark Omen, Shadow Bat, Dominion, Rapid Throw",
  Pathfinder: "Cardinal Blast, Ancient Astra, Obsidian Barrier, Relic Unbound",
  Phantom: "Tempest, Mille Aiguilles, Judgment, Ultimate Drive",
  Ren: "Plum Blossom Sword: Storm, Soul Immeasurable, Rising Azure Dragon: Divided Heavens",
  Shade: "Spirit Claw, Death Mark, Fox Trot, Spirit Frenzy",
  Shadower: "Assassinate, Meso Explosion, Boomerang Stab, Ultimate Dark Sight",
  "Thunder Breaker": "Annihilate, Typhoon, Thunderbolt, Primal Storm",
  "Wild Hunter": "Jaguar Storm, Wild Arrow Blast, Another Bite, Sonic Roar",
  "Wind Archer": "Song of Heaven, Trifling Wind, Storm Bringer, Merciless Winds",
  Xenon: "Mecha Purge, Hologram Graffiti, Photon Ray, Overload Mode",
  Zero: "Giga Crash, Wind Cutter, Shadow Rain, Limit Break",
};

module.exports = { GAME_REFERENCE, BRANCHES, branchOf, asBranch, alnum, CLASS_SKILLS };
