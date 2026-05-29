# The Adventure Jungle — FINAL Architecture & Implementation Plan

**Status:** Final (v2 — gap-reviewed)
**Date:** 2026-05-29
**Owner / Decider:** Rakesh
**Source of truth:** `The Adventure Jungle Game Concept.docx`
**Changelog:** v2 closes 22 gaps from the system-design review (terrain/physics contract, update order, fixed timestep, pooling, multi-touch, listener teardown, audio unlock, timer/respawn semantics, accessibility & photosensitivity safety, support matrix, traceability).

---

## 0. Locked Constraints

| Constraint | Decision |
|------------|----------|
| Genre / audience | 2D side-scroller for children 6–10 (forgiving, safe, replayable) |
| Stack | **Phaser 3 (3.80+) + TypeScript + Vite** |
| Assets | **Source CC0 + generate**, behind a swappable `AssetKeys` layer |
| Platform | **Responsive**: keyboard (desktop) + large multi-touch buttons (tablet/phone) |
| Performance target | 60 fps mid-range; ≥30 fps low-end (Chromebooks/older tablets) |
| Timer | **Elapsed stopwatch** for star rating — *not* a fail condition |
| Privacy | **No** chat / ads / IAP / external links / data collection / analytics |
| MVP | One 120s level (5 sections), 3 paths, 3 hazards, 5 actions, 3 hearts, Web Stars, win/lose, 3 difficulties + Practice |

---

## ADR-001 — Engine & Stack

**Decision: Phaser 3 + TypeScript + Vite.**

| Option | Built-ins | Verdict |
|--------|-----------|---------|
| **Phaser 3** | physics, scenes, sprites, audio, responsive scale, camera, input | **Chosen** |
| Kaplay | lighter, fewer systems | Runner-up |
| Vanilla Canvas | none (build everything) | Rejected for MVP |
| PixiJS | renderer only | Rejected |

Batteries-included, first-class TS, official Vite template. Trade-off: ~1 MB runtime; Arcade physics is AABB-only → slopes solved in ADR-002.

---

## ADR-002 — Runtime & Code Architecture

**1. Scenes = top-level state machine; HUD/touch in a parallel `UIScene`.**
```
Boot → Preload → Menu → Game (+ UIScene overlay) → Win
   │      │        │       │  ▲                       └ GameOver
   │      │        │       └──┴ Pause (overlay)
   │      │        └ Settings (overlay)
   │      │        └ Practice = Game{ practice:true }
```

**2. Terrain = height-field (see §5 for the full contract).** Ground is a global `groundY(x)`; slope steepness drives auto-slide. Light, tunable, testable. (Matter.js rejected as overkill; stepped platforms rejected as ugly.)

**3. Monster = "tension meter," not AI.** One scalar `gap`; mistakes close it, good play opens it; `gap ≤ catch` → −1 heart + reset. Can't path-fail, always fair, difficulty-scalable. The monster also acts as the **soft left world bound**.

**4. Levels are data** — ordered `segments` (`road|hill|water`) with terrain profile + spawn list. MVP's 5 sections are data; full 5 levels + difficulties reuse the loader. *(Authoring: hand-coded TS now; **Tiled** import is the scaling path.)*

**5. Entities = Phaser sprites + composition** (not full ECS). `Player extends Arcade.Sprite` + `PlayerStateMachine`; shared `Hazard` base; cross-entity logic lives in **Systems**.

**6. Input = intent-based.** `InputController` maps keyboard **and** multi-touch buttons → intents (`moveLeft/right`, `jump`, `highJump`). Logic never reads raw keys.

---

## 1. System Architecture

```
Phaser.Game  (Scale.FIT 1280×720 · Arcade physics · FIXED 60fps step)
│
├─ Scenes:  Boot → Preload → Menu → Game ⇄ Pause/Settings → Win / GameOver
│                                    └─ UIScene (parallel HUD + touch)
│
├─ GameScene orchestrates Systems (fixed update order — see §4):
│   Terrain · Water · Hazard · Chase · Collectible · Health · Score · PowerUp · Audio
│
├─ Entities:  Player(+StateMachine) · Monster · QueenSpider
│             Fire · Electricity · Block · WebStar · PowerUp     (all POOLED)
│
├─ Config:    GameConfig · Difficulty · Balance · AssetKeys · i18n/en
├─ Services:  SaveService(localStorage, versioned) · EventBus(typed) · ObjectPool
└─ Data:      levels/level01 (segments + spawns)
```
Scenes communicate only via the typed **EventBus** (`hearts:changed`, `star:collected`, `monster:near`, `level:won`…). **Every scene removes its listeners on `shutdown`** to survive constant "Play Again" restarts without duplicate handlers.

