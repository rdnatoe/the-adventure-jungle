# The Adventure Jungle — Test Plan

**Status:** Final
**Date:** 2026-05-29
**Owner:** Rakesh
**Companion to:** `IMPLEMENTATION_PLAN.md` (milestones M0–M7) · `The Adventure Jungle Game Concept.docx`
**Toolchain:** Vitest (+ c8 coverage, happy-dom) · Phaser HEADLESS sim harness · Playwright (E2E, visual, perf, network) · custom flash/luminance analyzer

---

## 1. Quality Bars (definition of "good quality")

| Dimension | Bar |
|-----------|-----|
| Stability | 0 crashes / console errors on golden paths; no memory growth over a 10-min session |
| Correctness | Every concept-doc rule has an automated or scripted check (see §9 traceability) |
| Fairness | Each level is **solvable** on all 3 difficulties; chase never instant-deaths |
| Safety | Photosensitivity (<3 flashes/sec), colorblind-safe cues, **zero external network calls** |
| Performance | 60 fps mid-range / ≥30 fps low-end; initial load ≤ 6–8 MB |
| Fun | Kid playtest (age 6–7) completes Easy unaided and enjoys it (M6.5 gate) |

---

## 2. Test Pyramid (adapted for a Phaser game)

```
        ┌────────────────────────┐
        │  Manual / Kid Playtest │   few · highest confidence · "is it fun?", device feel
        ├────────────────────────┤
        │  E2E (Playwright)      │   golden paths, visual regression, perf, network=0
        ├────────────────────────┤
        │  Sim / Integration     │   headless deterministic gameplay: systems + entities together
        ├────────────────────────┤
        │  Unit (Vitest)         │   many · fast · pure logic: terrain, chase, score, state, save
        └────────────────────────┘
```
Unit is the widest band (game logic is very unit-friendly once isolated from rendering); **Sim** is the game-specific layer that replaces most "integration" testing.

---

## 3. Testability Enablers (build these in M0 — non-negotiable)

A canvas game is untestable without these. They are cheap up front, impossible to retrofit cleanly.

| Enabler | What it does | Enables |
|---------|--------------|---------|
| **Fixed timestep** (already decided) | deterministic simulation | reproducible physics/jump-arc assertions |
| **Seeded RNG service** | all randomness via one seedable PRNG (no raw `Math.random`) | reproducible sim/fuzz tests |
| **Headless sim harness** | runs systems (+ optional Phaser HEADLESS scene) with **scripted input frames**, steps N frames, exposes state | automated gameplay tests without a browser |
| **Debug/Test API** `window.__tj` | get/set state, inject input frames, load level/segment, set difficulty, force gap, teleport, read hearts/score/timer, fast-forward | Playwright E2E on a canvas |
| **Input as data** (intent frames) | inputs are a replayable array, not live events | record/replay, golden runs, bot solver |

> The Debug API is gated behind `import.meta.env.DEV`/a test flag so it never ships to players.

---

## 4. Test Types — What Each Covers

| Type | Tool | Scope | Examples |
|------|------|-------|----------|
| **Unit** | Vitest | pure functions/classes | `groundY(x)`, chase `gap` deltas, star rating, save migration, state transitions |
| **Sim/Integration** | Headless harness | systems + entities, deterministic | jump arc, auto-slide, hazard→heart, swim, catch→reset |
| **E2E** | Playwright | full game in browser via Debug API | win path, lose path, menu→difficulty→play, settings persist |
| **Visual regression** | Playwright screenshots | scenes/HUD render | Menu, HUD, Win/GameOver, each hazard (tolerance diff) |
| **Performance** | Playwright + `performance` | fps, memory, load, leaks | 10-min run memory flat; FPS on emulated mid/low device |
| **Accessibility/Safety** | custom analyzer + manual | flashing, color, motion, keyboard | electricity flash-rate, reduced-motion honored, kb-only play |
| **Solvability (bot)** | Headless harness | level beatability | ideal-input bot finishes each level × difficulty |
| **Privacy** | Playwright network intercept | external requests | assert **0** non-asset network calls |
| **Manual / Playtest** | humans + device lab | feel, fun, fragmentation | kid playtest, device matrix |

---

## 5. Coverage Targets

| Area | Target | Rationale |
|------|--------|-----------|
| `src/systems`, `src/player`, `src/levels`, `src/services` | **85–90% lines**, **100%** on chase/terrain/score/save core fns | business-critical logic |
| `src/input`, `src/config` | 80% | intent mapping + difficulty application matter |
| `src/scenes`, `src/ui`, `src/entities` | light unit; covered by Sim/E2E/visual | mostly framework glue |
| E2E golden paths | **100%** | win, lose, practice, each path type, each difficulty |
| Phaser/framework glue | — (skip) | don't chase coverage on the engine |

---

## 6. Per-Phase Test Plan & Exit Gates

