# Sendai

A browser action game in a prologue and five chapters, with a branching path. November 2018: civil servant Josiah Richards, on leave from the British Cabinet Office, lands at Sendai Airport hunting Tajiri Juko, the man behind the Camden Attack of 31 October 2018. Within minutes the hunt turns to demon spirits, and the two-faced Demon King Ryōmen Sukuna is watching, and mocking him.

Built with [three.js](https://threejs.org) r170. Fully offline: everything the game needs, including three.js, the fonts and the menu music, is in this folder.

## Chapters

| # | Chapter | Where | What happens |
| --- | --- | --- | --- |
| Prologue | **Arrival** | Sendai Airport arrivals hall, 14 Nov 2018, 23:52 | Josiah lands. A cursed suitcase comes round the carousel, and 待人の怨霊 (Machibito no Onryō, the Spirit Who Waits) ambushes him. |
| 1 | **Operation: Sendai** | Jōzenji-dōri, Aoba-ku, 15 Nov, 00:24 | Josiah explores the city at night and follows three clues (a scorched shutter, an eye daubed on a gyūtan shop, a crossing stuck on red). They lead him to **Tadai**, a lone curse spirit, waiting for him. Tadai fires a beam from his single eye. |
| 2 | **The Sendai Station** | The last Tōhoku Line train into Sendai Station, 15 Nov, 00:58 | Josiah sits on the train and overhears a woman on the phone. She is a cannibal, a demon spirit in disguise. At Sendai Station her jaw opens and she throws him onto the platform. |
| 3 | **Ambush** | Kitayama temple cemetery, 15 Nov, 20:00 (the hour of the dog) | Tadai and his twin **Kazai**, leader of the demon spirits, try to revive Ryōmen Sukuna from his grave. Josiah fights both at once while a ritual meter fills. When Kazai channels at the circle the rite speeds up, and hitting him breaks it. After both fall, Tadai fires one last beam, which is a **QTE**. |
| 4A | **Flight** | Sendai Hospital, 20 Nov, 03:14 | *Unlocked if Tadai's beam hits you.* Josiah wakes five days later, wounded. Sukuna is free, and Josiah has to escape the hospital with the Demon King crawling after him. |
| 4B | **The Final Showdown** | Kitayama, the grave split open, 15 Nov, 23:30 | *Unlocked if you dodge the beam.* The beam breaks the seal instead. You fight a two-phase battle against four-armed, two-faced Ryōmen Sukuna. |
| 5 | **The Prime Secretary** | Kitayama, 16 Nov, 00:12 (the hour of the rat) | *Unlocked by defeating Ryōmen Sukuna in 4B.* Josiah's phone rings from a withheld number. The Prime Secretary is a deity who almost never appears in person, but for Josiah he comes himself: a giant, hovering man in a black shirt and bow tie (his NOSTRA TACTICS I model). You fight him in two phases while the sky over Kitayama turns to old gold. |

Combat across all chapters is Dark Souls style:

- The basics are stamina, a dodge roll with invincibility frames, lock-on (press again to switch target when there are two bosses), and boss poise and stagger.
- Josiah's golden-chain moves are a three-hit combo ending in a whirlwind, a dash strike after a roll, a leaping heavy slam, and a perfect dodge.
- 2018 kit: hot vending-machine canned coffee to heal, and a phone camera flash that stuns.
- Every boss has a second phase.

The menu has **New Game**, **Continue** (your latest chapter), **Chapters** (replay anything you've unlocked; 4A and 4B are shown as the two branches, and Chapter 5 opens once Sukuna is sealed), **Codex** (entries for new characters appear as you meet them) and **Settings**. Controls are keyboard and mouse, touch (joystick and buttons) or a gamepad.

## Run it

Double-click `index.html`. No server or internet connection is needed.

### After editing the code

The game's code (`game.js`, `chapters.js`, `worlds.js`, `demons.js`, `kit.js`, `poses.js`, `menu.js`) is packed, together with three.js, into `skg.bundle.js`, which is what `index.html` actually loads. After changing any of those files, rebuild the bundle (needs [Node.js](https://nodejs.org)):

```sh
npm install      # first time only
npm run build
```

Edits to `index.html` itself (menu text, layout, Sukuna's taunts) need no rebuild.

## Layout

| Path | What it is |
| --- | --- |
| `index.html` | Main menu, menu scene, Sukuna taunts, chapter select, Codex, Settings, and the embedded menu theme *I'M JUST JOSIAH (INSTRUMENTAL)* (loops on the title screen, pauses during play) |
| `skg.bundle.js` | **Built file.** three.js plus all the game code below, as one script that works from `file://`. Rebuild with `npm run build` |
| `main.js` | Entry point for the bundle: exposes the engine to `index.html` and starts the menu scene |
| `menu.js` | The 3D menu scene: Josiah, the golden chains, embers, bloom |
| `game.js` | Engine: cutscene runner, explore / fight / escape stages, combat, boss AI (melee, lunges, projectiles, beams, ritual channelling), QTE, HUD, camera |
| `chapters.js` | The story: every chapter's bosses, dialogue, cutscenes and stages, and the Chapter 3 branch |
| `worlds.js` | The places: airport, Jōzenji-dōri, train and Sendai Station, Kitayama cemetery (and its "domain" variant), Sendai Hospital |
| `demons.js` | The demon looks, and one parametric demon builder: the woman's human disguise, and the fallback for any boss whose model fails to load |
| `demonModels.js` | The bosses' rigged 3D models: loading, sizes, and the procedural animation that drives their bones (attacks, walk cycle, crouch, eye glow) with the same interface as the parametric demons |
| `kit.js` | Shared pieces: maths helpers, Josiah's props, chains, trails, particles and projectiles, synthesised audio |
| `poses.js` | Josiah's animation library: pure pose functions for the rig |
| `assets/fonts.css` | Offline copies of Big Shoulders Display, Zen Kaku Gothic New and Shippori Mincho B1 (SIL Open Font License), cut down to the characters the game uses |
| `assets/josiah.js` | Rigged model, base64-embedded for the page |
| `assets/boss_*.js` | The six boss models, base64-embedded. Each chapter loads only its own |
| `models/Josiah_Richards.glb` | Original model (rigid parts) |
| `models/Josiah_Richards_rigged.glb` | Rigged and skinned model (19 bones) |
| `models/bosses/*.glb` | The boss models as used in the game: Machibito (airport spirit), Tadai, Kazai, the demon woman, Ryōmen Sukuna, the Prime Secretary. About 40k triangles each, rigged with the same 19 bones (Sukuna has 23: a third arm) |
| `package.json`, `tools/build_offline.mjs` | Builds `skg.bundle.js` |
| `tools/build_rig.py` | Builds the rigged GLB from the original |
| `tools/optimize_boss.mjs`, `tools/rig_boss.py` | Slim a Tripo boss model down for the game, then rig it (see *Boss models* below) |
| `tools/dump_poses.mjs`, `tools/render_poses.py` | Render a contact sheet of poses to check the rig |

## The rig

There are 19 bones: `Hips → Spine → Chest → Neck → Head`, then `Shoulder → UpperArm → ForeArm → Hand` and `UpLeg → Leg → Foot` for each side (`_L` is the −X side). Weights blend smoothly across the elbows, wrists, knees, ankles and spine. To rebuild it and preview the poses:

```sh
python3 tools/build_rig.py models/Josiah_Richards.glb models/Josiah_Richards_rigged.glb
node tools/dump_poses.mjs > poses.json
python3 tools/render_poses.py models/Josiah_Richards_rigged.glb poses.json poses.png
```

To refresh the embedded model after a rebuild:

```sh
python3 -c "import base64;b=base64.b64encode(open('models/Josiah_Richards_rigged.glb','rb').read()).decode();open('assets/josiah.js','w').write('window.JOSIAH_GLB=\"'+b+'\";')"
```

Ryōmen Sukuna here is the figure from the *Nihon Shoki* (720) and Hida legend, not any modern adaptation.

## Boss models

The bosses are Tripo models. Straight out of Tripo each is about 145 MB and 2.7 million vertices, unrigged, so each goes through two steps:

```sh
node tools/optimize_boss.mjs tadai_original.glb tadai_opt.glb 40000      # ~2 MB, 40k triangles
python3 tools/rig_boss.py tadai tadai_opt.glb models/bosses/tadai.glb   # adds the 19-bone skeleton
python3 -c "import base64;n='tadai';b=base64.b64encode(open(f'models/bosses/{n}.glb','rb').read()).decode();open(f'assets/boss_{n}.js','w').write('(window.BOSS_GLB=window.BOSS_GLB||{})[\"'+n+'\"]=\"'+b+'\";')"
```

`rig_boss.py` has a table of joint positions for each model (shoulders, elbows, wrists, hips, knees, ankles, eyes, in the model's own units with the feet at 0), plus rigid overrides such as Machibito's swords. To add a new boss, add a row there, a size entry in `MODELS` in `demonModels.js`, and `model: '<name>'` on its look in `demons.js`. Extra arms go in the row's `extra` list (Sukuna has one, `L2`); weapons that cross in front of the body take `'f'` as their depth so they don't grab the legs.

In game, the models play the same attack poses as the parametric demons (swipe, lunge, barrage, beam, wail, channel, stun, stagger, dying). They also get a walk cycle and a wind-up crouch, and stand on the floor instead of floating (the Prime Secretary still floats). The woman on the train stays the parametric "human" until halfway through her reveal, in the dark, then swaps to her model. If a model fails to load, that boss falls back to its parametric demon.

## Adding a chapter

Each entry in `CHAPTERS` (in `chapters.js`) gives a `world` builder, a list of `bosses`, a set of `cuts` and a set of `stages`. Each boss has its tuning, moves and lines.

- A cut is a list of timed events plus an `update(G, t)` that poses the actors and places the camera with `G.shot(...)`.
- A stage is `explore` (walk to markers), `fight` (defeat every active boss, optionally against a `ritual` timer) or `escape` (reach a point with an invulnerable pursuer).
- A chapter ends with `G.endChapter({next, unlock})`.