---

## 2. Project Structure

```
the-adventure-jungle/
├─ index.html · package.json · tsconfig.json · vite.config.ts
├─ .github/workflows/ci.yml        # lint · typecheck · test · build
├─ public/assets/                  # SHIPPED: atlases/ audio/ fonts/ ui/ voice/
├─ assets-src/                     # raw sourced/generated art (not shipped)
├─ docs/  IMPLEMENTATION_PLAN.md · CREDITS.md (asset licenses)
├─ src/
│  ├─ main.ts                      # Phaser.Game bootstrap (fixed step, scale)
│  ├─ config/  GameConfig · Difficulty · Balance · AssetKeys
│  ├─ i18n/    en.ts               # ALL user-facing strings (non-reader friendly)
│  ├─ scenes/  Boot · Preload · Menu · Settings · Game · UI · Pause · Win · GameOver
│  ├─ entities/ Player · Monster · QueenSpider
│  │   ├─ hazards/ Fire · Electricity · Block
│  │   └─ collectibles/ WebStar · PowerUp
│  ├─ systems/ Terrain · Water · Chase · Hazard · Collectible
│  │           · Health · Score · PowerUp · Respawn · AudioManager
│  ├─ player/  PlayerStateMachine
│  ├─ input/   InputController      # keyboard + multi-touch → intents
│  ├─ levels/  types · level01 · index
│  ├─ ui/      Hearts · StarCounter · Timer · MonsterMeter · TouchControls · A11yCues
│  ├─ services/ SaveService · EventBus · ObjectPool
│  └─ utils/
└─ tests/unit/                      # vitest
```

---

## 3. Core Data Model

```ts
type PathType = 'road' | 'hill' | 'water';
interface TerrainPoint { x: number; y: number; }   // height-field, segment-relative

interface Spawn {
  kind: 'fire' | 'electricity' | 'block' | 'webstar' | 'powerup' | 'checkpoint';
  x: number;                 // offset within segment
  y?: number;                // default = groundY(x); override for floating/electric-gate
  variant?: string;          // fire: small|long · block: small|tall · elec: cycleMs · powerup: type
}
interface Segment { id: string; type: PathType; length: number;
                    terrain: TerrainPoint[]; spawns: Spawn[]; }
interface Level   { id: string; name: string; durationTarget: number;  // sec → star rating
                    segments: Segment[]; }

interface DifficultyConfig {
  id: 'easy'|'brave'|'super'; hearts: number; runSpeed: number;
  monsterBaseGap: number; monsterApproachRate: number; monsterRecoverRate: number;
  obstacleDensity: number;          // 0..1 spawn multiplier
  electricityForgiveness: number;   // extra "safe" ms on gates
  jumpAssist: number;               // coyote + buffer ms
  powerUpFrequency: number;         // filters authored power-ups (resolves data-vs-random)
}

interface SaveData { version: 1; settings: Settings; bestStars: Record<string,number>; }
interface Settings { muteAll: boolean; music: number; sfx: number; reducedMotion: boolean; }
```
**World assembly:** segment world-offset = Σ prior lengths; **loader asserts terrain seam continuity** (segment end-y == next start-y) so road→hill→water joins are smooth.
**Forgiveness (Balance):** coyote time, jump buffering, hazard hitboxes smaller than art, post-hit i-frames, water never instant-death.

---

## 4. Per-Frame Update Order (GameScene.update)
The single most bug-prone area — fixed and explicit:
```
1. InputController.sample()        → intents (kb + multi-touch, OR-ed)
2. Player.applyIntents()           → desired velocity / requested actions
3. PlayerStateMachine.update()     → resolve state (jump impulse / swim / slide accel)
4. [Arcade physics step]           → integrate velocity, resolve AABB vs blocks/walls
5. TerrainSystem.postPhysics()     → if crossing field downward: snap y, vy=0, grounded;
                                      compute slope → slide accel for next frame
6. WaterSystem.update()            → enter/exit zones, buoyancy/drag
7. HazardSystem.update()           → advance electricity cycles; overlaps → damage requests
8. HealthSystem.process()          → apply damage if not i-framed; emit hearts:changed
9. ChaseSystem.update()            → adjust gap from events; lerp monster x; left-bound
10. CollectibleSystem.update()     → overlaps → collect + score
11. [Camera follow within bounds]
12. EventBus.flush()               → UIScene updates HUD
```

