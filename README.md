# Flight of the Realm

A medieval-themed take on Flappy Bird. Pick a winged beast and survive a gauntlet
of crumbling castle ruins while dodging fireballs lobbed toward you.

## Play

Open `index.html` in any modern browser — there's nothing to install or build.

Or serve it locally:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Controls

- **Flap:** Click, tap, `Space`, or `↑`
- Keep your beast aloft, thread the gap in each set of castle ruins, and avoid the fireballs.

## Beasts

Each beast plays a little differently:

| Beast    | Perk                                   |
|----------|----------------------------------------|
| Dragon   | Heavy & strong — falls fast, flaps hard |
| Griffin  | Light & nimble — gentle, easy to steer  |
| Phoenix  | Fireproof — fireballs can't hurt it     |
| Wyvern   | Floaty wings — slow, drifting descent   |

## Obstacles

- **Castle ruins** — crenellated stone columns descend from the top and rise from
  the bottom; fly through the gap (this is the "pipe" of the game).
- **Fireballs** — hurled from off-screen catapults, aimed at your current position
  and arcing under gravity. They come faster as your score climbs.

## Tech

Pure HTML/CSS/JavaScript with a `<canvas>`. All art (beasts, ruins, fireballs,
background castles) is drawn procedurally — no image or audio assets required.
Best score is saved in `localStorage`.

- `index.html` — markup, menus, HUD
- `style.css` — medieval-flavored UI styling
- `game.js` — game loop, physics, spawning, rendering
