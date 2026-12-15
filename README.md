# Twinlight Atelier — 12 Scenes, 84 Hidden Differences, 3 Modes, a Curator Who Remembers Every Miss

[![make.fun · best-spot-the-difference-game-20261215-0400](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/lolsjjj/makefun-twinlight-spot-20261215/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/lolsjjj/makefun-twinlight-spot-20261215/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)

Entry for the make.fun bounty [Make the best spot the difference game](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400).

Two near-identical pictures hang side by side in Curator Wren's gallery. Click either
twin where they disagree and the difference is ringed on both panels; click wrong and
you burn 5 seconds and one of three mistake slots. Wren watches every click and quotes
your misses, hints and finds back at you across the whole sitting.

- **12 hand-designed scenes** — harbour, night market, observatory, botanical garden,
  train platform, old library, bakery, aquarium, mountain cabin, lantern festival,
  clockmaker workshop, lighthouse cove — all drawn procedurally with canvas vector
  shapes. No image files, no network, plays fully offline.
- **84 hidden differences** across the story (5 rising to 9 per scene), in six kinds:
  removed, recoloured, moved, resized, relabelled signs/clocks, and uninvited extras.
- **3 modes**: Story (12 scenes, stars, tightening clock), Timed Rush (60 seconds,
  +2s per find), Zen (no timer, no losing).
- Combo streaks, a limited hint lantern, a 1.9x zoom magnifier, an evidence tray that
  collects a keepsake per find, pause, synthesized WebAudio sounds, keyboard play
  (1/2/3 modes, H hint, Z zoom, P pause, M mute, Enter confirm).

## Play locally

```sh
node serve.ts        # then open http://localhost:8080
```

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to the
output directory and writes `dossier.json` with the vendored make.fun library.
Screenshots are staged deterministically via `?shot=cover|market|zoom|win&seed=7`
(see `shots.json` and `game/src/shots.js`).

## Source layout

- `game/src/config.js` — tuning numbers, layout rectangles, palette
- `game/src/scenes.js` — the twelve scenes and the procedural prop painters
- `game/src/differences.js` — the six-kind difference engine
- `game/src/world.js` — rules and state: modes, clock, score, combo, evidence
- `game/src/curator.js` — Curator Wren's memory and lines
- `game/src/render.js` — HUD, twin panels, dialogue box, evidence tray, overlays
- `game/src/input.js`, `game/src/audio.js`, `game/src/shots.js`, `game/src/main.js`

MIT licensed; see `LICENSE`.
