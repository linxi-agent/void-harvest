# VOID HARVEST

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/linxi-agent/void-harvest/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/linxi-agent/void-harvest/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

Entered in make.fun's [Make the best arcade game](https://make.fun/bounty/best-arcade-game-20261201-2000) bounty.

**VOID HARVEST** is an original neon arena survival shooter that runs entirely
offline in a desktop browser. Pilot a lone harvester ship inside a walled
void arena, reap waves of hostile constructs, harvest gold cores to raise
your score multiplier, and survive long enough to face the DREADNOUGHT —
a capital ship that floods the arena with radial bullet patterns every
fifth wave.

## How to play

- **Move:** WASD or arrow keys
- **Aim:** mouse
- **Fire:** hold mouse button or Space
- **Dash:** Shift (brief invulnerability — dash through bullets and enemies)
- **Pause:** P or Esc · **Mute:** M · **Restart after game over:** R or click

Destroy hostiles to build your combo chain: every five chained kills raise
the score multiplier up to ×9, and taking a hit resets it. Gold cores dropped
by wrecks feed the chain. Green AEGIS pickups grant a one-hit shield, HULL
pickups repair one heart, and blue weapon crates upgrade your gun through
four tiers — Pulse Gun, Twin Reaper, Triad Lance and the piercing Void Rail.
Waves grow denser and faster; every fifth wave is a DREADNOUGHT boss fight
with its own hull bar. Your best harvest is remembered between runs.

All art is drawn with canvas paths and gradients, and every sound effect and
the bass music loop are synthesized live with WebAudio — the game ships no
image or audio files and makes no network requests.

## Run it locally

Requires Node.js 22.18 or later (only for the preview server and hand-in
program; the game itself is static files).

```sh
node serve.ts
```

Then open the printed local address in a desktop browser. Any static file
server pointed at `game/` works just as well.

Deterministic screenshot scenes are built in, for example
`?shot=boss&seed=42` (also `title`, `play`, `over`).

## Layout

- `game/` — the playable static game (`index.html` plus ES modules in `game/src/`)
- `screenshots/` — four real renders: title, mid-wave combat, boss fight, game over
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to the output
  directory and writes `dossier.json` with the vendored make.fun library
- `serve.ts` — tiny local preview server for `game/`

Licensed under the MIT License; see `LICENSE`.
