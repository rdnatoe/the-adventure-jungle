// Procedurally-generated art for "The Adventure Jungle".
//
// HARD CONSTRAINT: all art is drawn at runtime with Phaser Graphics. There are
// NO image files and NO network requests anywhere in this project. Every entry
// in `TEX` (see config/assetKeys.ts) is baked into a GPU texture here exactly
// once, then the throwaway Graphics object is destroyed.
//
// Art direction: bright, cute, NON-scary, geometric. Flat colors with a few
// highlights, rounded shapes, big friendly eyes. Audience ages 6-10.

import Phaser from 'phaser';
import { TEX } from '../config/assetKeys';
import { GAME } from '../config/gameConfig';

/** Scroll factors the parallax background layers use. */
export const PARALLAX = { far: 0.25, near: 0.55 } as const;

// ---------------------------------------------------------------------------
// Tiny helpers (all params typed for strict mode)
// ---------------------------------------------------------------------------

type G = Phaser.GameObjects.Graphics;

/** A 2D point usable by fillPoints/strokePoints. */
type Pt = { x: number; y: number };

/**
 * Run `draw` against a fresh, off-scene Graphics object and bake the result
 * into a texture named `key`. No-op if the texture already exists, so calling
 * generateAllTextures() more than once is safe.
 */
function bake(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (g: G) => void
): void {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({}, false);
  draw(g);
  g.generateTexture(key, width, height);
  g.destroy();
}

/** Linear interpolate one 0-255 channel. */
function lerpChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

/** Blend two 0xRRGGBB colors. t=0 => a, t=1 => b. */
function mixColor(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 0xff;
  const ag = (a >> 8) & 0xff;
  const ab = a & 0xff;
  const br = (b >> 16) & 0xff;
  const bg = (b >> 8) & 0xff;
  const bb = b & 0xff;
  return (
    (lerpChannel(ar, br, t) << 16) |
    (lerpChannel(ag, bg, t) << 8) |
    lerpChannel(ab, bb, t)
  );
}

/**
 * Paint a smooth vertical gradient as N stacked rects of interpolated color.
 * Phaser Graphics has no real gradient, so we approximate.
 */
function vGradient(
  g: G,
  x: number,
  y: number,
  w: number,
  h: number,
  top: number,
  bottom: number,
  bands = 32
): void {
  const step = h / bands;
  for (let i = 0; i < bands; i++) {
    g.fillStyle(mixColor(top, bottom, i / (bands - 1)), 1);
    // +1 overlap avoids hairline seams between bands.
    g.fillRect(x, y + i * step, w, step + 1);
  }
}

/** A pair of big friendly cartoon eyes centered around (cx,cy). */
function friendlyEyes(
  g: G,
  cx: number,
  cy: number,
  spread: number,
  rx: number,
  ry: number,
  pupil: number,
  look = 0
): void {
  for (const sx of [-1, 1]) {
    const ex = cx + sx * spread;
    // white
    g.fillStyle(0xffffff, 1);
    g.fillEllipse(ex, cy, rx * 2, ry * 2);
    // dark pupil, nudged toward `look`
    g.fillStyle(0x222233, 1);
    g.fillCircle(ex + look, cy + ry * 0.18, pupil);
    // sparkle highlight
    g.fillStyle(0xffffff, 1);
    g.fillCircle(ex + look - pupil * 0.4, cy + ry * 0.18 - pupil * 0.4, pupil * 0.32);
  }
}

/** Star points (n-point) into an array for fillPoints. */
function starPoints(cx: number, cy: number, outer: number, inner: number, n: number): Pt[] {
  const pts: Pt[] = [];
  const step = Math.PI / n;
  let a = -Math.PI / 2; // first point straight up
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
    a += step;
  }
  return pts;
}

/** Draw a smile arc (mouth) using stroked path. */
function smile(g: G, cx: number, cy: number, r: number, width: number, color = 0x222233): void {
  g.lineStyle(width, color, 1);
  g.beginPath();
  g.arc(cx, cy, r, Phaser.Math.DegToRad(20), Phaser.Math.DegToRad(160), false);
  g.strokePath();
}

// ---------------------------------------------------------------------------
// Characters
// ---------------------------------------------------------------------------