---

## 5. Terrain ↔ Physics Contract (the risky part, fully specified)
- **Ground** = global `groundY(x)` from concatenated segment polylines. **Not** an Arcade body.
- **Player** has an Arcade body with gravity. Three states:
  - **AIRBORNE** (jump/fall): gravity on. After physics, if `player.bottom ≥ groundY(x)` while descending → **land**: set y so bottom = groundY(x), vy=0, grounded=true.
  - **GROUNDED**: gravity counteracted; y driven to groundY(x). Slope θ = local field angle. Downhill & |θ| > slideThreshold → **SLIDE** (accel along slope, capped). Jump → AIRBORNE (`vy = −impulse`; high jump = larger impulse).
  - **SWIM** (inside water zone): gravity → buoyancy + drag; full vertical control; jump = swim-up impulse; exit restores.
- **Static blocks / fire** = Arcade **static bodies** authored at `groundY(x)` (override y for floating-in-water or full-height electric gates). Tall blocks = taller bodies → need high jump. → **All slope logic in TerrainSystem; all barrier logic in Arcade.** Clean seam, unit-testable.

---

## 6. Accessibility & Child-Safety (elevated to first-class)
- **Photosensitivity (WCAG 2.3.1):** electricity is **localized sprite animation only — no full-screen flashes**, capped < 3 flashes/sec; reduced-motion calms it further. Same rule for win sparkles.
- **Colorblind-safe:** hazards differ by **shape + motion + icon**, not color — fire = flickering teardrop, electricity = jagged arc + gate posts, block = solid stone; each paired with a distinct **audio cue**.
- **Non-readers (age 6):** icon-first buttons, minimal text, optional short **voice-over** ("Tap to jump!", "You win!"); all copy centralized in `i18n/en.ts`.
- **Reduced-motion** toggle (calms parallax, particles, screen shake).
- **Mute/volume** always reachable (Menu + Pause).

---

## 7. Performance, Assets, Responsive, Support

**Performance budget:** 60 fps mid-range / ≥30 fps low-end. **Object pooling** for hazards, stars, particles, sparks. Fixed timestep. Atlas-batched draws; cap particle counts; cull off-screen.

**Asset pipeline (source + generate):** CC0 packs (Kenney/OpenGameArt) + generated Tiny Legs/Monster/Queen → packed atlases (WebP where supported, PNG fallback). Audio CC0/generated, ogg + m4a. **Initial load ≤ ~6–8 MB**, single Preload + progress bar (one-level MVP). Every key in `AssetKeys.ts`; every license in `CREDITS.md` (CC0-first).

**Responsive & touch:** Scale.FIT + autoCenter, 1280×720 design res. `TouchControls` in UIScene on coarse-pointer devices; **multi-touch** (move+jump simultaneously) via per-button pointer tracking; canvas key-focus handled for itch.io embeds; portrait → "rotate to landscape" overlay.

**Support matrix:** Desktop Chrome/Edge/Firefox/Safari (latest-2, Win/macOS/ChromeOS); iPad Safari; Android Chrome; **Chromebooks**. Floor: WebGL1, ES2019, ~2 GB RAM.

**Audio unlock:** AudioManager resumes WebAudio on first `pointerdown`/`keydown`, then starts BGM; music tempo ramps as `gap` shrinks.

---

## 8. Milestones (~3.5–4.5 weeks, single focused dev; asset workstream parallel from M1)

