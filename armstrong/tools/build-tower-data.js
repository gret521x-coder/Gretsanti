#!/usr/bin/env node
/**
 * Builds armstrong/resources/kingdom-rush-towers.json from the fetched
 * Kingdom Rush Wiki (https://kingdomrushtd.fandom.com/wiki/Category:Towers)
 * data across all 7 games, 4 core classes, Hybrid, Special, Mercenary, and Battles.
 */
const fs = require('fs');
const path = require('path');

const DATA = {
  meta: {
    title: "Kingdom Rush Complete Towers Codex — Armstrong Edition",
    source: "https://kingdomrushtd.fandom.com/wiki/Category:Towers",
    wikiBase: "https://kingdomrushtd.fandom.com/wiki/",
    fetchedAt: "2026-11-29",
    gamesCovered: [
      { id: "kr1", name: "Kingdom Rush", year: 2011, system: "Classic 4-Pillar Branching Tree (Lv1–Lv3 + two Lv4 Specializations)" },
      { id: "krf", name: "Kingdom Rush: Frontiers", year: 2013, system: "Classic 4-Pillar Branching Tree (shared Lv1–Lv3 + two Frontier Lv4 Specializations)" },
      { id: "kro", name: "Kingdom Rush: Origins", year: 2014, system: "Elven 4-Pillar Branching Tree (Lv1–Lv3 + two Elven Lv4 Specializations)" },
      { id: "krv", name: "Kingdom Rush: Vengeance", year: 2018, system: "5-Slot Loadout Deck (22 individual Lv1–Lv4 towers)" },
      { id: "kra", name: "Kingdom Rush 5: Alliance", year: 2024, system: "5-Slot Loadout Deck (21 individual Lv1–Lv4 towers)" },
      { id: "krb", name: "Kingdom Rush: Battles", year: 2025, system: "PvP Rarity Deck (Common, Rare, Epic, Legendary cards across 4 classes)" },
      { id: "krg", name: "Kingdom Rush 6: Genesis", year: 2026, system: "Loadout Deck (16 new Lv1–Lv4 towers + 20 Classic Rush towers)" }
    ],
    summaryCounts: {
      categoryPagesTotal: 177,
      kr1Buildable: 20, kr1Special: 3,
      krfBuildable: 20, krfSpecial: 10,
      kroBuildable: 20, kroSpecial: 8,
      krvBuildable: 22, krvSpecial: 4,
      kraBuildable: 21, kraSpecial: 11,
      krbCards: 32,
      krgNewBuildable: 16, krgSpecial: 8, krgClassicRush: 20
    }
  },

  classes: {
    Ranged: {
      name: "Ranged Towers",
      wikiUrl: "https://kingdomrushtd.fandom.com/wiki/Ranged_Towers",
      damageType: "Physical (some Lv4/Hybrid towers deal Magic, Poison, or True damage)",
      targets: "Ground & Flying enemies",
      role: "Fast single-target physical DPS, anti-air coverage, low build cost, long range, critical/sniper/poison skills.",
      keyTraits: [
        "Fastest base fire rate and lowest gold cost among ranged damage towers.",
        "Mitigated by Physical Armor unless augmented with armor-shred, poison, magic arrows, or sniper instants.",
        "Never waste shots (except Musketeer Shrapnel / Crossbow Barrage): arrows retarget or strike reliably."
      ],
      starUpgrades: {
        kr1_krf: ["Salvage (90% sell refund)", "Eagle Eye (+range)", "Piercing Shots (ignore portion of physical armor)", "Far Shots (+range)", "Precision (2x damage chance)"],
        kro: ["Master Shooter (+5% dmg)", "Treesinged Bow (+range)", "Obsidian Heads (max damage against unarmored)", "Elven Training (+10% skill power)", "Bloodletting Shot (bleed on hit)"]
      }
    },
    Melee: {
      name: "Melee Towers (Barracks)",
      wikiUrl: "https://kingdomrushtd.fandom.com/wiki/Melee_Towers",
      damageType: "Physical Melee (some deal True, Magic, or Bleed)",
      targets: "Ground enemies (some Lv4/Hybrid units throw axes, spears, or rockets at Flying foes)",
      role: "Stall and cluster ground enemies on the road at a movable Rally Point so Artillery and Mages maximize AoE.",
      keyTraits: [
        "Train 1 to 3 blocking soldiers (up to 4 with Grim Cemetery) with HP, Physical Armor, and Respawn timers.",
        "Movable Rally Point lets players reposition blockers inside Artillery & Mage killzones.",
        "Soldiers regenerate health out of combat."
      ],
      starUpgrades: {
        kr1_krf: ["Defensive Stance (+10% armor)", "Boot Camp (+10% HP)", "Esprit de Corps (+20% rally range & heal rate)", "Veteran Squad (-2s respawn)", "Courage / Endurance (combat heal / +10% HP)"],
        kro: ["Elven Fencing (-10% build cost)", "Expert Tactician (+rally range)", "Enchanted Armor (+10% armor)", "Keen Edges (+2 base damage)", "mithril/Blessing (dodge/revive)"]
      }
    },
    Magic: {
      name: "Magic Towers",
      wikiUrl: "https://kingdomrushtd.fandom.com/wiki/Magic_Towers",
      damageType: "Magic (some skills deal True damage or instant-kill Disintegrate)",
      targets: "Ground & Flying enemies",
      role: "High single-target armor-piercing damage against heavily armored knights, golems, and juggernauts, plus crowd control (teleport, polymorph, curse, slow).",
      keyTraits: [
        "Ignores Physical Armor completely; mitigated only by Magic Resistance.",
        "Homing arcane bolts rarely miss fast targets.",
        "Higher cost and slower fire rate than Archers, offset by devastating burst, armor shred, summons, and teleportation."
      ],
      starUpgrades: {
        kr1_krf: ["Spell Reach (+range)", "Arcane Shatter (bolts destroy physical armor per hit)", "Hermetic Study (-10% build & upgrade cost)", "Empowered Magic (+15% spell damage)", "Slow Curse (attacks slow enemies by 50% briefly)"],
        kro: ["Crystal Gazing (+range)", "Unstable Magic (chance for triple damage)", "Alter Reality (chance to teleport enemy back)", "Eldritch Doom / Arcane Focus (+damage)"]
      }
    },
    Artillery: {
      name: "Artillery Towers",
      wikiUrl: "https://kingdomrushtd.fandom.com/wiki/Artillery_Towers",
      damageType: "Physical Area Explosion (Half-ignore armor on some explosions; True/Lightning on Tesla & Alchemist)",
      targets: "Ground enemies primarily (Tesla x104, Battle-Mecha Wasp Missiles, Rocket Riders, Goblin War Zeppelin hit Flying)",
      role: "Area-of-Effect splash devastation against dense swarms clustered by Melee Barracks.",
      keyTraits: [
        "Highest build and upgrade cost, slowest reload, massive splash radius.",
        "Excels at choke points paired with Holy Order / Knights / Earth Elementals.",
        "Specializations add homing missiles, scorched earth, shockwaves, or chain lightning."
      ],
      starUpgrades: {
        kr1_krf: ["Concentrated Fire (+attack damage)", "Range Finder (+range)", "Field Logistics (-10% build & upgrade cost)", "Industrialization (-25% special ability cost)", "Smart Targeting (no splash damage falloff)"],
        kro: ["Hardened Boulders (+damage)", "Sharp Splinters (+splash radius)", "Shock and Awe (stun chance on hit)", "Resources (-cost)"]
      }
    },
    Hybrid: {
      name: "Hybrid Towers",
      wikiUrl: "https://kingdomrushtd.fandom.com/wiki/Hybrid_Towers",
      damageType: "Mixed (Melee + Ranged / Magic / Artillery / Economy)",
      targets: "Ground & Flying (varies by mode)",
      role: "Versatile multi-role towers introduced in Vengeance, Alliance, and Genesis that either swap stances or perform two roles simultaneously.",
      examples: [
        { name: "Deep Devil's Reef", game: "krv", mix: "Magic + Melee", mode: "Simultaneous tower bolts + 2 Redspine blockers" },
        { name: "Swamp Thing", game: "krv", mix: "Melee + Ranged", mode: "Stance toggle via rally point (3000 HP behemoth vs 600-scope boulder hurler)" },
        { name: "Shaolin Temple", game: "krv", mix: "Ranged + Support", mode: "Fast monk palm strikes + Abundance gold Lion Statue" },
        { name: "Ogre Shipwreck", game: "krv", mix: "Melee + Ranged", mode: "Garrisoned Ogre/Goblin deck shooters + Muscular Wrecker on path" },
        { name: "Bog Hermit", game: "kra", mix: "Artillery + Magic", mode: "Toggles sticky explosive slime bombs vs piercing magic tongue" },
        { name: "Cannoneer Squad", game: "kra", mix: "Melee + Ranged", mode: "Deployable squad switching between close melee and mortar/musket fire" },
        { name: "Owl Riders", game: "krg", mix: "Ranged + Melee", mode: "Aerial axe thrower that dives to block when rallied onto path" },
        { name: "Ironbark Treant", game: "krg", mix: "Artillery + Melee", mode: "1100 HP uprootable guardian hurling AoE roots or pummeling on the road" },
        { name: "Gold Prospectors", game: "krg", mix: "Melee + Economy", mode: "Dwarven miners generate gold when idle and brawl nearby foes" }
      ]
    },
    Special: {
      name: "Special & Mercenary Towers",
      wikiUrl: "https://kingdomrushtd.fandom.com/wiki/Special_Towers",
      damageType: "Stage-Unique",
      targets: "Varies by stage",
      role: "Pre-placed or rubble-restored stage-exclusive towers recruiting local factions (Sylvan Elves, Imperial Guard, Sasquatch, Sunray Tower, Pirate Watchtower, Frankensteins, Dragons, Mercenary Camps)."
    }
  },

  games: {
    kr1: {
      name: "Kingdom Rush",
      towers: [
        { id: "archer_tower", name: "Archer Tower", class: "Ranged", level: 1, dmg: "4-6", rate: "0.8s", dps: 6.3, scope: 280, cost: 70, totalCost: 70, skills: [], desc: "Archers ready to strike at your enemies from a distance." },
        { id: "marksmen_tower", name: "Marksmen Tower", class: "Ranged", level: 2, dmg: "7-11", rate: "0.6s", dps: 15.0, scope: 320, cost: 110, totalCost: 180, skills: [], desc: "Marksmen shoot broadhead arrows, dealing more damage." },
        { id: "sharpshooter_tower", name: "Sharpshooter Tower", class: "Ranged", level: 3, dmg: "10-16", rate: "0.5s", dps: 26.0, scope: 360, cost: 160, totalCost: 340, skills: [], desc: "Elite archers whose composite bows extend range and fire rate." },
        { id: "rangers_hideout", name: "Rangers Hideout", class: "Ranged", level: 4, branch: "A", dmg: "13-19", rate: "0.4s", dps: 40.0, scope: 400, cost: 230, totalCost: 570, skills: ["Poison Arrows (15/30/45 true poison DoT over 3s)", "Wrath of the Forest (roots ground foes in thorns for 1-3s, 40 dmg/s)"], desc: "Masters of the bow firing a hail of arrows faster than any force in the realm." },
        { id: "musketeer_garrison", name: "Musketeer Garrison", class: "Ranged", level: 4, branch: "B", dmg: "35-65", rate: "1.5s", dps: 33.3, scope: 470, cost: 230, totalCost: 570, skills: ["Sniper Shot (20%/40%/60% instant kill or heavy true blast, 14s)", "Shrapnel Shot (area blast 60-240 close-range dmg, 9s)"], desc: "Patient marksmen armed with advanced blackpowder rifles of unmatched range." },

        { id: "militia_barracks", name: "Militia Barracks", class: "Melee", level: 1, units: 3, hp: 50, dmg: "1-3", rate: "1.0s", armor: "0% (None)", respawn: "10s", cost: 70, totalCost: 70, skills: [], desc: "Trains militia, tough soldiers that block and damage your enemies." },
        { id: "footmen_barracks", name: "Footmen Barracks", class: "Melee", level: 2, units: 3, hp: 100, dmg: "3-4", rate: "1.36s", armor: "15% (Low)", respawn: "10s", cost: 110, totalCost: 180, skills: [], desc: "Better trained and equipped with iron blades and light mail." },
        { id: "knights_barracks", name: "Knights Barracks", class: "Melee", level: 3, units: 3, hp: 150, dmg: "6-10", rate: "1.36s", armor: "30% (Medium)", respawn: "10s", cost: 160, totalCost: 340, skills: [], desc: "Professional soldiers in heavy plate armor dedicated to King Denas." },
        { id: "holy_order", name: "Holy Order", class: "Melee", level: 4, branch: "A", units: 3, hp: 200, dmg: "12-18", rate: "1.47s", armor: "50% (High)", respawn: "14s", cost: 230, totalCost: 570, skills: ["Healing Light (heals 40-180 HP, 10s)", "Shield of Valor (+15% armor to 65%)", "Holy Strike (10% chance 25-75 true AoE fire)"], desc: "Paladins whose divine protection and self-healing anchor any chokepoint." },
        { id: "barbarian_mead_hall", name: "Barbarian Mead Hall", class: "Melee", level: 4, branch: "B", units: 3, hp: 250, dmg: "16-24", rate: "1.37s", armor: "0% (None)", respawn: "10s", cost: 230, totalCost: 570, skills: ["More Axes (+10 melee damage)", "Throwing Axes (ranged 34-66 dmg vs ground & air!)", "Twister Attack (15-25% chance 25-55 AoE spin)", "Throwing Nets (slows flyers)"], desc: "Ferocious northern warriors who shred crowds and hurl axes at flying beasts." },

        { id: "mage_tower", name: "Mage Tower", class: "Magic", level: 1, dmg: "9-17", rate: "1.5s", dps: 8.7, scope: 280, cost: 100, totalCost: 100, skills: [], desc: "Mages cast armor-piercing bolts ignoring all physical protection." },
        { id: "adept_tower", name: "Adept Tower", class: "Magic", level: 2, dmg: "23-43", rate: "1.5s", dps: 22.0, scope: 320, cost: 160, totalCost: 260, skills: [], desc: "Adepts hurl enhanced bolts that tear through armor, flesh and bone." },
        { id: "wizard_tower", name: "Wizard Tower", class: "Magic", level: 3, dmg: "40-74", rate: "1.5s", dps: 38.0, scope: 360, cost: 240, totalCost: 500, skills: [], desc: "Wizards channel high-energy eldritch bolts ripping foes apart." },
        { id: "arcane_wizard", name: "Arcane Wizard", class: "Magic", level: 4, branch: "A", dmg: "76-140", rate: "2.0s", dps: 54.0, scope: 400, cost: 300, totalCost: 800, skills: ["Death Ray (disintegrates one target to dust every 20/18/16s)", "Teleport (warps up to 4-6 enemies backward down the path, 10s)"], desc: "Focuses twin crystal spires into a searing purple disintegration beam." },
        { id: "sorcerer_mage", name: "Sorcerer Mage", class: "Magic", level: 4, branch: "B", dmg: "42-78", rate: "1.5s", dps: 40.0, scope: 400, cost: 300, totalCost: 800, skills: ["Polymorph (turns enemy into harmless sheep taking double dmg, 20-16s)", "Summon Elemental (500-800 HP stone juggernaut with AoE smash)", "Curse (halves target armor for 5s + 50 true DoT)"], desc: "Commands dark transmutation, armor-shredding curses, and a towering rock elemental." },

        { id: "dwarven_bombard", name: "Dwarven Bombard", class: "Artillery", level: 1, dmg: "8-15", rate: "3.0s", dps: 3.8, scope: 320, cost: 125, totalCost: 125, skills: [], desc: "Bombards ground enemies dealing area damage in a blast radius." },
        { id: "dwarven_artillery", name: "Dwarven Artillery", class: "Artillery", level: 2, dmg: "20-40", rate: "3.0s", dps: 10.0, scope: 320, cost: 220, totalCost: 345, skills: [], desc: "Enhanced dwarven ordnance covering a wider blast zone." },
        { id: "dwarven_howitzer", name: "Dwarven Howitzer", class: "Artillery", level: 3, dmg: "30-60", rate: "3.0s", dps: 15.0, scope: 360, cost: 320, totalCost: 665, skills: [], desc: "Heavy siege barrels feared by whole legions of the dark army." },
        { id: "big_bertha", name: "500mm Big Bertha", class: "Artillery", level: 4, branch: "A", dmg: "50-100", rate: "3.5s", dps: 21.4, scope: 360, cost: 400, totalCost: 1065, skills: ["Dragonbreath Launcher (global homing missile 140-260 dmg, never misses)", "Cluster Launcher (drops 3/5/7 bomblets dealing 60-80 dmg each)"], desc: "The largest piece of siege artillery ever forged by dwarven hands." },
        { id: "tesla_x104", name: "Tesla x104", class: "Artillery", level: 4, branch: "B", dmg: "60-110", rate: "2.2s", dps: 38.6, scope: 330, cost: 375, totalCost: 1040, skills: ["Supercharged Bolt (chains up to 4/5 targets, hits air & ground!)", "Overcharge (static aura deals 10-40 AoE damage around the coil on every shot)"], desc: "Dwarven engineering at its finest, harnessing storm bolts across ground and sky." }
      ],
      specialTowers: [
        { id: "sylvan_elf_hall", name: "Sylvan Elf Hall", role: "Recruits up to 4 Sylvan Elves (melee + ranged bow hybrid)" },
        { id: "sasquatch_cave", name: "Sasquatch Cave", role: "Thaws the mighty Sasquatch blocker on Glacial Heights (400g)" },
        { id: "sunray_tower", name: "Sunray Tower", role: "Tap-charged solar obelisk firing vaporizing beams on Stormcloud Temple" }
      ]
    },

    krf: {
      name: "Kingdom Rush: Frontiers",
      towers: [
        { id: "crossbow_fort", name: "Crossbow Fort", class: "Ranged", level: 4, branch: "A", dmg: "15-23", rate: "0.5s", dps: 38.0, scope: 396, cost: 230, totalCost: 570, skills: ["Barrage (6-10 rapid bolts, 30-40 dmg each)", "Falconer (+10-20% range aura to nearby towers + crit bonus)"], desc: "Rapid-fire repeating crossbows whose trained falcon boosts neighboring towers' reach." },
        { id: "tribal_axethrowers", name: "Tribal Axethrowers", class: "Ranged", level: 4, branch: "B", dmg: "25-40", rate: "0.8s", dps: 40.6, scope: 358, cost: 230, totalCost: 570, skills: ["Totem of Weakness (+40% damage taken by enemies in aura)", "Totem of Spirits (silences enemy magic & spells in aura)"], desc: "Jungle warriors hurling heavy axes alongside debuffing spirit totems." },
        { id: "assassins_guild", name: "Assassin's Guild", class: "Melee", level: 4, branch: "A", units: 3, hp: 200, dmg: "10-14", rate: "1.0s", armor: "0% (50-70% Dodge!)", respawn: "8s", cost: 230, totalCost: 570, skills: ["Sneak Attack (20-70 dmg + instant kill chance)", "Counterattack (dodge & strike for 20-40 dmg)", "Pickpocket (steals gold per hit!)"], desc: "Stealthy rogues who evade blows, assassinate elites, and pickpocket gold." },
        { id: "knights_templar", name: "Knights Templar", class: "Melee", level: 4, branch: "B", units: 3, hp: 250, dmg: "20-30", rate: "2.43s", armor: "40% (Medium)", respawn: "15s", cost: 230, totalCost: 570, skills: ["Toughness (+50/100/150 HP up to 400 HP!)", "Arterial Strike (75-225 bleed over 3s)", "Holy Grail (20-40% chance to revive on death)"], desc: "Unbreakable desert crusaders with colossal health pools and resurrection." },
        { id: "archmage_tower", name: "Archmage Tower", class: "Magic", level: 4, branch: "A", dmg: "60-120", rate: "1.5s", dps: 60.0, scope: 396, cost: 300, totalCost: 800, skills: ["Twister (whirlwind pushes 5-7 enemies back along path)", "Critical Mass (35% splash explosion on bolts); stores up to 3 bolts when idle!"], desc: "Stores arcane bolts while idle to unleash devastating salvos and path-sweeping twisters." },
        { id: "necromancer_tower", name: "Necromancer Tower", class: "Magic", level: 4, branch: "B", dmg: "20-70", rate: "1.0s", dps: 45.0, scope: 396, cost: 300, totalCost: 800, skills: ["Summon Death Rider (mounted skeletal commander aura)", "Pestilence (poison cloud true DoT area); passively raises Skeletons/Skeleton Knights from slain foes!"], desc: "Fast-firing dark mage raising an endless legion of skeletons from fallen enemies." },
        { id: "dwaarp", name: "DWAARP", class: "Artillery", level: 4, branch: "A", dmg: "25-45", rate: "3.0s", dps: 11.7, scope: 360, cost: 400, totalCost: 1065, skills: ["Core Drill (instant subterranean impale kill on 1 target)", "Furnace Blast (100-250 true burn DoT around tower); hits ALL ground enemies in range!"], desc: "Tectonic earthquake rig slamming every ground enemy within its entire radius simultaneously." },
        { id: "battle_mecha", name: "Battle-Mecha T200", class: "Artillery", level: 4, branch: "B", dmg: "25-55", rate: "1.0s", dps: 40.0, scope: 350, cost: 375, totalCost: 1040, skills: ["Wasp Missiles (2-4 long-range anti-air/ground homing rockets)", "Waste Disposal (70% oil slick slow on road)"], desc: "Mobile dwarven walking mech saturating the road with rapid bombardments and homing Wasp Missiles." }
      ],
      specialTowers: [
        "Mercenary Camp", "Pirate Watchtower", "Pirate Cannon", "Legionnaire Academy",
        "Genie Bottler", "Dwarf Hall", "Dwarf Bastion", "Amazon Hut", "Spear Maiden Hut", "Frankenstein's Tower"
      ]
    },

    kro: {
      name: "Kingdom Rush: Origins",
      towers: [
        { id: "hunter_arbor", name: "Hunter Arbor", class: "Ranged", level: 1, dmg: "2-5", rate: "0.7s", dps: 5.0, scope: 320, cost: 70, totalCost: 70, skills: [], desc: "Elven tree-perch bowmen firing swift double-fletched shafts." },
        { id: "watcher_arbor", name: "Watcher Arbor", class: "Ranged", level: 2, dmg: "4-9", rate: "0.6s", dps: 10.8, scope: 360, cost: 110, totalCost: 180, skills: [], desc: "Keen-eyed watchers guarding the borders of the Elven Woods." },
        { id: "sentinel_arbor", name: "Sentinel Arbor", class: "Ranged", level: 3, dmg: "5-11", rate: "0.4s", dps: 20.0, scope: 400, cost: 160, totalCost: 340, skills: [], desc: "Lightning-fast elven sentinels raining arrows from ancient boughs." },
        { id: "arcane_archers", name: "Arcane Archers", class: "Ranged", level: 4, branch: "A", dmg: "22-36", rate: "0.8s", dps: 36.3, scope: 400, cost: 230, totalCost: 570, skills: ["Burst Arrows (80/160/240 magic AoE explosion)", "Slumber Arrows (puts target to sleep for 4s); arrows shred Magic Resistance!"], desc: "Imbues arrows with pure arcane energy that shreds magic resistance and bursts in AoE." },
        { id: "golden_longbows", name: "Golden Longbows", class: "Ranged", level: 4, branch: "B", dmg: "45-60 (long) / 15-30 (short)", rate: "1.5s", dps: 35.0, scope: 600, cost: 275, totalCost: 615, skills: ["Crimson Sentence (chance to execute target instantly)", "Hunter's Mark (doubles all damage taken by marked target for 5-15s)"], desc: "Legendary elven snipers with colossal 600 range and boss-melting Hunter's Mark." },

        { id: "defender_barracks", name: "Defender Barracks", class: "Melee", level: 1, units: 3, hp: 50, dmg: "1-4", rate: "1.0s", armor: "30% (Medium)", respawn: "14s", cost: 100, totalCost: 100, skills: [], desc: "Armored elven defenders skilled in swordplay." },
        { id: "warden_barracks", name: "Warden Barracks", class: "Melee", level: 2, units: 3, hp: 90, dmg: "3-7", rate: "1.0s", armor: "40% (Medium)", respawn: "14s", cost: 160, totalCost: 260, skills: [], desc: "Disciplined elven wardens holding the woodland roads." },
        { id: "ranger_barracks", name: "Ranger Barracks", class: "Melee", level: 3, units: 3, hp: 140, dmg: "8-12", rate: "1.0s", armor: "50% (High)", respawn: "14s", cost: 250, totalCost: 510, skills: [], desc: "Dual-blade rangers blending heavy elven mail with swift strikes." },
        { id: "bladesinger_hall", name: "Bladesinger Hall", class: "Melee", level: 4, branch: "A", units: 3, hp: 200, dmg: "10-14", rate: "1.0s", armor: "50% (High)", respawn: "15s", cost: 275, totalCost: 785, skills: ["Parry (invulnerability frames)", "Blade Dance (2-4 invulnerable AoE slashes)", "Swirling Edge (+attack speed & +5 dmg)"], desc: "Graceful sword-dancers who parry lethal blows and vanish into invulnerable Blade Dances." },
        { id: "forest_keepers", name: "Forest Keepers", class: "Melee", level: 4, branch: "B", units: 2, hp: 300, dmg: "24-36", rate: "1.3s", armor: "0% (None)", respawn: "12s", cost: 300, totalCost: 810, skills: ["Circle of Life (AoE heal)", "Eerie Gardener (bramble slow & damage)", "Ancient Oak Spear (70/115/160 TRUE damage spear throw!)"], desc: "Centaur-like guardians of the wild hurling true-damage oak spears and healing allies." },

        { id: "mystic_dais", name: "Mystic Dais", class: "Magic", level: 1, dmg: "8-12 (x2)", rate: "1.5s", dps: 13.3, scope: 280, cost: 100, totalCost: 100, skills: [], desc: "Twin-bolt elven spellweavers standing atop runic stone." },
        { id: "arcanist_dais", name: "Arcanist Dais", class: "Magic", level: 2, dmg: "18-30", rate: "1.5s", dps: 16.0, scope: 320, cost: 160, totalCost: 260, skills: [], desc: "Focused elven arcanists channeling starfire bolts." },
        { id: "eldritch_dais", name: "Eldritch Dais", class: "Magic", level: 3, dmg: "34-56", rate: "1.5s", dps: 30.0, scope: 360, cost: 250, totalCost: 510, skills: [], desc: "Masters of ancient elven high sorcery." },
        { id: "wild_magus", name: "Wild Magus", class: "Magic", level: 4, branch: "A", dmg: "8-16 (ramping)", rate: "0.3s", dps: 40.0, scope: 360, cost: 300, totalCost: 810, skills: ["Eldritch Doom (explodes target into 80-340 AoE blast)", "Ward of Disruption (silences up to 3/6 enemies); consecutive hits ramp bonus damage!"], desc: "Machine-gun primal mage whose rapid bolts ramp damage exponentially on the same target." },
        { id: "high_elven_mage", name: "High Elven Mage", class: "Magic", level: 4, branch: "B", dmg: "41-74 (split)", rate: "1.5s", dps: 38.3, scope: 360, cost: 300, totalCost: 810, skills: ["Timelapse (phases enemies out of battle dealing damage)", "Arcane Sentinel (orbiting drones auto-fire across massive range)"], desc: "Noble spellcaster commanding orbiting Arcane Sentinels and time-banishing spheres." },

        { id: "rock_thrower", name: "Stone Circle", class: "Artillery", level: 1, dmg: "7-12", rate: "3.0s", dps: 3.2, scope: 300, cost: 125, totalCost: 125, skills: [], desc: "Druids levitating and hurling enchanted boulders." },
        { id: "stone_druid", name: "Boulder Circle", class: "Artillery", level: 2, dmg: "18-30", rate: "3.0s", dps: 8.0, scope: 340, cost: 220, totalCost: 345, skills: [], desc: "Greater stone circle crushing tight enemy packs." },
        { id: "menhir_druid", name: "Menhir Circle", class: "Artillery", level: 3, dmg: "30-50", rate: "3.0s", dps: 13.3, scope: 380, cost: 320, totalCost: 665, skills: [], desc: "Monolithic druids commanding massive runestones." },
        { id: "arch_druid_henge", name: "Arch-Druid Henge", class: "Artillery", level: 4, branch: "A", dmg: "30-50 (stores 3)", rate: "1.7s", dps: 23.5, scope: 380, cost: 375, totalCost: 1040, skills: ["Sylvan Curse (transfers 35/70/100% of damage onto nearby foes)", "Runed Bears (summons up to 2 mighty 250 HP armored spirit bears)"], desc: "Pre-loads three floating boulders and summons armored Runed Bears to hold the line." },
        { id: "weirdwood", name: "Weirdwood", class: "Artillery", level: 4, branch: "B", dmg: "62-106", rate: "3.5s", dps: 24.0, scope: 420, cost: 400, totalCost: 1065, skills: ["Fiery Nut (burning ground AoE 130-390 dmg)", "Clobber (125 true-damage ground slam + stun)"], desc: "Ancient awakened treant hurling flaming nuts and slamming the earth around its roots." }
      ],
      specialTowers: [
        "bastion (Galadrian's Bastion)", "Sorcerer's Stone", "Renegade Post", "Gnome Garden",
        "Red Dragon Perch", "Black Dragon Perch", "Ewok Hut (Awok Hut)", "Gryphon Rider Eyrie"
      ]
    },

    krv: {
      name: "Kingdom Rush: Vengeance",
      towers: [
        { id: "shadow_archers", name: "Shadow Archers", class: "Ranged", availability: "Free", lv4Dmg: "24-36", rate: "0.7s", scope: 400, totalCost: 670, skills: ["Shadow Mark (infinite arrow)", "Blade of Demise (instant assassinate)", "Crow's Nest (crow pet DoT)"] },
        { id: "goblirangs", name: "Goblirangs", class: "Ranged", availability: "Free", lv4Dmg: "25-45 (piercing)", rate: "1.4s", scope: 350, totalCost: 700, skills: ["Biggarangs", "Headache (stun)", "Angry Bees (true DoT swarm)"] },
        { id: "bone_flingers", name: "Bone Flingers", class: "Ranged", availability: "Free", lv4Dmg: "14-34", rate: "0.6s", scope: 300, totalCost: 500, skills: ["The Walking Dead (Skeleton Warriors)", "Got Milk? (+dmg)", "Summon Bonemaw (bone golem)"] },
        { id: "orc_warriors_den", name: "Orc Warriors Den", class: "Melee", availability: "Free", units: 3, hp: 200, lv4Dmg: "9-14", armor: "20%", totalCost: 570, skills: ["Battleborn (heal)", "Bloodlust (+dmg)", "Seal of Blood (Captain promotion)"] },
        { id: "dark_knights", name: "Dark Knights", class: "Melee", availability: "Free", units: 2, hp: 240, lv4Dmg: "12-36", armor: "75%", totalCost: 750, skills: ["Brutal Strike (instant kill/true dmg)", "Armor of Thorns (reflect)", "Impervious (invulnerability shield)"] },
        { id: "elite_harassers", name: "Elite Harassers", class: "Melee", availability: "Free", units: 2, hp: 220, lv4Dmg: "25-35 (melee & bow)", armor: "0% (30% dodge)", totalCost: 700, skills: ["Backstab", "Arrow Storm", "Fury of the Twilight (spectral afterlife)"] },
        { id: "infernal_mage", name: "Infernal Mage", class: "Magic", availability: "Free", lv4Dmg: "78-134", rate: "1.8s", scope: 350, totalCost: 830, skills: ["Affliction (armor/MR shred rune)", "Infernal Portal (teleport)", "Lava Fissures (AoE eruptions)"] },
        { id: "specters_mausoleum", name: "Specters Mausoleum", class: "Magic", availability: "Free", lv4Dmg: "48-71 (stores 3)", rate: "1.45s", scope: 350, totalCost: 640, skills: ["Gargoyles (2 stone blockers)", "Spectral Communion (+2 stored souls)", "Possession (mind-control enemy!)"] },
        { id: "orc_shaman", name: "Orc Shaman", class: "Magic", availability: "Free", lv4Dmg: "40-220 (AoE static)", rate: "2.3s", scope: 370, totalCost: 900, skills: ["Healing Roots (heals allies)", "Meteor Shower (stun + burn)", "Static Shock"] },
        { id: "rocket_riders", name: "Rocket Riders", class: "Artillery", availability: "Free", lv4Dmg: "74-104", rate: "2.8s", scope: 400, totalCost: 920, skills: ["Minefield", "Nitro Boosters (long-range strike)", "Defective Engines"] },
        { id: "melting_furnace", name: "Melting Furnace", class: "Artillery", availability: "Free", lv4Dmg: "44-52 (quake all in range)", rate: "4.0s", scope: 320, totalCost: 850, skills: ["Red Hot Coal", "Burning Heat (+tower damage aura)", "Abrasive Heat (stun)"] },
        { id: "grim_cemetery", name: "Grim Cemetery", class: "Melee", availability: "Premium", units: 4, hp: 240, lv4Dmg: "4-10", armor: "0%", totalCost: 490, skills: ["Cold Grip", "Better Zombies", "Bloated Corpses"] },
        { id: "rotten_forest", name: "Rotten Forest", class: "Artillery", availability: "Premium", lv4Dmg: "7 (per 0.4s tick)", rate: "0.4s", scope: 280, totalCost: 670, skills: ["Root Network", "Fog of Despair (miss chance)", "Evil Ents (2 blockers)"] },
        { id: "wicked_sisters", name: "Wicked Sisters", class: "Magic", availability: "Premium", lv4Dmg: "78-182 (poison/magic toggle)", rate: "2.5s", scope: 300, totalCost: 830, skills: ["Frogger (polymorph)", "Hex Totem (silence)", "Broomstick"] },
        { id: "blazing_gem", name: "Blazing Gem", class: "Magic", availability: "Premium", lv4Dmg: "14-22 -> 44-65 -> instant pop", rate: "0.4s", scope: 320, totalCost: 980, skills: ["Destructo-Ray", "Unstable Power (explode on kill)"] },
        { id: "goblin_war_zeppelin", name: "Goblin War Zeppelin", class: "Artillery", availability: "Premium", lv4Dmg: "50-100 (movable gunship)", rate: "1.36s", scope: 210, totalCost: 1080, skills: ["Goblin Scout", "Barrel Bomb", "Tar Capacity"] },
        { id: "deep_devils_reef", name: "Deep Devil's Reef", class: "Hybrid", availability: "Premium", lv4Dmg: "60-105 magic + 2 Redspines", rate: "1.5s", scope: 300, totalCost: 860, skills: ["Net Throw", "Storm Tower", "Captain's Watch"] },
        { id: "swamp_thing", name: "Swamp Thing", class: "Hybrid", availability: "Premium", lv4Dmg: "90-100 ranged / 50-90 melee (3000 HP!)", rate: "2.1s", scope: 600, totalCost: 770, skills: ["Smash! (instant kill)", "Blinding Liquid", "Carnivore (regen)"] },
        { id: "shaolin_temple", name: "Shaolin Temple", class: "Hybrid", availability: "Premium", lv4Dmg: "14-26 (fast monk strikes)", rate: "1.4s", scope: 320, totalCost: 680, skills: ["Dragon Warrior", "Dim Mak", "Abundance Lion (+gold per kill)"] },
        { id: "ignis_altar", name: "Ignis Altar", class: "Artillery", availability: "Premium", lv4Dmg: "8 + lava pools", rate: "3.5s", scope: 300, totalCost: 800, skills: ["Scorched Earth", "Elder Fire Elemental", "Consume"] },
        { id: "sandworm_hollow", name: "Sandworm Hollow", class: "Artillery", availability: "Hammerhold DLC", lv4Dmg: "18 AoE tremors", rate: "6.0s", scope: 300, totalCost: 950, skills: ["Tremors", "Spitter Worms", "Shai-Hulud Devour (AoE instant-eat!)"] },
        { id: "ogre_shipwreck", name: "Ogre Shipwreck", class: "Hybrid", availability: "Pirate Kings DLC", lv4Dmg: "28-40 musket + 585 HP Ogre Wrecker", rate: "1.5s", scope: 320, totalCost: 800, skills: ["Muscular Wrecker", "Rifle Goblin Crew"] }
      ],
      specialTowers: ["Juggernaut Constructor", "Troll Mercenaries", "Witch's Hut", "Corsair Brotherhood"]
    },

    kra: {
      name: "Kingdom Rush 5: Alliance",
      towers: [
        { id: "royal_archers", name: "Royal Archers", class: "Ranged", availability: "Free", lv4Dmg: "26-38", rate: "0.8s", scope: 200, totalCost: 580, skills: ["Armor Piercer (heavy shot + armor shred)", "Rapacious Hunter (eagle dive)"] },
        { id: "paladin_covenant", name: "Paladin Covenant", class: "Melee", availability: "Free", units: 3, hp: 180, lv4Dmg: "10-14", armor: "40%", totalCost: 620, skills: ["Lead by Example (Captain banner)", "Healing Prayer"] },
        { id: "arcane_wizard_kra", name: "Arcane Wizard", class: "Magic", availability: "Free", lv4Dmg: "70-132", rate: "2.0s", scope: 186, totalCost: 760, skills: ["Disintegrate Ray", "Empowerment Aura (+damage to nearby towers)"] },
        { id: "tricannon", name: "Tricannon", class: "Artillery", availability: "Free", lv4Dmg: "28-42 (x3 shells)", rate: "3.0s", scope: 180, totalCost: 980, skills: ["Bombardment (carpet volley)", "Overheat (scorched earth)"] },
        { id: "arborean_emissary", name: "Arborean Emissary", class: "Magic", availability: "Free", lv4Dmg: "17-32 (+damage taken mark)", rate: "1.2s", scope: 220, totalCost: 630, skills: ["Gift of Nature (heals allies + gold)", "Thorn Grasp (AoE root)"] },
        { id: "demon_pit", name: "Demon Pit", class: "Melee", availability: "Free", units: 3, hp: 25, lv4Dmg: "12-18 (explode on death)", armor: "0%", totalCost: 720, skills: ["Big Guy (armored Big Demon)", "Hellish Spill"] },
        { id: "ballista_outpost", name: "Ballista Outpost", class: "Ranged", availability: "Free", lv4Dmg: "25-38 (x5 burst)", rate: "2.5s", scope: 210, totalCost: 660, skills: ["Final Nail (stun giant bolt)", "Scrap Bomb"] },
        { id: "dwarven_flamespitter", name: "Dwarven Flamespitter", class: "Artillery", availability: "Free", lv4Dmg: "32-60 + continuous flame cone", rate: "3.0s", scope: 180, totalCost: 960, skills: ["Blazing Trail", "Fire Hazard Pillars"] },
        { id: "rocket_gunners", name: "Rocket Gunners", class: "Melee", availability: "Free", units: 2, hp: 100, lv4Dmg: "40-60 (takeoff/land toggle!)", armor: "25%", totalCost: 700, skills: ["Sting Missiles", "Phosphoric Charges"] },
        { id: "eldritch_channeler", name: "Eldritch Channeler", class: "Magic", availability: "Free", lv4Dmg: "248 (chain beam)", rate: "4.7s", scope: 180, totalCost: 850, skills: ["Power Overflow (chains multiple targets)", "Mutation Polymorph"] },
        { id: "elven_stargazer", name: "Elven Stargazer", class: "Magic", availability: "Premium", lv4Dmg: "34-52 (x5 stars)", rate: "2.0s", scope: 200, totalCost: 890, skills: ["Event Horizon (teleport)", "Rising Star"] },
        { id: "necromancer_kra", name: "Necromancer", class: "Magic", availability: "Premium", lv4Dmg: "36-68", rate: "1.5s", scope: 200, totalCost: 700, skills: ["Death Rider", "Undying Totem"] },
        { id: "battle_brewmasters", name: "Battle Brewmasters", class: "Artillery", availability: "Premium", lv4Dmg: "60-90 + intoxicate miss debuff", rate: "3.0s", scope: 170, totalCost: 920, skills: ["Bad Batch", "fortified/Golden Brew"] },
        { id: "grim_wraiths", name: "Grim Wraiths", class: "Melee", availability: "Premium", units: 2, hp: 100, lv4Dmg: "16-24 (swap coffin teleport!)", armor: "60%", totalCost: 760, skills: ["Soul Collector", "Ghostly Guard"] },
        { id: "dune_sentinels", name: "Dune Sentinels", class: "Ranged", availability: "Premium", lv4Dmg: "16-25 (bouncing chakrams)", rate: "0.8s", scope: 180, totalCost: 620, skills: ["Bounty Hunt (+gold)", "Whirling Blades"] },
        { id: "bog_hermit", name: "Bog Hermit", class: "Hybrid", availability: "Premium", lv4Dmg: "45-59 art / 47-63 magic", rate: "2.5s", scope: 240, totalCost: 800, skills: ["Sticky Bomb", "Swallow Whole (instant eat)"] },
        { id: "twilight_longbows", name: "Twilight Longbows", class: "Ranged", availability: "Premium", lv4Dmg: "134-146 (+permanent kill scaling!)", rate: "2.0s", scope: 300, totalCost: 640, skills: ["Harasser Guard Squad", "Thrill of the Hunt"] },
        { id: "hermit_toad_surge", name: "Surge Colossus", class: "Artillery", availability: "Colossal Dwarfare DLC", lv4Dmg: "9-12 bouncing arcs", rate: "0.6s", scope: 160, totalCost: 740, skills: ["Lightning Rod", "Overload"] },
        { id: "cannoneer_squad", name: "Cannoneer Squad", class: "Hybrid", availability: "Arachnophobia DLC", units: 3, hp: 140, lv4Dmg: "17-26", armor: "30%", totalCost: 670, skills: ["Mortar Volley", "Grapeshot"] },
        { id: "bamboo_masters", name: "Bamboo Masters", class: "Melee", availability: "Wukong's Journey DLC", units: 3, hp: 170, lv4Dmg: "25-30 (elemental spirits)", armor: "0%", totalCost: 740, skills: ["Fire/Water/Earth Chi"] },
        { id: "dragon_hatchery", name: "Dragon Hatchery", class: "Magic", availability: "Dragonspires DLC", lv4Dmg: "26-34 + hatchling flights", rate: "2.0s", scope: 250, totalCost: 765, skills: ["Mother's Fury", "Scorching Nest"] }
      ],
      specialTowers: [
        "Arborean Gatherer", "Heart of the Bog", "Renegade Outpost", "Corrupted Den",
        "Wicked Sisters Cauldron", "Ancient Golem", "Dwarven Forge", "Spider Nest",
        "Monkey Shrine", "Celestial Furnace", "Draconic Shrine"
      ]
    },

    krb: {
      name: "Kingdom Rush: Battles",
      rarities: {
        Common: [
          { name: "Archer Tower", class: "Ranged" },
          { name: "Rangers Hideout", class: "Ranged" },
          { name: "Musketeer Garrison", class: "Ranged" },
          { name: "Paladin Barracks", class: "Melee" },
          { name: "Barbarian Mead Hall", class: "Melee" },
          { name: "Mage Tower", class: "Magic" },
          { name: "Sorcerer Mage", class: "Magic" },
          { name: "Dwarven Artillery", class: "Artillery" }
        ],
        Rare: [
          { name: "Royal Archers", class: "Ranged" },
          { name: "Archery Scouts", class: "Ranged" },
          { name: "Hunter Outpost", class: "Ranged" },
          { name: "Holy Sanctuary", class: "Melee" },
          { name: "Flute Enchanter", class: "Magic" },
          { name: "Glacial Druid", class: "Artillery" },
          { name: "Tesla x104", class: "Artillery" }
        ],
        Epic: [
          { name: "Crossbow Fort", class: "Ranged" },
          { name: "Assassin's Guild", class: "Melee" },
          { name: "Rocket Gunners", class: "Melee" },
          { name: "Crimson Manor", class: "Melee" },
          { name: "Archmage", class: "Magic" },
          { name: "Arcane Wizard", class: "Magic" },
          { name: "Necromancer", class: "Magic" },
          { name: "DWAARP", class: "Artillery" }
        ],
        Legendary: [
          { name: "Twilight Longbows", class: "Ranged" },
          { name: "Elephant Stompguard", class: "Melee" },
          { name: "Denas Bastion", class: "Melee" },
          { name: "Blazing Gem", class: "Magic" },
          { name: "Cursed Altar", class: "Magic" },
          { name: "Genie's Domains", class: "Magic" },
          { name: "Witches Coven", class: "Magic" },
          { name: "Battle Mecha", class: "Artillery" },
          { name: "Sandworm Hollow", class: "Artillery" }
        ]
      }
    },

    krg: {
      name: "Kingdom Rush 6: Genesis",
      towers: [
        { id: "archer_garrison", name: "Archer Garrison", class: "Ranged", availability: "Free", stages: ["4-6", "9-13", "13-18", "16-26"], rate: "1.0s -> 0.6s", range: "165 -> 220", costs: [70, 100, 150, 230], skills: ["Spot Weakness", "Eye in the Sky", "Tendon Pierce", "Arrow Frenzy"] },
        { id: "elven_elite_ranger", name: "Elven Elite Ranger", class: "Ranged", availability: "Free", stages: ["6-10", "16-24", "32-42", "52-66"], rate: "1.5s", range: "190 -> 235", costs: [80, 120, 180, 260], skills: ["Poison-Tip Arrow", "Bramble Shot", "Woodland Trick", "Merciless Aim"] },
        { id: "cursed_crossbows", name: "Cursed Crossbows", class: "Ranged", availability: "Free", stages: ["2-5 (x3)", "6-10 (x3)", "12-18 (x3)", "18-28 (x3)"], rate: "2.03s", range: "160 -> 190", costs: [90, 110, 170, 250], skills: ["Corrupt Frenzy", "Fear Factor", "Cursed Bolt", "Spectral Knight"] },
        { id: "sentry_watchtower", name: "Sentry Watchtower", class: "Ranged", availability: "Premium", stages: ["26-34", "65-80", "114-144", "174-218"], rate: "7.0s", range: "Global (>150 min)", costs: [100, 140, 180, 250], skills: ["Battle Momentum", "Mortal Wound", "Guardian Hound", "Triple Tap"] },
        { id: "owl_riders", name: "Owl Riders", class: "Hybrid", availability: "Premium", stages: ["6-10 (x2)", "15-25 (x2)", "28-45 (x2)", "48-75 (x2)"], rate: "2.13s", range: "160 (rally 220)", costs: [90, 130, 190, 280], skills: ["Owl Death Dive", "Hunter's Screech", "Long Shots", "Repelling Gale"] },
        { id: "knights_order", name: "Knights Order", class: "Melee", availability: "Free", stages: ["2-4 (40 HP)", "3-5 (80 HP)", "6-9 (120 HP)", "9-13 (180 HP, 40% armor)"], rate: "12s respawn", range: "Rally", costs: [70, 120, 180, 250], skills: ["Resilience", "Inspired Protectors", "Honor The Fallen", "Last Stand"] },
        { id: "gold_prospectors", name: "Gold Prospectors", class: "Hybrid", availability: "Free", stages: ["3-5 (40 HP)", "4-7 (60 HP)", "7-11 (90 HP)", "10-16 (120 HP + passive gold mining!)"], rate: "Mines gold idle", range: "Rally", costs: [120, 160, 220, 280], skills: ["Mad Spelunkers", "Tunnel Blast", "Reserve Miners", "Gold Rush"] },
        { id: "wildcat_huntresses", name: "Wildcat Huntresses", class: "Hybrid", availability: "Premium", stages: ["3-5 (80 HP)", "7-10 (120 HP)", "10-14 (160 HP)", "16-20 (220 HP, 2 units)"], rate: "10s respawn", range: "Rally + Bow", costs: [80, 130, 190, 260], skills: ["Silver Knife", "Grievous Bite", "Raining Arrows", "Sneaky Panthers"] },
        { id: "ironbark_treant", name: "Ironbark Treant", class: "Hybrid", availability: "Premium", stages: ["8-12 (500 HP)", "19-29 (700 HP)", "33-50 (900 HP)", "50-75 art / 56-84 melee (1100 HP)"], rate: "4.03s / 3.0s", range: "200 + Uproot", costs: [140, 180, 230, 280], skills: ["Living Bark", "Entangling Roots", "Seismic Slam", "Ancient Canopy"] },
        { id: "scholar_mage", name: "Scholar Mage", class: "Magic", availability: "Free", stages: ["6-9 (x2)", "14-24 (x2)", "24-43 (x2)", "36-66 (x2)"], rate: "2.0s", range: "160 -> 190", costs: [100, 140, 210, 280], skills: ["Tome Of Flames", "Scroll Of Knowledge", "Spare Copies", "Arcane Meteor"] },
        { id: "sunray_master", name: "Sunray Master", class: "Magic", availability: "Free", stages: ["1-3 burst / 3-5 ray", "3-7 / 7-12", "5-13 / 13-21", "9-16 burst / 20-32 solar beam"], rate: "0.27s / 4.4s", range: "160 -> 190", costs: [110, 150, 220, 280], skills: ["Solar Flare", "Blinding Glare", "Prismatic Focus", "Supernova"] },
        { id: "light_priestess", name: "Light Priestess", class: "Magic", availability: "Free", stages: ["5-10 (+10% ward)", "13-24 (+15%)", "25-46 (+20%)", "37-69 (+25% ally armor & MR)"], rate: "1.58s", range: "165 -> 195", costs: [90, 130, 200, 260], skills: ["Sanctuary", "Circle Of Silence", "Panacea", "Avatar of Light"] },
        { id: "arcane_forger", name: "Arcane Forger", class: "Magic", availability: "Premium", stages: ["8-14", "18-36", "38-58", "56-88 (stores 3 AoE discs)"], rate: "2.9s", range: "160 -> 190", costs: [120, 160, 220, 280], skills: ["Runic Anvil", "Shatter Disc", "Overheated Steel", "Masterwork Arsenal"] },
        { id: "royal_catapult", name: "Royal Catapult", class: "Artillery", availability: "Free", stages: ["14-19", "32-44", "50-78", "78-120"], rate: "4.75s", range: "250 -> 300", costs: [110, 160, 220, 290], skills: ["Tarred Zone", "Powerball", "Secure The Area", "Blazing Ball"] },
        { id: "dwarven_culverin", name: "Dwarven Culverin", class: "Artillery", availability: "Free", stages: ["10-14", "25-33", "45-59", "70-90"], rate: "3.03s", range: "180", costs: [130, 180, 240, 310], skills: ["Full Throttle", "Sharp Pellets", "Sulfur Blast", "Fiery Fumes"] },
        { id: "alchemist_shack", name: "Alchemist Shack", class: "Artillery", availability: "Premium", stages: ["1-2/tick", "2-3/tick", "3-4/tick", "4-5 true-dmg pool/0.3s + 40% slow"], rate: "3.74s", range: "175", costs: [100, 150, 220, 300], skills: ["Sticky Spillage", "Test Subject", "Perfected Formula", "Volatile Catalyst"] }
      ],
      specialTowers: [
        "Dwarven Crane", "Footman Tent", "Linirean Encampment", "Sunray Tower",
        "Blacksmith", "Broken Armory", "Royal Chariot", "Hush Clan Axemen"
      ]
    }
  },

  categoryPages: [
    "500mm Big Bertha", "Adept Tower", "Alchemist Shack", "Amazon Hut", "Arborean Emissary",
    "Arcane Archers", "Arcane Forger", "Arcane Wizard", "Arcane Wizard (Alliance)",
    "Arcane Wizard (Kingdom Rush: Battles)", "Arcanist Dais", "Arch-Druid Henge",
    "Archer Garrison", "Archer Tower", "Archer Tower (Kingdom Rush: Battles)",
    "Archery Scouts", "Archmage", "Archmage Tower", "Artillery Towers", "Assassin's Guild",
    "Assassin's Guild (Kingdom Rush: Battles)", "Awok Hut", "Ballista Outpost",
    "Bamboo Masters", "Barbarian Mead Hall", "Barbarian Mead Hall (Kingdom Rush: Battles)",
    "Bastion", "Battle Brewmasters", "Battle Mecha (Kingdom Rush: Battles)",
    "Battle-Mecha T200", "Black Dragon Perch", "Blacksmith", "Bladesinger Hall",
    "Blazing Gem", "Blazing Gem (Kingdom Rush: Battles)", "Bog Hermit", "Bone Flingers",
    "Boulder Circle", "Broken Armory", "Cannoneer Squad", "Celestial Furnace",
    "Corsair Brotherhood", "Corrupted Den", "Crimson Manor", "Crossbow Fort",
    "Crossbow Fort (Kingdom Rush: Battles)", "Cursed Altar", "Cursed Crossbows",
    "DWAARP", "DWAARP (Kingdom Rush: Battles)", "Dark Knights", "Deep Devil's Reef",
    "Defender Barracks", "Demon Pit", "Denas Bastion", "Draconic Shrine",
    "Dragon Hatchery", "Dune Sentinels", "Dwarf Bastion", "Dwarf Hall",
    "Dwarven Artillery", "Dwarven Artillery (Kingdom Rush: Battles)", "Dwarven Bombard",
    "Dwarven Crane", "Dwarven Culverin", "Dwarven Flamespitter", "Dwarven Forge",
    "Dwarven Howitzer", "Eldritch Channeler", "Eldritch Dais", "Elephant Stompguard",
    "Elite Harassers", "Elven Elite Ranger", "Elven Stargazer", "Flute Enchanter",
    "Footman Tent", "Footmen Barracks", "Forest Keepers", "Frankenstein's Tower",
    "Genie Bottler", "Genie's Domains", "Glacial Druid", "Gnome Garden",
    "Goblin War Zeppelin", "Goblirangs", "Gold Prospectors", "Golden Longbows",
    "Grim Cemetery", "Grim Wraiths", "Gryphon Rider", "Heart of the Bog",
    "High Elven Mage", "Holy Order", "Holy Sanctuary", "Hunter Arbor",
    "Hunter Outpost", "Hush Clan Axemen", "Hybrid Towers", "Ignis Altar",
    "Infernal Mage", "Ironbark Treant", "Juggernaut Constructor", "Knights Barracks",
    "Knights Order", "Knights Templar", "Legionnaire Academy", "Light Priestess",
    "Linirean Encampment", "Mage Tower", "Mage Tower (Kingdom Rush: Battles)",
    "Magic Towers", "Marksmen Tower", "Melee Towers", "Melting Furnace",
    "Menhir Circle", "Mercenary Camp", "Mercenary Tower", "Militia Barracks",
    "Monkey Shrine", "Musketeer Garrison", "Musketeer Garrison (Kingdom Rush: Battles)",
    "Mystic Dais", "Necromancer (Alliance)", "Necromancer (Kingdom Rush: Battles)",
    "Necromancer Tower", "Ogre Shipwreck", "Orc Shaman", "Orc Warriors Den",
    "Owl Riders", "Paladin Barracks", "Paladin Covenant", "Pirate Cannon",
    "Pirate Watchtower", "Ranged Towers", "Ranger Barracks", "Rangers Hideout",
    "Rangers Hideout (Kingdom Rush: Battles)", "Red Dragon Perch", "Renegade Outpost",
    "Renegade Post", "Rocket Gunners", "Rocket Gunners (Kingdom Rush: Battles)",
    "Rocket Riders", "Rotten Forest", "Royal Archers", "Royal Archers (Kingdom Rush: Battles)",
    "Royal Catapult", "Royal Chariot", "Sandworm Hollow", "Sandworm Hollow (Kingdom Rush: Battles)",
    "Sasquatch Cave", "Scholar Mage", "Sentinel Arbor", "Sentry Watchtower",
    "Shadow Archers", "Shaolin Temple", "Sharpshooter Tower", "Sorcerer Mage",
    "Sorcerer Mage (Kingdom Rush: Battles)", "Sorcerer's Stone", "Spear Maiden Hut",
    "Special Towers", "Specters Mausoleum", "Spider Nest", "Stone Circle",
    "Sunray Master", "Sunray Tower", "Surge Colossus", "Swamp Thing",
    "Sylvan Elf Hall", "Tesla x104", "Tesla x104 (Kingdom Rush: Battles)", "Towers",
    "Towers/Alliance", "Towers/Battles", "Towers/Frontiers", "Towers/Genesis",
    "Towers/Kingdom Rush", "Towers/Origins", "Towers/Vengeance", "Tribal Axethrowers",
    "Tricannon", "Troll Mercenaries", "Twilight Longbows", "Twilight Longbows (Kingdom Rush: Battles)",
    "Warden Barracks", "Watcher Arbor", "Weirdwood", "Wicked Sisters",
    "Witches Coven", "Witch's Hut", "Wild Magus", "Wildcat Huntresses", "Wizard Tower"
  ]
};

const outDir = path.join(__dirname, '..', 'resources');
fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, 'kingdom-rush-towers.json');
fs.writeFileSync(outFile, JSON.stringify(DATA, null, 2) + '\n', 'utf8');
console.log(`Wrote ${outFile} (${fs.statSync(outFile).size} bytes, ${DATA.categoryPages.length} wiki category entries)`);