/** TEX.player — "Tiny Legs" the cute purple/indigo spider (~48x64). */
function drawPlayer(g: G): void {
  const w = 48;
  const h = 64;
  const cx = w / 2;
  const bodyY = 38;
  const bodyR = 17;

  // legs first (so body overlaps their roots) — four per side, rounded.
  g.lineStyle(4, 0x4b3b8f, 1);
  for (const sx of [-1, 1]) {
    const baseX = cx + sx * (bodyR - 4);
    const angles = [-26, -6, 14, 34];
    for (let i = 0; i < angles.length; i++) {
      const rad = Phaser.Math.DegToRad(angles[i]);
      const ky = bodyY + i * 3 - 6;
      const mx = baseX + sx * 9;
      const my = ky - 7 + Math.sin(rad) * 4;
      const ex = baseX + sx * 17;
      const ey = ky + 8;
      g.beginPath();
      g.moveTo(baseX, ky);
      g.lineTo(mx, my); // knee
      g.lineTo(ex, ey); // foot
      g.strokePath();
    }
  }

  // small rounded head bump on top
  g.fillStyle(0x6a52c7, 1);
  g.fillCircle(cx, bodyY - bodyR + 4, 11);

  // round body (indigo) with a lighter belly highlight
  g.fillStyle(0x5a43b8, 1);
  g.fillCircle(cx, bodyY, bodyR);
  g.fillStyle(0x6f57d4, 1);
  g.fillEllipse(cx, bodyY + 4, bodyR * 1.2, bodyR * 1.1);
  g.fillStyle(0x8a73e8, 0.6);
  g.fillEllipse(cx - 4, bodyY - 5, bodyR * 0.7, bodyR * 0.5); // top sheen

  // BIG friendly eyes on the head bump
  friendlyEyes(g, cx, bodyY - bodyR + 2, 5.5, 4.5, 5.5, 2.4, 0.6);

  // happy smile under the eyes
  smile(g, cx, bodyY - bodyR + 9, 5, 2.5);

  // rosy cheeks
  g.fillStyle(0xff9ec4, 0.55);
  g.fillCircle(cx - 11, bodyY - 6, 3);
  g.fillCircle(cx + 11, bodyY - 6, 3);
}

/** TEX.monster — goofy green/teal blob, comical, no teeth/claws (~76x68). */
function drawMonster(g: G): void {
  const w = 76;
  const h = 68;
  const cx = w / 2;
  const cy = 38;

  // little rounded bumps around the top (friendly, not spiky)
  g.fillStyle(0x2fae8e, 1);
  for (const dx of [-22, -8, 8, 22]) {
    g.fillCircle(cx + dx, cy - 22, 7);
  }

  // main blob body
  g.fillStyle(0x35c79c, 1);
  g.fillEllipse(cx, cy, 64, 56);
  // belly highlight
  g.fillStyle(0x57e0b6, 1);
  g.fillEllipse(cx, cy + 6, 46, 40);
  g.fillStyle(0x8ff2d6, 0.5);
  g.fillEllipse(cx - 8, cy - 8, 26, 18); // sheen

  // two little feet
  g.fillStyle(0x2fae8e, 1);
  g.fillRoundedRect(cx - 22, h - 12, 16, 12, 5);
  g.fillRoundedRect(cx + 6, h - 12, 16, 12, 5);

  // googly eyes (extra-big & wobbly looking)
  friendlyEyes(g, cx, cy - 6, 12, 9, 10, 4.5, -1.5);

  // big goofy open smile (filled, soft — no teeth)
  g.fillStyle(0x1f7a63, 1);
  g.beginPath();
  g.arc(cx, cy + 10, 12, Phaser.Math.DegToRad(0), Phaser.Math.DegToRad(180), false);
  g.fillPath();
  // little tongue
  g.fillStyle(0xff8fae, 1);
  g.fillCircle(cx, cy + 18, 5);

  // a single silly antenna with a ball tip
  g.lineStyle(3, 0x2fae8e, 1);
  g.beginPath();
  g.moveTo(cx, cy - 26);
  g.lineTo(cx + 6, cy - 36);
  g.strokePath();
  g.fillStyle(0xffe066, 1);
  g.fillCircle(cx + 7, cy - 38, 4);
}