| # | Milestone | Exit criteria | Est. |
|---|-----------|---------------|------|
| **M0** | Setup & spine | Vite+TS+Phaser, **fixed-step** config, responsive scale, Boot→Menu→Game (placeholders), **EventBus + scene-teardown**, **ObjectPool util**, **CI** (lint/typecheck/test/build) | 1 d |
| **M1** | Movement (flat road) | Intent input (kb + **multi-touch**), Player state machine (run/jump/high-jump), camera+bounds, parallax, minimal mute toggle | 2–3 d |
| **M2** | Terrain (hills+slide) | Height-field per **§5 contract** + **unit tests** + seam assertion; auto-slide; jump-while-sliding | 2–3 d |
| **M3** | Hazards & blocks | Fire/Block/Electricity (**pooled**, **photosensitivity-safe**, **shape+audio cues**), HealthSystem 3 hearts + i-frames + knockback | 3 d |
| **M4** | Water & swim | Water zones, swim buoyancy contract, floating blocks, electric water | 2 d |
| **M5** | Chase + HUD | ChaseSystem tension meter, **monster = left bound**, backward rule, MonsterMeter + Hearts/Stars/Timer (UIScene), catch → −1 heart | 2–3 d |
| **M6** | Loop complete | Web Stars, ScoreSystem (1–3 stars, **elapsed timer**), Win/GameOver (friendly copy, buttons; **Next Level hidden**), 3 difficulties, **Practice**, **Settings** (mute/music/sfx/reduced-motion), **versioned SaveService**, **audio unlock** + music ramp | 3 d |
| **M6.5** | **GREYBOX GATE** | Playable end-to-end on placeholders; **kid playtest on Easy** confirms it's fun *before* art spend. Tune Balance. | 1–2 d |
| **M7** | Assets + polish + QA | Swap generated atlases/audio + voice-over, animations, particles (sparkles/mud), accessibility pass, **device-matrix QA**, perf profiling, CREDITS | 3–5 d |

MVP level = M1–M6 mapped to the doc's 5 sections (Jungle Road → First Hill → Electric Road → Water Pond → Final Chase to the Queen).

---

## 9. Requirement Traceability (concept → milestone → acceptance)

| Concept requirement | Milestone | Acceptance check |
|---------------------|-----------|------------------|
| Tiny Legs run/jump/high-jump | M1 | Crosses small + tall blocks on road |
| Hill walk + auto-slide | M2 | Downhill slides, can jump mid-slide |
| Fire / Electricity / Blocks | M3 | Each costs 1 heart; small=jump, long/tall=high-jump; elec is timed & forgiving |
| Swim | M4 | Enters water → swims, jump = up |
| Monster chase, never instant-death | M5 | Gap closes on mistakes, opens on good play; catch = −1 heart |
| 3 hearts, friendly game-over | M5/M6 | HUD hearts; soft "Try again!" copy |
| Web Stars + 1–3 star rating | M6 | Stars collected; rating by hearts+time |
| 3 difficulties + Practice | M6 | Easy default; Practice has no monster/timer |
| Win at Queen Spider | M6 | Goal trigger → Win scene + sparkle anim |
| Bright, non-scary, no flashing | M3/M7 | Photosensitivity + colorblind checks pass |
| No data/ads/IAP | all | None present; static host |

---

## 10. Testing, Build, Deploy
- **Unit (vitest):** terrain `groundY`/slope→slide, seam continuity, chase `gap` math, score→stars, state transitions, save load/version.
- **CI:** lint + typecheck + test + build on every commit; PR deploy preview.
- **Manual matrix:** each difficulty × {desktop kb, iPad, Android, Chromebook}; verify forgiveness + no unwinnable section + photosensitivity.
- **Deploy:** static `dist/` → Netlify / Cloudflare Pages / itch.io. No backend (privacy by design). Optional PWA later.

---

## 11. Risks & Open Decisions
| Risk | Mitigation |
|------|------------|
| Terrain tuning eats time | Isolated TerrainSystem + unit tests + Balance constants |
| "Is it fun?" unknown | **M6.5 greybox gate before art** |
| Asset/licensing sprawl | CC0-first, AssetKeys registry, CREDITS log |
| Chase feels unfair | Tension meter + generous recover + i-frames + no instant-death |
| Touch ergonomics | Big spaced buttons, multi-touch, real-device tests from M1 |
| Photosensitive flashing | Localized FX, <3/sec cap, reduced-motion |

**Defaults chosen (override anytime):** timer = elapsed (no time-loss); heart loss keeps position (no checkpoint respawn in single-level MVP); "Next Level" hidden for MVP; no analytics.

---

## 12. Action Items
1. [ ] M0: scaffold (Vite+Phaser+TS), fixed-step, EventBus+teardown, ObjectPool, CI.
2. [ ] M1: InputController (multi-touch) + Player + StateMachine.
3. [ ] M2: TerrainSystem per §5 + unit tests + seam assertion.
4. [ ] M3: pooled, photosensitivity-safe hazards + HealthSystem.
5. [ ] M4: WaterSystem. M5: ChaseSystem + left-bound + HUD.
6. [ ] M6: stars/score/timer, win/lose, difficulties, Practice, Settings, versioned save, audio unlock.
7. [ ] **M6.5: greybox kid playtest — go/no-go before art.**
8. [ ] M7: integrate generated assets, accessibility pass, device-matrix QA, CREDITS.
