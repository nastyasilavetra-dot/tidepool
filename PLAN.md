# Tidepool — CROSSFLOW FORK (sexual reproduction)

Fork of the mainline (~/tidepool, v12). Built when @nastyasilavetra-dot asked to give the
creatures sex, with the safety measure of a separate artifact + separate
localStorage so the mainline is never touched.

**Fork artifact:** (superseded link removed)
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

## fork-v4 (apex predator + K-selection, to break the "giant lock")
@nastyasilavetra-dot observed: with seasonal breeding, big creatures ratchet to visible domination
cycle over cycle, and once they do the hunters can't survive (big are un-eatable).
probe_ratchet.js measured the dynamics across many seeds/levers. KEY FINDINGS:
- The ~80% big time-average is a STRUCTURAL WALL. No lever (shorter big lifespan,
  slower big breeding, an apex predator, even all combined) pushes the long-run big
  share below ~78-80% without endangering the pool. Reason (the deep finding):
  **the giants are load-bearing for winter survival.** They are the majority, long-
  lived, high-fecundity residents, so they lay most of the resting eggs that
  overwinter the pool. ANY big-suppressor -- fecundity OR predation -- thins the
  winter egg bank and can crater it (bad-luck seed dropped to live+eggs=4). Big
  dominance is the pool's overwintering STRATEGY, not just a nuisance.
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

## To rebuild/redeploy
`node build.js` then re-publish tidepool.html via Artifact tool to the FORK url
(pass url= the fork link above if session is fresh). Keep files ASCII-clean.
If the fork is judged too fragile/rogue, just drop it — mainline is independent.