/** TEX.queen — elegant pink/gold spider with crown + glow ring (~96x128). */
function drawQueen(g: G): void {
  const w = 96;
  const h = 128;
  const cx = w / 2;
  const cy = 74;
  const bodyR = 28;

  // soft glow ring (layered translucent rings)
  for (let i = 0; i < 4; i++) {
    g.fillStyle(0xffd6ef, 0.10);
    g.fillCircle(cx, cy, bodyR + 18 - i * 3);
  }

  // graceful long legs (gold), four per side
  g.lineStyle(4, 0xe0a93a, 1);
  for (const sx of [-1, 1]) {
    const baseX = cx + sx * (bodyR - 6);
    const sets = [
      { kx: 22, ky: -14, fx: 34, fy: -2 },
      { kx: 24, ky: -2, fx: 38, fy: 12 },
      { kx: 22, ky: 10, fx: 34, fy: 26 },
      { kx: 18, ky: 20, fx: 28, fy: 36 },
    ];
    for (const s of sets) {
      g.beginPath();
      g.moveTo(baseX, cy + s.ky * 0.4);
      g.lineTo(baseX + sx * s.kx, cy + s.ky);
      g.lineTo(baseX + sx * s.fx, cy + s.fy);
      g.strokePath();
    }
  }

  // body (pink) with gold trim + sheen
  g.fillStyle(0xff7fb6, 1);
  g.fillCircle(cx, cy, bodyR);
  g.lineStyle(3, 0xf2c14e, 1);
  g.strokeCircle(cx, cy, bodyR);
  g.fillStyle(0xffa9cf, 1);
  g.fillEllipse(cx, cy + 6, bodyR * 1.1, bodyR);
  g.fillStyle(0xffd9ec, 0.6);
  g.fillEllipse(cx - 8, cy - 9, bodyR * 0.7, bodyR * 0.5);

  // head bump
  g.fillStyle(0xff8fbe, 1);
  g.fillCircle(cx, cy - bodyR + 2, 16);

  // gentle eyes + kind smile
  friendlyEyes(g, cx, cy - bodyR - 1, 7, 5, 6.5, 3, 0.5);
  smile(g, cx, cy - bodyR + 8, 7, 3, 0x7a3b5a);
  g.fillStyle(0xffb3d1, 0.7);
  g.fillCircle(cx - 12, cy - bodyR + 5, 3.5);
  g.fillCircle(cx + 12, cy - bodyR + 5, 3.5);

  // little golden crown on the head bump
  const crownBaseY = cy - bodyR - 11;
  const cw = 26;
  const pts: Pt[] = [
    { x: cx - cw / 2, y: crownBaseY },
    { x: cx - cw / 2, y: crownBaseY - 10 },
    { x: cx - cw / 4, y: crownBaseY - 3 },
    { x: cx, y: crownBaseY - 14 },
    { x: cx + cw / 4, y: crownBaseY - 3 },
    { x: cx + cw / 2, y: crownBaseY - 10 },
    { x: cx + cw / 2, y: crownBaseY },
  ];
  g.fillStyle(0xffd54a, 1);
  g.fillPoints(pts, true, true);
  // crown jewels
  g.fillStyle(0xff5e9a, 1);
  g.fillCircle(cx, crownBaseY - 8, 2.4);
  g.fillStyle(0x7ed0ff, 1);
  g.fillCircle(cx - cw / 4, crownBaseY - 1, 1.8);
  g.fillCircle(cx + cw / 4, crownBaseY - 1, 1.8);
}

// ---------------------------------------------------------------------------
// Hazards & blocks
// ---------------------------------------------------------------------------

/** TEX.fire — layered orange/yellow/red flame teardrops (~64x64). */
function drawFire(g: G): void {
  const w = 64;
  const h = 64;
  const cx = w / 2;
  const base = h - 6;

  // a flame teardrop = wide rounded base + pointed tip, built from a polygon.
  const flame = (
    halfW: number,
    topY: number,
    color: number,
    lean: number
  ): void => {
    const pts: Pt[] = [
      { x: cx, y: topY }, // tip
      { x: cx + halfW * 0.5 + lean, y: topY + (base - topY) * 0.35 },
      { x: cx + halfW, y: base - halfW * 0.4 },
      { x: cx + halfW * 0.55, y: base }, // rounded-ish base right
      { x: cx - halfW * 0.55, y: base }, // base left
      { x: cx - halfW, y: base - halfW * 0.4 },
      { x: cx - halfW * 0.5 + lean, y: topY + (base - topY) * 0.35 },
    ];
    g.fillStyle(color, 1);
    g.fillPoints(pts, true, true);
  };

  flame(26, 6, 0xff4d2e, 0); // red outer
  flame(19, 18, 0xff9a1f, 3); // orange mid
  flame(11, 30, 0xffe14d, 5); // yellow inner
  // hot white core
  g.fillStyle(0xfff6c4, 1);
  g.fillEllipse(cx + 2, base - 12, 9, 14);
}

