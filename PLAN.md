# Tidepool — CROSSFLOW FORK (sexual reproduction)

Fork of the mainline (~/tidepool, v12). Built when @nastyasilavetra-dot asked to give the
creatures sex, with the safety measure of a separate artifact + separate
localStorage so the mainline is never touched.

**Fork artifact (current):** https://claude.ai/code/artifact/1743d0ca-de1f-4544-b86c-690428ed6dfd
  Published 2026-07-24 with fork-v8+v9 (redesign, storm perf, hatch spread,
  small-biased strangers, bottom-panel UI). This is on @nastyasilavetra-dot's CURRENT account.
**Fork artifact (OLD, dead):** (superseded link removed)
  Pre-redesign, on a PREVIOUS account @nastyasilavetra-dot no longer uses -- cannot be updated
  from here; superseded by the current URL above.
**Mainline artifact:** (private link removed)
localStorage keys changed to `tidepool.fork.v1` / `tidepool.fork.folded` (isolation).

## What's different from mainline
- `crossover(ga, gb)`: each gene inherited from one parent (recombination),
  mutRate = parents' average. HUE inherited DISCRETELY (one parent), NOT blended.
- Mate choice in the sensing loop: assortative — `wantsMate = e > reproAt*0.7`
  (NOT full reproAt: creatures cross reproAt mid-tick from eating, so seeking must
  start earlier — this was THE bug that gave 0% sexual), partner needs e>20 and
  |Δsize|<0.45, |Δcarn|<0.3 (keeps niches). No partner in reach -> asexual clone.
- Reproduction uses crossover if a mate was found (~82% of births), else mutate().
  Partner pays a 5-energy tithe. Journal logs "Two colour-lines meet: X and Y in
  one brood." when parents' hue differ >55deg (cooldown 2400).
- Hue drift raised 7 -> 13 (both mutate + crossover) for visibly more colour.

## Key findings (measured)
- BLENDING hues homogenises (pulls to one muddy mean) -> LESS variety. DISCRETE
  inheritance preserves distinct colours -> more variety. (color_probe.js)
- Sexual repro alone barely changes colour; the visible variety comes from the
  hue-drift bump. hueDiv ~0.10 here vs ~0.02 mainline.
- Niches PRESERVED (assortative mating): bimodal small+large holds. Balance ALIVE
  (pop 44-280). "water turns X" no longer fires (no single hue >50% now); replaced
  thematically by "colour-lines meet".

## fork-v2 (mating pause + seasonal breeding + resting eggs)
- MATING PAUSE: sexual repro no longer instant. A ready creature + free partner
  both set matingT=60 and freeze (skip foraging/fleeing), nestling; the bearer
  produces the brood when the timer ends. Partner genome stored as a COPY
  (c.mateGenome) not a ref (refs = circular = breaks JSON save). Render: both
  partners glow pink (matingT>0). Replaced the old fading-thread visual.
- SEASONAL BREEDING: breedRate(w)=clamp(0.12+1.2*seasonFactor,0.12,1) gates all
  reproduction. Key lesson: DORMANCY (slowing winter death) INVERTS the population
  to a winter peak, because it cuts winter deaths more than winter births. Tried
  many torpor strengths -- all inverted. The only fix that gives sparse-winter +
  survival is RESTING EGGS.
- RESTING EGGS (copepod diapause): when cold (season<eggSeason=0.42), a fraction
  eggProb (gradient, up to ~0.88 deep winter) of broods become eggs banked in
  w.eggs (cap 600) instead of live young; they HATCH (1-4/tick) when warm again.
  So winter thins out (adults die, few live births) but the pool overwinters as
  eggs and BOOMS in spring. torpMet=0.66+0.34s (mild, anti-starvation), torpAge
  ~0.92 (near-normal, so winter still thins). Verified 2 seeds/2yr: MIN live pop
  21-33, never extinct; egg bank fills to 600 each winter, empties each spring.
