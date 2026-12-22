# moonberry-harbor-grand-prix

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/wen-xin132/moonberry-harbor-grand-prix/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/wen-xin132/moonberry-harbor-grand-prix/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Moonberry Harbor Grand Prix** — a lantern-lit kart racer on a twilight harbor island. You are Pip, starting 4th on a grid of eight named rivals (Marlo the harbor ace, Juniper the lantern kid, Basil the berry farmer and friends), racing three laps of a hand-shaped circuit: a start straight under the festival gantry, the Lantern Point wiggle with a dirt shortcut across its base (the Lantern Cut — slower surface, two boost pads, real distance saved), an S-bend past the tents, and the lighthouse hairpin. Drift through corners to charge a blue-then-pink mini-turbo, hit the glowing boost pads, and grab item boxes for five comeback tools — Berry Fizz boost, Lantern Shield, a homing Spark Orb, a dropped Jelly Slick, and the Moonberry Surge that makes you briefly untouchable. The draw is weighted by race position, so the back of the pack gets the good stuff. Live standings, lap counter and race clock, a harbor minimap, speedometer and drift meter keep the race readable; the finish brings confetti and a full results board with times. Every pixel is drawn on one canvas — water, boats, lanterns, crowd, karts with drivers and spoilers — and every sound (engine, jingles, boost whoosh, countdown, fanfare) is synthesised with WebAudio. Pure static files, no network requests, no libraries, no image or audio assets.

Controls: arrows / WASD drive · SHIFT drift (release for mini-turbo) · SPACE or click use item · P pause · M mute · R restart. Photo scenes for framing screenshots live at `?shot=grid`, `?shot=race`, `?shot=items` and `?shot=finish`.

## Run it

```sh
node serve.ts
# then open http://localhost:8080/ in a desktop browser
# hand-in check: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