/**
 * TEX.spark — vertical jagged blue/white lightning bolt between two post hints
 * (~60x160). Distinct jagged shape so it reads without relying on color.
 */
function drawSpark(g: G): void {
  const w = 60;
  const h = 160;
  const cx = w / 2;

  // faint hints of the two posts it spans (the real posts use TEX.gatePost)
  g.fillStyle(0x9fb8c9, 0.5);
  g.fillRoundedRect(2, 6, 7, h - 12, 3);
  g.fillRoundedRect(w - 9, 6, 7, h - 12, 3);
  // little contact nubs
  g.fillStyle(0xcfe8ff, 0.7);
  for (const yy of [16, h / 2, h - 16]) {
    g.fillCircle(7, yy, 3);
    g.fillCircle(w - 7, yy, 3);
  }

  // jagged bolt path (zig-zag down the center)
  const zig: Pt[] = [
    { x: cx - 2, y: 8 },
    { x: cx + 9, y: 44 },
    { x: cx - 6, y: 60 },
    { x: cx + 7, y: 96 },
    { x: cx - 8, y: 112 },
    { x: cx + 5, y: 152 },
  ];

  // outer glow (thick, soft cyan)
  g.lineStyle(12, 0x2fa9ff, 0.35);
  strokePolyline(g, zig);
  // mid blue
  g.lineStyle(7, 0x4fc3ff, 0.9);
  strokePolyline(g, zig);
  // bright cyan/white core
  g.lineStyle(3, 0xffffff, 1);
  strokePolyline(g, zig);

  // a couple of sparkle dots along the bolt
  g.fillStyle(0xffffff, 0.9);
  g.fillCircle(cx + 9, 44, 3);
  g.fillCircle(cx - 8, 112, 3);
}

/** Helper: stroke an open polyline through points using the current lineStyle. */
function strokePolyline(g: G, pts: Pt[]): void {
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.strokePath();
}

/** TEX.gatePost — a metal/stone post that pairs with spark (~24x160). */
function drawGatePost(g: G): void {
  const w = 24;
  const h = 160;
  // shaft with vertical metal shading
  vGradient(g, 3, 4, w - 6, h - 8, 0xb8c2cc, 0x7c8893, 10);
  g.lineStyle(2, 0x5f6b75, 1);
  g.strokeRoundedRect(3, 4, w - 6, h - 8, 5);
  // bright edge highlight
  g.fillStyle(0xe6edf2, 0.7);
  g.fillRoundedRect(6, 6, 3, h - 12, 2);
  // cap + base
  g.fillStyle(0x6c7882, 1);
  g.fillRoundedRect(1, 0, w - 2, 12, 4);
  g.fillRoundedRect(1, h - 14, w - 2, 14, 4);
  // emitter knobs (cyan) where the spark attaches
  g.fillStyle(0x5fd0ff, 1);
  g.fillCircle(w / 2, 10, 4);
  g.fillCircle(w / 2, h - 10, 4);
  g.fillStyle(0xffffff, 0.8);
  g.fillCircle(w / 2 - 1, 9, 1.5);
}

/** Shared crate drawing for block + blockTall. */
function drawCrate(g: G, w: number, h: number): void {
  // body with subtle wood-brown gradient
  vGradient(g, 0, 0, w, h, 0xb07a45, 0x8a5a30, 8);
  // outer frame
  g.lineStyle(4, 0x5e3c1f, 1);
  g.strokeRoundedRect(2, 2, w - 4, h - 4, 6);
  g.fillStyle(0x6b4424, 1);
  // plank lines (horizontal) + a vertical divider
  const planks = Math.max(2, Math.round(h / 36));
  for (let i = 1; i < planks; i++) {
    const yy = (h / planks) * i;
    g.fillRect(4, yy - 1.5, w - 8, 3);
  }
  g.fillRect(w / 2 - 1.5, 4, 3, h - 8);
  // corner rivets
  g.fillStyle(0x3f2913, 1);
  const r = 3;
  for (const rx of [9, w - 9]) {
    for (const ry of [9, h - 9]) g.fillCircle(rx, ry, r);
  }
  // top sheen so it reads as a solid 3D barrier
  g.fillStyle(0xffffff, 0.18);
  g.fillRoundedRect(5, 5, w - 10, 8, 4);
}