### M0 — Setup & Spine
- **Build the test infra**: Vitest+coverage, Playwright, CI pipeline, sim harness skeleton, Debug API skeleton, seeded RNG.
- **Tests:** CI smoke (build OK, app boots with **0 console errors**); scene transitions Boot→Preload→Menu→Game; `EventBus` emit + **unsubscribe-on-shutdown**; `ObjectPool` get/release/reuse; **scene-restart leak baseline** (restart Game ×50 → listener & object counts return to baseline).
- **Exit gate:** CI green · boots desktop+mobile · restart leak test passes.

### M1 — Movement (flat road)
- **Unit:** key→intent map; touch-button→intent; **multi-touch OR-ing** (move+jump simultaneously); high-jump combo (run+jump) detection; state machine idle/run/jump/highjump/land transitions.
- **Sim:** deterministic **jump arc** (apex height + landing frame within ε); **identical across simulated 30/60/120 Hz** (fixed-step proof); run reaches target speed; camera follows + clamps to bounds.
- **E2E:** press Right → `state.player.x` increases; Space → `state.player.grounded=false`.
- **A11y:** keyboard-only playable; touch hit-areas ≥ min size.
- **Exit gate:** movement deterministic across refresh rates · move+jump works on touch.

### M2 — Terrain (hills + slide)
- **Unit:** `groundY(x)` on polyline; slope angle; **seam continuity** (loader rejects discontinuous segments); slide trigger threshold; slide accel/cap.
- **Sim:** uphill slows; downhill auto-slides; jump-while-sliding keeps momentum; land re-acquires field with **no sink/jitter** (player.y == groundY ± ε over 1000 frames).
- **Property/fuzz:** random valid terrains → player never penetrates ground, never launched at seams.
- **Exit gate:** terrain unit ≥90% · no sink/jitter in long sim.

### M3 — Hazards & Blocks
- **Unit:** electricity cycle on/off + **forgiveness window**; hazard hitbox **smaller than sprite**; damage = exactly 1 heart; **i-frame** duration blocks repeat damage.
- **Sim:** small fire cleared by normal jump; **long fire needs high jump** (normal jump → damage); small vs tall block analogous; fire/elec/monster each −1 heart; one contact = one hit (i-frames).
- **Safety (automated):** sample electricity FX luminance per frame → **flash rate < 3/sec**, no large-area (> ~25% screen) luminance swap.
- **Pooling:** spawn/despawn 100s of hazards → pool reuse, no unbounded allocation; restart leak holds.
- **A11y:** each hazard maps to a distinct shape + audio-cue id (assert mapping); colorblind screenshot review (manual).
- **Exit gate:** all hazard rules pass · photosensitivity test passes.

### M4 — Water & Swim
- **Unit:** enter/exit zone state switch; buoyancy replaces gravity; jump = swim-up impulse.
- **Sim:** swim forward/back/up; floating blocks collide; electric water damages; **water is never instant death** (enter with full control, survive).
- **Exit gate:** swim section completable · no death-on-water.

### M5 — Chase + HUD
- **Unit:** each event adjusts `gap` by expected delta (stall/hit/backward/missed-jump close; run/slide/powerup/clear open); catch threshold fires **once**; monster lerps to target; **monster = left bound** (player.x ≥ monster.x + margin); difficulty rates applied.
- **Sim:** stand still → monster closes → catch → −1 heart + gap reset + i-frames; sustained running → gap opens; long backward → gap closes (per doc).
- **E2E + visual:** MonsterMeter shows Far/Near/Run-Fast correctly; HUD hearts/stars/timer update via EventBus with **no desync**; HUD visual snapshot.
- **Exit gate:** chase fair & deterministic · HUD bound to events, no desync.

### M6 — Full Loop
- **Unit:** score points; **star-rating boundaries** (1=complete, 2=≥1 heart, 3=all hearts + ≤durationTarget) incl. off-by-one; elapsed-timer accuracy; **SaveService load/save + version migration + corrupt-data fallback**; difficulty presets; **Practice** (no monster, no timer, no death).
- **Integration/Sim:** full level → reach Queen → Win with correct stars; lose all hearts → GameOver (friendly copy); buttons (Play Again / Try Again / Choose Difficulty / Practice) route correctly; **Next Level hidden** in MVP.
- **Solvability bot:** ideal-input bot completes `level01` on Easy/Brave/Super.
- **E2E golden paths:** win, lose, practice, difficulty select, **settings persist across reload** (mute, reduced-motion).
- **Audio:** **audio unlocks on first gesture**; mute truly silences; music tempo ramps as `gap` shrinks.
- **Exit gate:** all golden-path E2E green · solvability passes all difficulties · save versioning works.

### M6.5 — GREYBOX GATE (mostly manual)
- **Kid playtest protocol:** observe a 6–7 y/o on Easy with **no instructions**. Record: did they finish? where confused? frustration vs delight signals? Repeat ≥3 kids if possible.
- **Balance tuning loop** using sim metrics (avg attempts, catch frequency, heart loss per section).
- **Exit gate (go/no-go to art):** kid completes Easy unaided · reports it's fun · no unwinnable section (bot + human confirmed).

