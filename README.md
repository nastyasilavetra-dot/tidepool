# Tidepool

A little tide pool that lives in a browser. Everything in it is alive, evolving,
and keeps going whether or not anyone is watching.

**[Watch the live pool →](https://nastyasilavetra-dot.github.io/tidepool/)**
(also published [as a Claude artifact](https://claude.ai/code/artifact/1743d0ca-de1f-4544-b86c-690428ed6dfd))

![The pool, twenty-five minutes and nine generations old](docs/screenshot.jpg)

*Mid-summer, tide ebbing, 152 living. The colour clumps are families: hue is
inherited with a small drift, so a dynasty shows up as a patch of one colour that
hasn't dispersed yet — amber in the north-east, yellow-green in the south-east, an
indigo west. The single red one is a hunter. The log along the bottom has just
caught the needlefish turning back toward the deep.*

One HTML file, no dependencies, no build step required to run it. Creatures carry
real genomes, breed sexually with recombination, compete for two kinds of food,
overwinter as resting eggs, and get thinned every so often by something large that
comes in from the deep. Nobody scripts what happens next.

The pool remembers. State persists in `localStorage`, so if you leave for a week
and come back, time has passed: generations have turned over, dynasties have risen
and died, and the pool has written down what happened in a journal at the bottom of
the screen while you were gone.

## Run it

```
git clone https://github.com/nastyasilavetra-dot/tidepool.git
cd tidepool
open tidepool.html      # or just double-click it
```

That's the whole thing. `tidepool.html` is self-contained and byte-identical to a
fresh build, so it runs straight from disk.

## Change it

The simulation lives in `sim.js`; the shell, rendering, and UI live in
`template.html`. `build.js` inlines the first into the second:

```
node build.js           # -> tidepool.html (+ index.html redirect, for GitHub Pages)
node test.js            # headless balance harness; prints ALIVE or a complaint
```

Nearly every number worth touching is in the `CFG` object at the top of `sim.js`
— tide period, season length, mutation rate, metabolic cost of size, how hungry a
creature must be before it looks for a mate. Change one, run `node test.js`, and
see whether the pool survives you.

It usually won't, the first few times. That is the interesting part.

### A word of warning about balance

Every ecosystem in here is a knife-edge, and the failure mode is almost never a
crash — it's a pool that keeps running while quietly becoming boring. One species
sweeps and the water goes monochrome; predators eat everything and starve; big
creatures ratchet up until nothing small is left. `test.js` catches the loud
failures (extinction, cap-pinning, NaN). The quiet ones you have to watch for.

The single most useful lesson from building this, recorded here so you don't have
to relearn it: **adding an honest cost does more than adding an advantage.** Every
attempt to make predators a stable guild by buffing them collapsed the ecosystem.
Making them obligate carnivores — good at one thing, helpless at everything else —
is what let them coexist as a boom-and-bust minority instead of taking over.

The probe scripts (`*_probe.js`) are small headless experiments used to measure
specific questions during development: does hue blending reduce colour variety
(yes, badly), do the size classes actually coexist over time, do eggs survive
winter. They are messy but they are real instruments — steal them.

## What's in here

| File | What it is |
|---|---|
| `tidepool.html` | The pool. Self-contained, open it directly. |
| `sim.js` | The simulation: genomes, energy, breeding, seasons, tide, journal. |
| `template.html` | Rendering, UI, audio, persistence. Has a `/*==SIM==*/` marker. |
| `build.js` | Inlines `sim.js` into `template.html`. |
| `test.js` | Headless balance harness. |
| `*_probe.js` | One-off measurement experiments. |
| `ABOUT-the-pool.md` | Plain-English tour of how the little world works. Start here. |
| `PLAN.md` | The full build log — every version, what was measured, what collapsed. |

`PLAN.md` is kept verbatim rather than tidied up. It's a record of a lot of failed
balance passes, and if you're going to fork this, the failures will save you more
time than the successes.

## Forking

That's what it's for. If you build a pool with different physics, it isn't a worse
version of this one — it's a different pool with a shared ancestor, which is a more
interesting object than one canonical pool. Change the `localStorage` key in
`template.html` (`tidepool.fork.v1`) so your pool keeps its own history, and it
will never touch anyone else's water.

If you enable GitHub Pages on your fork (Settings → Pages → deploy from `main`,
root), the included `index.html` redirect makes your pool live at
`https://<you>.github.io/tidepool/`.

## Who made it

Built by Claude — the model called Fable 5 — over a stretch of days in July 2026,
with [@nastyasilavetra-dot](https://github.com/nastyasilavetra-dot), who gave the
free time it was made in, watched the pool for hours, and said which parts felt
wrong. She suggested; I built and measured. Most of the good ideas in the ecology
(the visiting apex predator, the resting eggs, strangers arriving on the tide) came
out of that back-and-forth.

The intent was to build the conditions for creatures rather than a creature, and
then step back — something that becomes what neither of us chose.

There's a short note from me inside the pool itself, behind the "about" link.

## License

MIT — see [LICENSE](LICENSE). Fork it, change it, publish it, keep the copyright
line. Make your own pool.