/** TEX.block — solid wood/stone crate (~60x64). */
function drawBlock(g: G): void {
  drawCrate(g, 60, 64);
}

/** TEX.blockTall — taller crate (~60x152). */
function drawBlockTall(g: G): void {
  drawCrate(g, 60, 152);
}

// ---------------------------------------------------------------------------
// Collectibles & FX
// ---------------------------------------------------------------------------

/** TEX.webstar — glowing yellow 5-point star with soft white center (~44x44). */
function drawWebstar(g: G): void {
  const w = 44;
  const h = 44;
  const cx = w / 2;
  const cy = h / 2;
  // soft outer glow
  g.fillStyle(0xfff1a8, 0.25);
  g.fillCircle(cx, cy, 21);
  g.fillStyle(0xffe680, 0.3);
  g.fillCircle(cx, cy, 16);
  // star body
  g.fillStyle(0xffd23f, 1);
  g.fillPoints(starPoints(cx, cy, 19, 8, 5), true, true);
  // gold outline
  g.lineStyle(2, 0xe0a200, 1);
  g.strokePoints(starPoints(cx, cy, 19, 8, 5), true, true);
  // soft white center
  g.fillStyle(0xffffff, 0.95);
  g.fillCircle(cx, cy, 5);
  g.fillStyle(0xfff6c4, 0.6);
  g.fillCircle(cx, cy, 8);
}

/** TEX.powerup — shiny capsule/orb with a sparkle; tinted per type (~48x48). */
function drawPowerup(g: G): void {
  const w = 48;
  const h = 48;
  const cx = w / 2;
  const cy = h / 2;
  // outer ring glow
  g.fillStyle(0xffffff, 0.18);
  g.fillCircle(cx, cy, 22);
  // orb body (kept light so runtime tint shows through nicely)
  g.fillStyle(0xeef3ff, 1);
  g.fillCircle(cx, cy, 18);
  g.fillStyle(0xc9d6ff, 1);
  g.fillCircle(cx, cy + 3, 15);
  // glossy rim
  g.lineStyle(2.5, 0xffffff, 0.9);
  g.strokeCircle(cx, cy, 18);
  // big highlight sheen
  g.fillStyle(0xffffff, 0.85);
  g.fillEllipse(cx - 5, cy - 6, 12, 8);
  // sparkle (4-point star) top-right
  g.fillStyle(0xffffff, 1);
  g.fillPoints(starPoints(cx + 11, cy - 10, 6, 2, 4), true, true);
}

/** TEX.particle — a soft white circle (tinted at runtime) (16x16). */
function drawParticle(g: G): void {
  const c = 8;
  g.fillStyle(0xffffff, 0.25);
  g.fillCircle(c, c, 8);
  g.fillStyle(0xffffff, 0.55);
  g.fillCircle(c, c, 5.5);
  g.fillStyle(0xffffff, 1);
  g.fillCircle(c, c, 3);
}

/** TEX.flag — cheerful checkpoint/goal flag on a pole (~48x96). */
function drawFlag(g: G): void {
  const w = 48;
  const h = 96;
  const poleX = 9;
  // pole
  g.fillStyle(0x8a6a45, 1);
  g.fillRoundedRect(poleX - 3, 4, 6, h - 6, 3);
  g.fillStyle(0xc9a36b, 0.8);
  g.fillRect(poleX - 2, 6, 2, h - 10);
  // round gold finial
  g.fillStyle(0xffd54a, 1);
  g.fillCircle(poleX, 6, 5);
  g.fillStyle(0xfff3c0, 0.9);
  g.fillCircle(poleX - 1.5, 4.5, 1.8);
  // triangular pennant (bright)
  const flagPts: Pt[] = [
    { x: poleX + 2, y: 10 },
    { x: w - 3, y: 22 },
    { x: poleX + 2, y: 34 },
  ];
  g.fillStyle(0xff5e6c, 1);
  g.fillPoints(flagPts, true, true);
  // a friendly star on the flag
  g.fillStyle(0xffe680, 1);
  g.fillPoints(starPoints(poleX + 16, 22, 6, 2.6, 5), true, true);
  // ground tuft so it reads as planted
  g.fillStyle(0x4caf50, 1);
  g.fillEllipse(poleX, h - 4, 26, 10);
  g.fillStyle(0x66bb6a, 1);
  g.fillEllipse(poleX + 4, h - 6, 14, 7);
}

