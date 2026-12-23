<p align="center"><img src="public/og.jpg" alt="Fall Line: a snowboarder in an orange jacket flying past granite peaks, above a GitHub contribution graph" width="100%"></p>

<h1 align="center">Fall Line</h1>

<p align="center"><b>Your GitHub year is a mountain. Ride it.</b><br>
Type a username. The contribution graph stands up, turns into snow and rock, and you snowboard down it from last year to today.</p>

<p align="center">Built with <a href="https://claude.com/claude-code">Claude Opus 5.6</a></p>

<p align="center">
<a href="docs/fall-line.mp4">Watch the 30 second film</a> ·
<a href="#run-it">Run it</a> ·
<a href="#controls">Controls</a> ·
<a href="#deploy-to-cloudflare-pages">Deploy</a>
</p>

## From graph to mountain

![A contribution graph tilting up and turning into a snowy mountain](docs/chart-to-mountain.webp)

Nothing about the course is random. It is built from the public graph every GitHub profile shows.

| On your graph | On the mountain |
|---|---|
| The year | One run, top to bottom |
| Weeks | Distance down the slope |
| Weekdays | Position across the slope |
| Busy days | Trees |
| Your biggest weeks | The biggest jumps |
| Quiet days | Open powder |
| Months | Arches you ride under |
| Time passing | Morning sun, sunset, then northern lights |

## The ride

![Backflip, rock gorge, sunset grab and an aurora jump](docs/ride.webp)

| | |
|---|---|
| ![Riding through a rock gorge at sunset](docs/gorge.jpg) **Gorges and boulders.** Rock walls close in between the jumps, with a clear line through. | ![Jumping under northern lights](docs/aurora.jpg) **Day into night.** The light follows the calendar, so December always ends under an aurora. |
| ![Backflip in front of granite peaks](docs/flip.jpg) **Tricks.** Spins, flips and grabs are named and scored. Clean landings build a combo. | ![Photo mode](docs/photo-mode.jpg) **Photo mode.** Pause anywhere, walk the camera around the rider and save the picture. |
| ![The year seen from above with the ridden line](docs/year-map.jpg) **Year map.** See the whole year from above, with your line, your best day and your longest streak. | ![The finish screen](docs/finish.jpg) **The finish.** Your line drawn across the graph, with time, top speed and longest jump. |

## A card worth sharing

![A finish card with the rider mid-air, the time and the year's graph](docs/card.png)

The game photographs you at the top of your biggest jump and puts it on a finish card with your time and your line. Share it to X, WhatsApp, LinkedIn, Telegram, Reddit or Facebook, or save it, copy it, or copy the link. On phones, the share sheet sends the picture itself.

Every username has its own link. `/torvalds` opens that mountain directly, and the link preview says whose it is.

<p align="center"><img src="docs/share.jpg" alt="The share panel" width="80%"></p>

## Features

- Any public GitHub account, with no login and no token
- Ghost of your best run to race, kept in your own browser
- Carving, powder, jumps, spins, flips and grabs on physics that run 120 times a second
- Sound made entirely in code: wind, edges, landings, and a note for every day you ride over
- Keyboard, touch and gamepad controls
- Resolution adjusts itself to hold a smooth frame rate
- Respects the reduced motion setting
- Stores nothing on a server: no database, no accounts, no tracking

## Controls

| Key | On snow | In the air |
|---|---|---|
| `A` `D` or `←` `→` | Carve | Spin |
| `W` `S` or `↑` `↓` | Tuck, brake | Flip |
| `Space` | Hold, then let go to jump | |
| `Shift` | | Grab |
| `Esc` | Pause, photo mode, year map | |
| `R` / `M` | Restart / sound | |

**Touch:** drag on the left to steer. Hold the right side and let go to jump, and hold it in the air to grab.

## Tech stack

| Part | Built with |
|---|---|
| 3D | [three.js](https://threejs.org), custom GLSL for snow, rock, mist and sky |
| Post-processing | [postprocessing](https://github.com/pmndrs/postprocessing) |
| Game code | Plain JavaScript modules, no framework |
| Sound | Web Audio API, no audio files |
| Type | [Archivo](https://fontsource.org/fonts/archivo) variable font |
| Build | [Vite](https://vite.dev) |
| Hosting | [Cloudflare Pages](https://pages.cloudflare.com) and Pages Functions |
| Tests | [Playwright](https://playwright.dev) driving the real game |

## Run it

Needs Node 22 or newer.

```bash
npm install
npm run dev
```

To run it the way Cloudflare does, functions included:

```bash
npm run preview
```

## Deploy to Cloudflare Pages

**From GitHub.** In the Cloudflare dashboard create a Pages project, connect this repository and use these settings. Every push then deploys itself.

| Setting | Value |
|---|---|
| Build command | `npm run build` |
| Output directory | `dist` |
| Environment variables | none |

**From your computer.**

```bash
npx wrangler login
npm run deploy
```

There is nothing to store and no secrets to set.

## How it fits together

```mermaid
flowchart LR
  B([Browser]) -->|"/torvalds"| M["functions/_middleware.js<br/>adds that person's link preview"]
  B -->|"/api/contributions?user=torvalds"| A["functions/api/contributions.js<br/>cached for 30 minutes"]
  B -->|"scripts, textures, models"| S[("Static files in dist/")]
  M --> S
  A -->|"reads the public graph"| G([github.com])
```

| Path | What lives there |
|---|---|
| `src/world/` | Mountain, trees, rocks, sky and light, built from the graph |
| `src/game/` | Physics, rider, camera, snow spray, input |
| `src/ui/` | The graph drawing, finish card and sharing |
| `src/fx/` | Sound and the final picture |
| `functions/`, `server/` | The Cloudflare side |
| `scripts/` | Baking the mountains and rider, the film recorder, preview image |
| `tests/` | Browser checks |

## Tests

With `npx vite --port 5287` running:

```bash
npm test
```

`node tests/share.mjs` checks the finish card and every share button. Add `phone` for the phone layout.

## Credits

Idea inspired by [git.gp](https://www.git.gp), which turns the same graph into a race track. Built with Claude Opus 5.6 in [Claude Code](https://claude.com/claude-code).
