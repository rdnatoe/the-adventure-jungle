import { HealthModel } from '../../src/core/health';

const IFRAMES = 1000;

describe('HealthModel', () => {
  it('starts full and not dead/invincible', () => {
    const h = new HealthModel(3);
    expect(h.hearts).toBe(3);
    expect(h.maxHearts).toBe(3);
    expect(h.dead).toBe(false);
    expect(h.invincible).toBe(false);
    expect(h.invincibleMs).toBe(0);
  });

  it('first damage => "hurt", loses a heart, and grants invincibility', () => {
    const h = new HealthModel(3);
    const res = h.damage(IFRAMES);
    expect(res).toBe('hurt');
    expect(h.hearts).toBe(2);
    expect(h.invincible).toBe(true);
    expect(h.invincibleMs).toBe(IFRAMES);
  });

  it('an immediate second damage while invincible => "ignored" (no heart lost)', () => {
    const h = new HealthModel(3);
    h.damage(IFRAMES);
    const res = h.damage(IFRAMES);
    expect(res).toBe('ignored');
    expect(h.hearts).toBe(2); // unchanged
  });

  it('damage applies again after invincibility elapses via update()', () => {
    const h = new HealthModel(3);
    h.damage(IFRAMES);
    expect(h.hearts).toBe(2);

    // not quite enough to clear i-frames
    h.update(IFRAMES - 1);
    expect(h.invincible).toBe(true);
    expect(h.damage(IFRAMES)).toBe('ignored');
    expect(h.hearts).toBe(2);

    // clear the remaining ms
    h.update(1);
    expect(h.invincible).toBe(false);
    expect(h.invincibleMs).toBe(0);
    expect(h.damage(IFRAMES)).toBe('hurt');
    expect(h.hearts).toBe(1);
  });

  it('update never drives invincibleMs below 0', () => {
    const h = new HealthModel(3);
    h.damage(IFRAMES);
    h.update(99999);
    expect(h.invincibleMs).toBe(0);
    expect(h.invincible).toBe(false);
  });

  it('a shield absorbs the hit ("shielded"), keeps the heart, then is consumed', () => {
    const h = new HealthModel(3);
    h.shield = true;
    const res = h.damage(IFRAMES);
    expect(res).toBe('shielded');
    expect(h.hearts).toBe(3); // no heart lost
    expect(h.shield).toBe(false); // consumed
    expect(h.invincible).toBe(true); // shield grants i-frames too

    // after i-frames clear, the next hit hurts normally (shield is gone)
    h.update(IFRAMES);
    expect(h.damage(IFRAMES)).toBe('hurt');
    expect(h.hearts).toBe(2);
  });

  it('shield only matters when not already invincible', () => {
    const h = new HealthModel(3);
    h.damage(IFRAMES); // now invincible
    h.shield = true;
    // invincibility short-circuits before the shield check
    expect(h.damage(IFRAMES)).toBe('ignored');
    expect(h.shield).toBe(true); // shield NOT consumed
    expect(h.hearts).toBe(2);
  });

  it('becomes dead exactly when hearts reach 0', () => {
    const h = new HealthModel(2);
    h.damage(IFRAMES);
    expect(h.hearts).toBe(1);
    expect(h.dead).toBe(false);

    h.update(IFRAMES);
    h.damage(IFRAMES);
    expect(h.hearts).toBe(0);
    expect(h.dead).toBe(true);
  });

  it('hearts never go negative', () => {
    const h = new HealthModel(1);
    h.damage(IFRAMES);
    expect(h.hearts).toBe(0);
    h.update(IFRAMES);
    h.damage(IFRAMES); // already dead; clamps at 0
    expect(h.hearts).toBe(0);
  });
});