// ---------------------------------------------------------------------------
// Backgrounds (parallax)
// ---------------------------------------------------------------------------

/** TEX.bgFar — soft sky gradient + distant rounded hills/trees (low contrast). */
function drawBgFar(g: G): void {
  const w = GAME.WIDTH; // 1280
  const h = GAME.HEIGHT; // 720
  // sky: light blue -> pale green near the horizon
  vGradient(g, 0, 0, w, h, 0xbfeafc, 0xddf5e3, 48);

  // soft sun glow upper-left
  g.fillStyle(0xfff6d6, 0.35);
  g.fillCircle(w * 0.2, h * 0.22, 90);
  g.fillStyle(0xfffbe9, 0.5);
  g.fillCircle(w * 0.2, h * 0.22, 55);

  // distant rounded hills (two pale layers) along the bottom
  g.fillStyle(0xbfe3b8, 0.7);
  for (let i = 0; i <= 6; i++) {
    g.fillCircle((w / 6) * i, h - 60, 150);
  }
  g.fillStyle(0xa9d6a0, 0.8);
  for (let i = 0; i <= 7; i++) {
    g.fillCircle((w / 6) * i - 90, h - 30, 120);
  }

  // faint distant tree silhouettes (rounded lollipop trees) near the bottom
  g.fillStyle(0x9fc796, 0.6);
  const treeXs = [120, 320, 560, 780, 1020, 1200];
  for (const tx of treeXs) {
    g.fillRect(tx - 4, h - 150, 8, 100); // trunk hint
    g.fillCircle(tx, h - 150, 38); // canopy
    g.fillCircle(tx - 26, h - 132, 26);
    g.fillCircle(tx + 26, h - 132, 26);
  }
}

/**
 * TEX.bgNear — nearer jungle trees/leaves, mostly along the bottom third, with
 * transparency in the upper area so the sky shows through. Semi-transparent.
 */
function drawBgNear(g: G): void {
  const w = GAME.WIDTH;
  const h = GAME.HEIGHT;
  const baseY = h - 4;

  // big rounded foliage clumps rising from the bottom (varied greens)
  const clumps: Array<{ x: number; top: number; r: number; c: number; a: number }> = [
    { x: 80, top: h * 0.42, r: 110, c: 0x2f7d4f, a: 0.85 },
    { x: 300, top: h * 0.5, r: 95, c: 0x3a9460, a: 0.8 },
    { x: 520, top: h * 0.4, r: 120, c: 0x2b6e46, a: 0.85 },
    { x: 760, top: h * 0.52, r: 100, c: 0x3a9460, a: 0.8 },
    { x: 980, top: h * 0.44, r: 115, c: 0x2f7d4f, a: 0.85 },
    { x: 1200, top: h * 0.5, r: 105, c: 0x357f53, a: 0.82 },
  ];
  for (const cl of clumps) {
    g.fillStyle(cl.c, cl.a);
    // a few overlapping circles per clump = soft blobby canopy
    g.fillCircle(cl.x, cl.top + 40, cl.r);
    g.fillCircle(cl.x - cl.r * 0.6, cl.top + 70, cl.r * 0.8);
    g.fillCircle(cl.x + cl.r * 0.6, cl.top + 70, cl.r * 0.8);
    // fill the column down to the bottom so there are no gaps
    g.fillRect(cl.x - cl.r, cl.top + 40, cl.r * 2, baseY - (cl.top + 40));
  }

  // a couple of trunks for structure
  g.fillStyle(0x6b4a2c, 0.85);
  for (const tx of [300, 760]) {
    g.fillRoundedRect(tx - 14, h * 0.55, 28, baseY - h * 0.55, 6);
  }

  // a few foreground leaf shapes (pointed, hanging) for jungle feel
  g.fillStyle(0x46a86a, 0.85);
  const leaves: Pt[] = [
    { x: 180, y: h * 0.5 },
    { x: 640, y: h * 0.46 },
    { x: 1080, y: h * 0.52 },
  ];
  for (const lf of leaves) {
    const lp: Pt[] = [
      { x: lf.x, y: lf.y },
      { x: lf.x + 70, y: lf.y + 24 },
      { x: lf.x + 18, y: lf.y + 60 },
    ];
    g.fillPoints(lp, true, true);
    g.lineStyle(2, 0x2f7d4f, 0.8);
    strokePolyline(g, [
      { x: lf.x, y: lf.y },
      { x: lf.x + 30, y: lf.y + 40 },
    ]); // leaf vein
  }
}