- Fresh pools now START in spring (t=seasonPeriod*0.4) so they open lively.
- fork-v3 RETUNE (@nastyasilavetra-dot: winter still grew, eggs immortal, spring overpop):
  breedRate now clamp(1.25*seasonFactor^1.8,0,1) -- STEEP autumn drop, TRUE 0 in
  deep winter. eggProb up to 1.0 in cold (no live winter births). torpMet 0.38x
  (dormant, anti-starve), torpAge 0.13x (slow but most still die over long winter).
  EGG MORTALITY added: cold 0.6%/200 ticks, storm 2%/45 ticks. eggCap 170. hatch
  2-6/tick. Result: winter breeding=0, dieback ~250->single digits, eggs bank+
  perish, spring boom. KNOWN IMPERFECTIONS (emergent, hard to tame): winter floor
  dips to ~6 at spring transition (dormant adults wake+age together), not the 10-20
  target; spring briefly overshoots creatureCap 340 then crashes (spring-bloom
  overshoot). Trade against each other. SAFE: live+eggs never near 0.
- UI: "N resting eggs wait for spring" bar (eggbar) shows in winter. Journal:
  "The cold comes on..." (laying), "Spring: the winter eggs hatch..." (hatching).
- Scratch probes (not shipped): breed_season_probe.js, and inline node -e diagnostics.

> **SUPERSEDED by fork-v5 (below).** The "structural wall" this section reports
> turned out to be an artifact of one assumption, not a law of the pool. Read v4
> for the reasoning that led here, then v5 for what overturned it. Kept, not
> deleted: the wrong turn and its correction are both part of the record.

## fork-v4 (apex predator + K-selection, to break the "giant lock")
@nastyasilavetra-dot observed: with seasonal breeding, big creatures ratchet to visible domination
cycle over cycle, and once they do the hunters can't survive (big are un-eatable).
probe_ratchet.js measured the dynamics across many seeds/levers. FINDINGS AS THEN
UNDERSTOOD (v5 revises the conclusion):
- The ~80% big time-average looked like a STRUCTURAL WALL. No lever tried here
  (shorter big lifespan, slower big breeding, an apex predator, even all combined)
  pushed the long-run big share below ~78-80% without endangering the pool. The
  reason inferred at the time: the giants carry winter survival. They were the
  majority, long-lived, high-fecundity residents, so they laid most of the resting
  eggs that overwinter the pool. ANY big-suppressor -- fecundity OR predation --
  thinned the winter egg bank and could crater it (bad-luck seed dropped to
  live+eggs=4). Big dominance read as the pool's overwintering STRATEGY.
  **Why this was wrong (see v5):** it was true only because giants were the ONLY
  fecund residents. The egg bank rode on giants because nothing else bred enough to
  fill it. Give the SMALL a real r-strategist fecundity and let a scavenger guild
  crop the giants continuously, and winter survival moves onto small's eggs instead
  -- the wall falls with no winter cost. The wall was a consequence of the very
  timidity (cold-exempt fec, mild apex) v4 adopted to stay safe.
- What the interventions DO change is the DYNAMICS, not the average: they break the
  *lock* (peaks swing 100->25->100 instead of pinning at 90%+), roughly double-to-
  triple hunter presence (9-15% -> ~15-25%), and give small a foothold.
SHIPPED config (measured safe + balanced):
1. FECUNDITY (K-selection): big breed slowly -- `fec = clamp(1.25-0.42*size,0.35,1)`
   applied to the repro gate `rand() < bRate*fec`. BUT exempt in the cold:
   `fec = warm ? clamp(...) : 1`. Rationale: laying diapause eggs is survival, not
   r/K competition, so the winter egg bank fills at full rate. Year-round fec looked
   better on big% (71-80) but craters winters (seed2 -> live+eggs 4). Cold-exempt is
   SAFE (8-seed worst live+eggs 50) at big~82%. @nastyasilavetra-dot's own point: real predator:
   prey ratios are ~10-15%, so pulling hunters down toward that is correct, not a loss.