### M7 — Assets, Polish & Final QA
- **Asset integrity:** every `AssetKeys` resolves (no missing-texture/frame); audio plays; **asset bundle ≤ 6–8 MB enforced in CI**; `CREDITS.md` completeness/license check.
- **Visual regression:** full pass on all scenes after art swap (re-baseline).
- **Performance:** FPS ≥ targets on emulated mid/low devices; **memory flat over 10 min** (leak); load-time budget; particle caps respected.
- **Accessibility full pass:** re-run photosensitivity with real art; colorblind review; reduced-motion honored everywhere; voice-over present; keyboard nav complete.
- **Compatibility:** full device matrix (see §8).
- **Exit gate:** release checklist 100% · perf + a11y + compat green · regression suite green.

---

## 7. Whole-Game Suites

**A. Regression suite (CI, every PR):** all unit + sim + E2E golden paths + photosensitivity + solvability + restart-leak + asset-budget + **network=0**.

**B. Acceptance suite (executable traceability):** see §9 — one check per concept requirement.

**C. Release checklist (manual + automated):**
- [ ] **Privacy:** 0 external network requests; no analytics/trackers; no PII stored (only settings + best stars).
- [ ] **Safety:** photosensitivity pass; non-scary content review; friendly lose copy.
- [ ] **A11y:** colorblind cues, reduced-motion, mute, keyboard, voice-over.
- [ ] **Perf:** fps + load + memory on device matrix.
- [ ] **Compat:** device matrix green.
- [ ] **Content:** all strings via i18n; CREDITS complete; no placeholder assets remain.

---

## 8. Manual & Device Matrix

| Platform | Browser | Input | Priority |
|----------|---------|-------|----------|
| Windows desktop | Chrome/Edge/Firefox | keyboard | P0 |
| macOS desktop | Safari | keyboard | P1 |
| **Chromebook** | Chrome | kb + touch | **P0** (school context) |
| iPad | Safari | multi-touch | P0 |
| Android tablet | Chrome | multi-touch | P0 |
| Phone (landscape) | Chrome/Safari | multi-touch | P1 |

Each device: complete Easy + sample Brave/Super; verify touch ergonomics, orientation overlay, audio unlock, no jank.
**Cloud:** nightly Playwright device emulation; spot-check real hardware before release.

---

## 9. Requirement → Test Traceability (executable acceptance)

| Concept requirement | Test type | Check |
|---------------------|-----------|-------|
| Run / jump / high-jump | unit + sim | clears small (jump) & tall (high-jump) obstacles |
| Hill walk + auto-slide | sim | downhill slides; jump mid-slide works |
| Fire/Electricity/Blocks | sim + safety | each −1 heart; long/tall need high-jump; elec timed & forgiving; flash-safe |
| Swim | sim | swims all directions; never instant death |
| Monster chase, no instant-death | unit + sim | gap opens/closes per rules; catch = −1 heart |
| 3 hearts + friendly game-over | sim + E2E | hearts deplete; soft "Try again!" copy |
| Web Stars + 1–3 stars | unit + sim | collected; rating by hearts + time |
| 3 difficulties + Practice | unit + E2E | Easy default; Practice = no monster/timer/death |
| Win at Queen Spider | sim + E2E | goal trigger → Win + sparkle |
| Bright, non-scary, no flashing | safety + manual | photosensitivity + content review |
| No data/ads/IAP | privacy | network=0; storage audit |

---

## 10. CI Cadence

| Stage | Runs | Suite |
|-------|------|-------|
| Local pre-commit | lint · typecheck · **fast unit** | seconds |
| PR | unit · sim · E2E golden · visual · leak · asset-budget · network=0 · deploy preview | minutes |
| Nightly | full device-emulation matrix · perf · extended fuzz/property · solvability all levels | longer |
| Release | full regression + manual device matrix + release checklist | gated |

---

## 11. Defect Severity & Triage

| Sev | Definition | Action |
|-----|-----------|--------|
| **S0** | Crash · progression-blocker · save loss · **safety (flashing)** | Block release; fix now |
| **S1** | Broken core mechanic · unwinnable section · audio fully dead | Block release |
| **S2** | Visual/audio glitch · minor HUD desync · ergonomics | Fix before release if time |
| **S3** | Polish / nice-to-have | Backlog |

---

## 12. Gaps & Risks in the Test Approach

| Risk | Mitigation |
|------|------------|
| Canvas E2E brittleness (no DOM) | Assert via **Debug API state**, not pixels; screenshots only for visual regression with tolerance |
| "Fun" not automatable | **M6.5 human gate** + sim metrics (attempts, catch freq) |
| Real-device perf hard to automate | Nightly cloud emulation + manual spot-checks |
| Photosensitivity test is heuristic | Pair automated flash analyzer with manual expert review |
| Generated-asset variability | Lock/snapshot final assets; enforce budget; visual re-baseline once |
| Sim ≠ real input timing | Periodically validate sim against a recorded real-input golden run |
```