// ---------------------------------------------------------------------------
// HUD: hearts
// ---------------------------------------------------------------------------

/** Build the points of a rounded heart that fits in a `s` x `s` box. */
function heartPoints(s: number): Pt[] {
  const pts: Pt[] = [];
  const steps = 28;
  // classic heart parametric curve, scaled into [0,s].
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y =
      13 * Math.cos(t) -
      5 * Math.cos(2 * t) -
      2 * Math.cos(3 * t) -
      Math.cos(4 * t);
    // map x in [-17,17] -> [pad, s-pad]; y flip (curve y is up-positive).
    const px = ((x + 17) / 34) * (s - 6) + 3;
    const py = ((17 - y) / 32) * (s - 6) + 3;
    pts.push({ x: px, y: py });
  }
  return pts;
}

/** TEX.heartFull — bright red rounded heart (~40x40). */
function drawHeartFull(g: G): void {
  const pts = heartPoints(40);
  g.fillStyle(0xff4d6d, 1);
  g.fillPoints(pts, true, true);
  g.lineStyle(2, 0xd62b4e, 1);
  g.strokePoints(pts, true, true);
  // glossy highlight
  g.fillStyle(0xffffff, 0.55);
  g.fillEllipse(15, 15, 9, 6);
}

/** TEX.heartEmpty — grey outline heart (~40x40). */
function drawHeartEmpty(g: G): void {
  const pts = heartPoints(40);
  g.fillStyle(0xc9ccd6, 0.25);
  g.fillPoints(pts, true, true);
  g.lineStyle(3, 0x9aa0ad, 1);
  g.strokePoints(pts, true, true);
}

// ---------------------------------------------------------------------------
// HUD: touch buttons
// ---------------------------------------------------------------------------

/** Draw the shared translucent round button base into a `size` box. */
function buttonBase(g: G, size: number, tint: number, alpha: number): void {
  const c = size / 2;
  // soft outer halo
  g.fillStyle(0xffffff, 0.12);
  g.fillCircle(c, c, c - 2);
  // main disc
  g.fillStyle(tint, alpha);
  g.fillCircle(c, c, c - 8);
  // top sheen
  g.fillStyle(0xffffff, 0.16);
  g.fillEllipse(c, c - (size * 0.16), size * 0.5, size * 0.22);
  // crisp white ring
  g.lineStyle(4, 0xffffff, 0.85);
  g.strokeCircle(c, c, c - 8);
}

/** A solid white left/right arrow inside the button. dir: -1 left, +1 right. */
function arrowH(g: G, size: number, dir: number): void {
  const c = size / 2;
  const o = size * 0.16;
  const pts: Pt[] = [
    { x: c - dir * o, y: c - o * 1.6 }, // back-top
    { x: c + dir * o, y: c }, // tip
    { x: c - dir * o, y: c + o * 1.6 }, // back-bottom
  ];
  g.fillStyle(0xffffff, 1);
  g.fillPoints(pts, true, true);
  // little tail bar so it clearly reads as a directional arrow
  g.fillRoundedRect(
    dir > 0 ? c - o * 2.0 : c + o * 0.6,
    c - o * 0.5,
    o * 1.4,
    o,
    o * 0.5
  );
}

/** One upward chevron arrow centered at (cx,cy). */
function chevronUp(g: G, cx: number, cy: number, half: number, thick: number): void {
  g.lineStyle(thick, 0xffffff, 1);
  g.beginPath();
  g.moveTo(cx - half, cy + half * 0.7);
  g.lineTo(cx, cy - half * 0.7);
  g.lineTo(cx + half, cy + half * 0.7);
  g.strokePath();
}