2. APEX (episodic, @nastyasilavetra-dot's idea): `updateApex()` + `CFG.apex`. NOT a creature: no
   genome, no breeding, never resident -- so it can't become the new un-eatable top.
   Arrives when giants are plentiful (prob scales with giant count, gated bigN>8 so
   it never hits a thin winter), chases nearest size>1.3 creature, eats up to maxKills
   then leaves for the rim and vanishes. Mild settings only (thresh1.3, maxKills12,
   cooldown9000); the "strong" apex (thresh1.15,maxKills22) dethrones big to 67% but
   drops winter floor to 1-2 -- rejected. A mild apex-bump also re-thinned winters
   (crops egg-layers) -- rejected. Ships at the ORIGINAL mild values.
   Render (template.html): a luminous silver NEEDLEFISH (@nastyasilavetra-dot's request, "not dark")
   -- slender spindle + needle beak + forked tail + glinting eye + glow halo; alpha
   fades in/out at the rim so it emerges from and sinks back to the deep. Needs a.dir
   stored in sim (set on hunt/leave). Journal: "A shadow slides in from the deep..."
- The genetic LIFE lever (shorter big lifespan) was tested and REJECTED: it double-
  hits the winter floor when stacked with the apex (both crop giants) for no gain.
- Scaffolding note: probe_ratchet.js drives experiments via globalThis.TP_LEVER; the
  SHIPPED sim.js has NO flags -- apex + cold-exempt fec are unconditional (the browser
  has no TP_LEVER, so anything flag-gated would silently be OFF in the artifact).

## fork-v5 (scavenging + true K-selection -- the giant lock actually breaks)
This is the config the code SHIPS now. It supersedes v4's "SHIPPED config" section
above; those exact constants are no longer what runs. Built at the tail of the
July 10 session (finished after a session-limit interruption); documented here on
July 13 by reading the committed code back against the papers, which had drifted.

The two changes that broke the wall v4 called structural:
1. **CARRION SCAVENGING makes hunters a resident guild, not a boom-bust flare.**
   `detEff = 0.25 + 1.15*g.carn` (was `0.35 + 0.65*carn`): strong carnivores now
   eat the dead richly, pure grazers barely touch carrion. `detritusEnergy 24`
   (was 10) and each death drops more carrion. So a hunter no longer has to catch
   live prey every meal -- it lives off the fall of the dead between kills. Effect:
   hunters persist at ~5-6% present ~36% of the time (v4: a flare that crashed),
   and their steady presence CROPS the giants continuously instead of in spikes.
2. **TRUE K-selection by size, no longer cold-exempt.** `fec = clamp(1.45 - 0.6*
   g.size, 0.10, 1.2)` on the repro gate `rand() < bRate*fec` -- small are strong
   r-strategists (fec up to 1.2, many fast broods), giants nearly barren (fec 0.10).
   v4 exempted this in the cold to protect the (giant-laid) egg bank; v5 drops the
   exemption because it no longer needs protecting -- see the result. Winter safety
   now comes from `breedRate` being ~0 in deep cold anyway (`clamp(1.25*
   seasonFactor^1.8,0,1)`), not from letting giants out-breed.

RESULT (ecology_probe.js, seeds 1 & 2, 2 pool-years each; corroborated by
test.js 80k = ALIVE, pop 45-340, floor never <8):
- Giants dethroned, ROBUSTLY across both seeds: time-average share 8.7% (seed 1) /
  6.6% (seed 2), vs the v4 wall of ~80%. A broad small base (56% / 81%) under a
  narrow giant top -- a real pyramid, not a giant lock, on every seed run so far.
- Winter safety HELD despite dethroning giants: safest floor (living+eggs) 30
  (seed 1) / 40 (seed 2), near-empty ~11% of samples on both, never extinct --
  because SMALL now lay the winter eggs. This directly falsifies v4's claim that
  the pool needed its giants to survive the winter, and it holds on both seeds.
- Hunters are a STOCHASTIC minority, not a guaranteed guild -- the honest nuance.
  seed 1 established a real scavenger guild (5.6% average, present 36% of samples);
  seed 2 nearly washed hunters out (0.4% average, still "present" in 32% as brief
  flares). So scavenging RAISED THE CEILING on hunter viability (they CAN now hold
  a guild, which v4 hunters never could) without guaranteeing one every run. Range
  across 2 seeds: 0.4-5.6%. Write "can establish a guild, seed-dependent," not
  "steady guild."
- SEASONAL SUCCESSION (seed 1, most vivid): winter held by long-lived giants +
  hunters (giants 41%, hunters 31% of the thin winter pop ~13); spring DETONATES
  with small r-strategists (small 49%, giants crash to 1%); summer/autumn stay
  small-dominant. The pyramid inverts across the year and re-forms. seed 2 is a
  milder, more small-locked version of the same cycle. Best emergent behaviour yet.
- Do NOT upgrade "safe" to "8-seed safe" until actually run across 8 (v4 over-
  claimed safety once). 2 seeds measured; both ALIVE and giant-unlocked.

Open question left for a future session (the second-act one, same as mainline):
with the giant lock broken, is there a NEW metastable trap? seed 2 is a mild,
REASSURING data point -- hunters nearly vanished yet small refilled the pool fine
(floor 40, never extinct), so a hunter-crash winter did NOT trap it. But that is
one seed; the multi-seed sweep still confirms whether a worse trap hides. The live
design tension to watch: seed 2 trends toward a small-monoculture (81%) -- stable
but less interesting than seed 1's three-tier succession. The question is whether
to nudge toward the richer regime without re-locking the giants.

## fork-v6 (diversity over time: rarer-tier absence + a hunter guild)
@nastyasilavetra-dot's two concerns after v5 shipped: (1) hunters still feel too rare; (2) at
random moments the pool might show only-small or only-medium, with no hunters/
giants at all, for a long stretch (> ~1 real minute).

DIAGNOSIS -- copresence_probe.js (NEW, not shipped): the ecology_probe averages
hide this, so this probe samples EVERY tick and measures each class's continuous-
absence runs in real seconds (browser runs 60 ticks/sec, so 1 real minute = 3600
ticks). Both concerns were REAL and robust across 3 seeds:
- top tier (any giant OR hunter present) absent 21-43% of the time, gaps up to
  ~12 real minutes -- long "only small + medium" stretches, exactly her fear.
- hunters absent 53-75% of the time, gaps to 20 min (the rarest, most-absent tier).
- monoculture (only one size-class present at all) 6-19% of the time.

THE FIX (@nastyasilavetra-dot's direction: organic, low-forcing -- "strangers with the tide,"
more hunters + giants, a LITTLE hunter boost that still pays the size taxes):
1. immigrantGenome(w) -- strangers on the tide are no longer all grazers. ~30% of
   tide + storm arrivals are hunters (carn 0.55-0.90, size 1.3-2.2), ~10% are big
   filter-feeders (size 1.8-2.4). If the pool has lost its hunters ENTIRELY, the
   next stranger is a hunter with prob 0.6 (an empty niche gets colonized -- real
   ecology, not spawn-forcing). The FOUNDING pool stays grazers (honest origin).
2. A little hunter boost: carnEff 0.15+0.85*carn -> 0.2+0.9*carn, so each kill
   nourishes a bit more and a hunter lineage persists better. Crucially this does
   NOT change who can catch whom (size ratio untouched), so the middle tier isn't
   squeezed.
3. Costs kept SYMMETRIC (@nastyasilavetra-dot's explicit ask): size-metabolism (size^1.4) and
   fecundity (fec=1.45-0.6*size) are untouched and have NO carn discount, so a big
   hunter is exactly as costly to be as a big herbivore. The tide reseeds the trait;
   it does not subsidise it -- the size taxes still hold the top tiers to a minority.

DEAD END, recorded: widening the hunt/threat size ratio (1.3/1.28 -> 1.22) to let
medium hunters catch more was tried and REVERTED. It also let GIANTS eat mediums,
hollowing the middle tier -> monoculture went UP (to 18-24%) and seed 3 giant-
LOCKED at 64%. The meal-reward boost (#2) gives hunters their living without that
side effect. Lesson repeat: change the payoff, not the predator-prey size law.

RESULTS (ecology_probe + copresence_probe, seeds 1/2/3, 1.5 pool-years each;
test.js ALIVE):
- top tier absent 21-43% -> 0.3/0.5/0.0% (present ~99.5-100%). The "no hunters or
  giants" stretches are essentially gone. This is the headline win.
- hunters present 25-47% -> 42/55/62% of samples. Hunters are a real, recurring
  presence now (still a minority, as intended, and still absent ~40-58% -- they
  blink, but they come back fast instead of vanishing for 20 min).
- three-tier richness (all present at once) ~16% -> 37-63%. monoculture 6-19% ->
  7/3.5/23% (better on 2 seeds; seed 3's ~23% is now deep-winter "only giants," the
  intrinsic seasonal beat, not an empty top).
- floors 22-34 (safe), no seed re-locked (giants 19-43%, small base intact).

HONEST CAVEAT (for the next session): some monoculture is INTRINSIC to this pool's
small size + seasonal succession -- spring is nearly all-small, deep winter nearly
all-giant, by design. Removing the last of it would mean raising carrying capacity
(bigger populations = steadier co-presence), which is a real change to the pool's
character and its boom-bust drama. Left as @nastyasilavetra-dot's call, NOT done here. The lever
would be algaeCap / creatureCap / planktonCap; measure re-lock + drama loss if tried.
- Scratch probe (not shipped): copresence_probe.js.

## fork-v7 (three notes from @nastyasilavetra-dot after watching 3 years -- egg-hatch fix)
After a long watch ("sometimes it's absolute cinema"), @nastyasilavetra-dot raised three notes.

NOTE 1 (important): every spring, only medium/medium-large creatures hatched from
the eggs -- never small ones. Investigated with new probes (copresence_probe.js,
egg_lifecycle_probe.js, hatch traces). The first hypothesis (a LIFO egg-stack
burying small eggs) was a RED HERRING -- random hatch order barely moved it. The
real cause was two things:
  (a) Egg-laying only began in DEEP COLD (season < eggSeason 0.42). By then the
      short-lived SMALL r-strategists had already died, so only the long-lived
      giants/mediums were alive to lay the overwintering eggs.
  (b) A compounding bug: egg mortality used Math.ceil(len * rate), which forced a
      minimum of 1 egg killed PER EVENT -- over a long winter that drained the whole
      autumn bank down to the buried reserve, so autumn eggs never survived to
      hatch. What actually hatched pre-fix was a late-laid GIANT burst (deep-winter
      giant survivors breeding as spring warmed), laid just in time to hatch.
THE FIX (four coupled changes, all in sim.js):
  1. Egg-laying is triggered by EARLY-AUTUMN COOLING, not deep cold: eggProb ramps
     from the first cooling (season < layThresh 0.78) so small bank resting eggs
     while still alive. Real diapause responds to autumn cues, not the freeze.
  2. Hatching restricted to SPRING (warm AND warming, `!cooling`) so autumn banks
     and spring hatches -- no lay/hatch churn in warm autumn.
  3. Hardy eggs: mortality uses Math.floor (no forced min) so the bank survives
     winter above the reserve and there is something to hatch.
  4. Random hatch + random egg mortality (fairer than stack/front order; also more
     true to a sediment egg bank).
RESULT: hatchlings ~27% small / 48% med / 26% giant (was ~0% small) across seeds.
Springs now include small. Side benefit: the hardy seed bank raised the safety
floor to 45 and dropped near-empty time to 4-8%. Medium still leads the hatch
because the autumn BREEDERS that bank the winter eggs are the later-succession
sizes -- ecologically honest, not forced to 50/50.

NOTE 2 (birth peak in early autumn, not summer): NOT a bug. Measured with
year_phase_probe.js: breeding RATE peaks at summer (phase 0.5), but BIRTHS and
POPULATION both peak ~2 months later (phase 0.667, early autumn) -- a genuine
population lag (the pool accumulates through summer and crests after the
productivity peak). Left as honest ecology. A cosmetic relabel (slide the autumn
boundary later so the peak reads as late summer) is available if @nastyasilavetra-dot prefers,
but the underlying dynamic is correct. NOT changed.

NOTE 3 (deep winter too short, wanted a bit longer): ATTEMPTED then REVERTED. A
wider midwinter breeding-zero band (breedRate offset) did lengthen/deepen winter,
but it crashed the tiny winter pool to a SINGLE size-class -- i.e. it made the
MONOCULTURE stretches worse (seed1 monoculture 7% -> 28%, near-empty -> 15%).
Monoculture was the higher-priority concern (fork-v6, note #2), so winter length
was reverted to the gentler curve. GENUINE TENSION for a future session: a longer
winter and less monoculture pull against each other at this pool's small size. A
longer winter WITHOUT the crash would need creatures to survive the cold dormant
(slower metabolism) rather than dying -- but fork-v2/v3 found that inverts the
population to a winter peak. Left as @nastyasilavetra-dot's call.

Scratch probes (not shipped): copresence_probe.js, egg_lifecycle_probe.js,
egg_probe.js, hatch_probe.js, year_phase_probe.js.

## fork-v8 (the redesign -- presentation overhaul + one storm-perf change)
Built with @nastyasilavetra-dot in Claude Design (the artifact editor), then imported here from
`~/Public/To Errant/tidepool.html` and ported into the fork's build structure:
the redesign's presentation replaced template.html, sim.js stayed authoritative,
tidepool.html was rebuilt (deployed-in-file, ASCII-clean, byte-identical to the
redesign save one inlining blank line). Verified ALIVE (test.js, pop 41-196).
This is almost entirely a LOOK/SOUND/LAYOUT pass; the ecology is untouched.

- LAYOUT: the console (#notebook) is reorganised into labelled sections --
  ident (TIDEPOOL brand + founded date), census (Living / Generation / Born /
  Passed -- "Passed", not "Deaths"), gauges (Tide bar + a new "Warmth" season
  bar), the population spark, and controls. New #expand button beside #fold.
  A #field holds the idle prompt + legend + inspector. New logrow: journal +
  storm chip + egg chip + a "pulse" status line. About card rewritten: Fable's
  letter + three mechanic cards (01 Crossflow, 02 Seasons & resting eggs,
  03 The needlefish), signed as a parting gift, July 2026.
- CREATURES: rendering reworked (legend now reads "hue marks its lineage").
- THE NEEDLEFISH IS NOW A LARGE STRANGE EVENT (the headline). The sim is
  UNCHANGED (updateApex + CFG.apex identical to fork-v7) -- this is pure
  presentation reframing a quiet giant-crop into an event you feel coming:
  * Render: enlarged to a ~412px luminous silver serpent ("a visitor from
    another world") with a radial glow (composite 'lighter'), a travelling-wave
    spine so the whole body bends as it swims, surfacing slowly (alpha ramps
    with age, brightest mid-water, fades at the rim).
  * Dread before sight: the whole pool DIMS and COOLS a shade while the apex is
    in or still unseen and coming -- "darkness arrives before the hunter"
    (a cool overlay scaled by apex age).
  * Audio (setDread): a deep dread voice -- two barely-detuned low sines whose
    beat IS the unease, plus a third -- swells in (~1.4s) while it stays and
    lifts as it sinks (~2.2s). Journal lines unchanged ("A shadow slides in from
    the deep water..." / "The great hunter turns and sinks back... sated.").
- SOUND: added setStorm (a churn track that rises ~1.5s and drains ~3s with the
  storm) alongside the existing pop drone / birth pings / tide bed / kill knell.
- THE ONE SIM CHANGE (storm-jitter perf -- storms had grown slow): storm
  buffeting switched gauss() -> rand() at both sites. Heading nudge is 1 random
  draw instead of 4; the surge shove now runs every OTHER tick at doubled
  magnitude. Net ~6x less RNG work per creature per tick during storms. It IS a
  behaviour change, but tuned so the accumulated random-walk drift over time is
  within ~4% of the old gauss() -- the wander looks chunkier (bigger, less
  frequent kicks, evenly-random vs bell-shaped), heading steering ~20% more
  erratic; no ecology (eat/breed/egg/death) touched. Verified ALIVE across the
  80k run. Chose to adopt @nastyasilavetra-dot's version: it's the perf fix she wanted, it
  preserves the motion, and it's what she designed and approved.
- Committed (first commit of the fork since v4's baseline): this redesign plus
  all the previously-uncommitted fork-v5..v7 work and scratch probes.

## fork-v9 (spring hatch spread out + strangers rebalanced toward small)
Two tweaks @nastyasilavetra-dot asked for after watching the redesign. Both in sim.js; verified
with a seeded 2-seed / 90k-tick harness (measure2.js, not shipped).

1. SPRING HATCH -- no more implosion. The bank hatched 2-6 eggs EVERY tick, so a
   ~150-egg winter bank drained in under a second at 60fps -- a visual "implosion"
   as the whole spring generation popped in at once. Now hatching is a slow
   STAGGERED TRICKLE: most ticks a couple eggs slip out at random, many ticks none
   (avg ~0.16/tick), so a full bank unfurls over ~10-20 real seconds -- a gentle
   spring bloom. A near-empty pool (< 10) still hatches briskly, so the seed-bank
   rescue is unchanged. Pure timing; total recruitment and who-hatches are the same.

2. STRANGERS ON THE TIDE, rebalanced toward SMALL. fork-v6 had forced the tide
   toward the top (30% hunters, 10% giants, empty-niche hunter-colonisation) to
   close tier-absences; @nastyasilavetra-dot found it artificial and wanted to SEE MORE SMALL
   newcomers. Journey (measured, all seeded):
   - First tried a full revert to randomGenome ("natural mix"): balance HELD (0%
     near-death across seeds) but tier presence went streaky/seed-dependent
     (giants present 20% in one seed, 91% in another) -- naturalness at the cost of
     the steady co-presence fork-v6 bought. One unseeded run dipped to pop 2.
   - Key finding (@nastyasilavetra-dot spotted it): HUNTERS are barely affected by the tide mix
     (present 42-57% either way) -- the predation SIZE-LAW, not immigration, gates
     them. The real free lever is GRAZER SIZE.
   - SHIPPED middle ground: the tide is now ~83% small grazers (size 0.5-1.2),
     ~12% hunters, ~5% big filter-feeders. So the sea mostly sends the small
     r-strategist base, while still refreshing the top tiers enough that they don't
     black out. immigrantGenome(w) no longer forces empty niches.
   RESULT (measure2.js, seeds 1&2, 90k; small = size<1.2 share of pop):
   - small share 53%/61% (forced) -> 85%/62% (new): a big lift where the pool used
     to run medium-heavy, neutral where it was already small -- i.e. the tide fills
     in small exactly when they're scarce. Medium tier thins (27%->5% in seed 1).
   - balance UNCHANGED-safe: 0% near-death both seeds, min pop 18-45.
   - hunters 47-57% (untouched); giants a real minority 10-22% (not eliminated).
- Scratch harnesses (not shipped): measure.js, measure2.js, impact.js.

## fork-v9 UI (bottom-panel cleanup, presentation only -- template.html)
@nastyasilavetra-dot found the log row chaotic. Three fixes, no sim change:
- EGG READOUT moved out of the log row into the Tide/Warmth gauges panel as a
  third line (.eggline), shown only when eggs are banked; trimmed to a bare count
  ("170 resting eggs"). It's seasonal state, so it lives with the season gauges.
- JOURNAL is now a NEWS TICKER: entries slide leftward (newest enters from the
  right), duplicated content for a seamless -50% loop, speed auto-paced to content
  width (~46px/s), soft mask-fade at both edges, hover-to-pause. Reduced-motion:
  no scroll, anchored to the newest entries.
- PULSE (pool-mood line) was overrunning its cap and ellipsizing. Rewrote all six
  mood strings short (<=33 chars) so they always fit; cap nudged 340->360px with
  ellipsis kept only as a safety net.
- Also fixed the About card, which still said eggs "hatch, all at once" -- now
  "wake in a slow bloom," matching the fork-v9 staggered hatch.
- ABOUT link: moved out of the log row into the TIDEPOOL ident pane as a third
  left-aligned line under "founded" -- plain grey text that warms to mimosa-gold
  on hover (no pill; a pill/button read as off there). It's a real <button>
  #about-open, wired to openAbout.
- PRIVACY: scrubbed @nastyasilavetra-dot's real name from the SHIPPED file -- "N." in the About
  letter, and rephrased the one sim.js comment that named her (comments inline
  into the published tidepool.html, so a shared artifact would have leaked it).
  0 mentions remain in tidepool.html. (PLAN.md is local, not shipped, so it still
  uses her name for readability.)

## To rebuild/redeploy
`node build.js`, keep ASCII-clean (`LC_ALL=C grep -cP "[^\x00-\x7F]" tidepool.html`
must print 0), then re-publish tidepool.html via the Artifact tool.
- SAME conversation that last published: re-publish the same file_path (no url
  needed) -- it keeps the current fork URL above.
- FRESH conversation: pass `url=` the CURRENT fork URL above to update in place.
  This only works from @nastyasilavetra-dot's current account (the one that published it on
  2026-07-24). The old an older URL is on a previous account and is dead to us.
tidepool.html is deployed-in-file (byte-identical to a fresh build of sim.js).
If the fork is judged too fragile/rogue, just drop it — mainline is independent.
