# Sendai: Killing Games

A browser action game. November 2018: civil servant Josiah Richards, on leave from the British Cabinet Office, lands at Sendai Airport hunting Tajiri Juko, the man behind the Camden Attack of 31 October 2018. Within minutes the hunt turns to demon spirits, and the two-faced Demon King Ryōmen Sukuna is watching, and mocking him.

Built with [three.js](https://threejs.org) r170 (loaded from jsDelivr). No build step.

## What's in Chapter One

- **Main menu**: black with a red undertone, Josiah standing arms-crossed inside circling golden chains, and taunts from Sukuna's two faces. It also has a Codex, Settings and Continue.
- **Intro cutscene** (skippable). It's the Sendai Airport arrivals hall at 23:52 on 14 November 2018: a plane taxis in the rain, a text arrives from the office, and the board glitches to 両面宿儺. Then a cursed suitcase comes round the baggage carousel and the spirit ambushes Josiah.
- **Boss fight against 待人の怨霊 (Machibito no Onryō, the Spirit Who Waits)**, in a Dark Souls style:
  - The basics are stamina, a dodge roll with invincibility frames, lock-on, and the boss's poise and stagger.
  - Josiah's chain moves are a three-hit combo ending in a whirlwind, a dash strike after a roll, a leaping heavy slam, and a perfect dodge.
  - 2018 kit: hot vending-machine canned coffee to heal, and a phone camera flash that stuns the spirit.
  - In phase two the hall's lights turn red and the spirit gains a scream shockwave.
- **Controls**: keyboard and mouse, touch (joystick and buttons) or a gamepad.

## Run it

Serve the folder over HTTP. The ES module import of `game.js` won't load from `file://`.

```sh
python3 -m http.server 8000
# open http://localhost:8000
```

## Layout

| Path | What it is |
| --- | --- |
| `index.html` | Main menu, menu scene, Sukuna taunts, Codex, Settings |
| `game.js` | Cutscene, airport hall, spirit, combat, HUD, synthesised audio |
| `poses.js` | Josiah's animation library: pure pose functions for the rig |
| `assets/josiah.js` | Rigged model, base64-embedded for the page |
| `models/Josiah_Richards.glb` | Original model (rigid parts) |
| `models/Josiah_Richards_rigged.glb` | Rigged and skinned model (19 bones) |
| `tools/build_rig.py` | Builds the rigged GLB from the original |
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