/** TEX.btnLeft — round translucent button with a left arrow (~120x120). */
function drawBtnLeft(g: G): void {
  buttonBase(g, 120, 0x3b4a6b, 0.55);
  arrowH(g, 120, -1);
}

/** TEX.btnRight — round translucent button with a right arrow (~120x120). */
function drawBtnRight(g: G): void {
  buttonBase(g, 120, 0x3b4a6b, 0.55);
  arrowH(g, 120, 1);
}

/** TEX.btnJump — round button, single up arrow ("JUMP") (~120x120). */
function drawBtnJump(g: G): void {
  const size = 120;
  buttonBase(g, size, 0x2e7d52, 0.6); // green = go up
  const c = size / 2;
  // single bold up arrowhead + stem
  const o = size * 0.17;
  const pts: Pt[] = [
    { x: c, y: c - o * 1.5 }, // tip
    { x: c - o * 1.2, y: c },
    { x: c + o * 1.2, y: c },
  ];
  g.fillStyle(0xffffff, 1);
  g.fillPoints(pts, true, true);
  g.fillRoundedRect(c - o * 0.45, c - o * 0.2, o * 0.9, o * 1.7, o * 0.4);
}

/** TEX.btnHigh — round button, double up arrow ("HIGH" jump) (~120x120). */
function drawBtnHigh(g: G): void {
  const size = 120;
  buttonBase(g, size, 0x7a4fae, 0.6); // purple = special / high
  const c = size / 2;
  // two stacked chevrons => "extra high"
  chevronUp(g, c, c - size * 0.1, size * 0.18, 9);
  chevronUp(g, c, c + size * 0.12, size * 0.18, 9);
}

/** TEX.btnPause — round button with two pause bars (~72x72). */
function drawBtnPause(g: G): void {
  const size = 72;
  buttonBase(g, size, 0x3b4a6b, 0.55);
  const c = size / 2;
  g.fillStyle(0xffffff, 1);
  const bw = 8;
  const bh = 26;
  g.fillRoundedRect(c - 12, c - bh / 2, bw, bh, 3);
  g.fillRoundedRect(c + 4, c - bh / 2, bw, bh, 3);
}

// ---------------------------------------------------------------------------
// Public entry point
// ---------------------------------------------------------------------------

/**
 * Generate a Phaser texture for EVERY key in `TEX`. Safe to call once; each
 * texture is guarded by an existence check inside `bake`.
 */
export function generateAllTextures(scene: Phaser.Scene): void {
  // Characters
  bake(scene, TEX.player, 48, 64, drawPlayer);
  bake(scene, TEX.monster, 76, 68, drawMonster);
  bake(scene, TEX.queen, 96, 128, drawQueen);

  // Hazards & blocks
  bake(scene, TEX.fire, 64, 64, drawFire);
  bake(scene, TEX.spark, 60, 160, drawSpark);
  bake(scene, TEX.gatePost, 24, 160, drawGatePost);
  bake(scene, TEX.block, 60, 64, drawBlock);
  bake(scene, TEX.blockTall, 60, 152, drawBlockTall);

  // Collectibles & FX
  bake(scene, TEX.webstar, 44, 44, drawWebstar);
  bake(scene, TEX.powerup, 48, 48, drawPowerup);
  bake(scene, TEX.particle, 16, 16, drawParticle);
  bake(scene, TEX.flag, 48, 96, drawFlag);

  // Backgrounds (parallax)
  bake(scene, TEX.bgFar, GAME.WIDTH, GAME.HEIGHT, drawBgFar);
  bake(scene, TEX.bgNear, GAME.WIDTH, GAME.HEIGHT, drawBgNear);

  // HUD: hearts
  bake(scene, TEX.heartFull, 40, 40, drawHeartFull);
  bake(scene, TEX.heartEmpty, 40, 40, drawHeartEmpty);

  // HUD: touch buttons
  bake(scene, TEX.btnLeft, 120, 120, drawBtnLeft);
  bake(scene, TEX.btnRight, 120, 120, drawBtnRight);
  bake(scene, TEX.btnJump, 120, 120, drawBtnJump);
  bake(scene, TEX.btnHigh, 120, 120, drawBtnHigh);
  bake(scene, TEX.btnPause, 72, 72, drawBtnPause);
}
