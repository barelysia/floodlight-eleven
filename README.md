# Floodlight Eleven

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/barelysia/floodlight-eleven/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/barelysia/floodlight-eleven/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

An original 2.5D broadcast night-stadium 5v5 soccer game built for the [make.fun **Make the best soccer game** bounty](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600).

## Features

- **2.5D Broadcast-TV Perspective Stadium**: Custom trapezoidal 3D projection (`game/camera.js`) with perspective mowed turf stripes, 3D goal cages & rippling nets, tiered supporter grandstands, LED perimeter boards, and volumetric stadium floodlights.
- **Tactical 5v5 Gameplay**: Crisp ground passes, incisive through passes, charged lofted shots with elevation (`z`) & curve, standing & sliding tackles, stamina management, second-half side switching, and live tactical mentality switching (`T`).
- **Procedural Web Audio & Match Analytics**: Zero external assets or network requests — all match whistles, kicks, woodwork rattles, crowd goal roars, expected-goals (`xG`) ratings, and Man of the Match selection run offline in vanilla ES modules.

## Play Locally

```bash
node serve.ts
```

Open `http://localhost:8080` in desktop Chrome.

## Controls

- **WASD / Arrow Keys**: Move active player
- **Mouse**: Aim passes and shots on the 2.5D pitch
- **Left Click (tap) / J / Space**: Ground Pass (with ball) / Standing Tackle (off ball)
- **Right Click / K / E**: Through Pass (with ball) / Slide Tackle (off ball)
- **Hold Left Click / L / F / X**: Charge & Shoot (longer hold = higher power & loft)
- **Shift**: Sprint (consumes stamina)
- **Q / Tab**: Switch active player
- **T**: Cycle team tactical mentality (Balanced / High Press / Compact Counter)

## Build Dossier

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
