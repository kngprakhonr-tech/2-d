// Quick animations without AI: moves the whole character image (squash, bob, lean,
// lunge, knock-back, fall). Limbs don't move — for that use the AI mode.

const TAU = Math.PI * 2;
const ease = (t) => t * t * (3 - 2 * t);

// t in [0,1) -> { dx, dy, r, sx, sy, a, tint } ; sizes are fractions of character height
const MOTIONS = {
  idle: (t) => { const s = Math.sin(TAU * t); return { sy: 1 + 0.03 * s, sx: 1 - 0.02 * s }; },
  walk: (t) => ({ dy: -Math.abs(Math.sin(TAU * t)) * 0.04, r: Math.sin(TAU * t) * 0.05, sy: 1 - Math.abs(Math.cos(TAU * t)) * 0.02 }),
  run: (t) => ({ dy: -Math.abs(Math.sin(TAU * t)) * 0.08, r: 0.14 + Math.sin(TAU * t) * 0.04, sx: 1.04, sy: 0.97 }),
  jump: (t) => {
    if (t < 0.15) { const p = ease(t / 0.15); return { sy: 1 - 0.18 * p, sx: 1 + 0.12 * p }; }
    if (t < 0.85) {
      const p = (t - 0.15) / 0.7;
      const st = 1 + 0.1 * Math.cos(Math.PI * p) * (p < 0.5 ? 1 : 0);
      return { dy: -Math.sin(Math.PI * p) * 0.5, sy: st, sx: 2 - st };
    }
    const p = Math.sin(Math.PI * (t - 0.85) / 0.15);
    return { sy: 1 - 0.15 * p, sx: 1 + 0.1 * p };
  },
  attack: (t) => {
    if (t < 0.35) { const p = ease(t / 0.35); return { dx: -0.06 * p, r: -0.12 * p }; }
    if (t < 0.55) { const p = ease((t - 0.35) / 0.2); return { dx: -0.06 + 0.22 * p, r: -0.12 + 0.3 * p, sx: 1 + 0.12 * p, sy: 1 - 0.05 * p }; }
    const p = ease((t - 0.55) / 0.45);
    return { dx: 0.16 * (1 - p), r: 0.18 * (1 - p), sx: 1 + 0.12 * (1 - p), sy: 1 - 0.05 * (1 - p) };
  },
  hurt: (t) => ({ dx: -0.1 * Math.sin(Math.PI * t) + Math.sin(t * 60) * 0.015 * (1 - t), r: -0.12 * Math.sin(Math.PI * t), tint: 0.55 * (1 - t) }),
  death: (t) => {
    const p = ease(Math.min(1, t / 0.7));
    return { r: -p * Math.PI / 2, dx: 0.4 * p, a: t < 0.8 ? 1 : 1 - (t - 0.8) / 0.25 * 0.5 };
  },
};
export const hasQuickMotion = (id) => id in MOTIONS;

// hero: canvas of the character on a transparent background, cropped tight.
export function quickMotion(hero, id, n) {
  const f = MOTIONS[id];
  const S = 384, H = 200, base = 330;
  const sc = H / hero.height, w = hero.width * sc;
  const frames = [];
  for (let k = 0; k < n; k++) {
    const m = { dx: 0, dy: 0, r: 0, sx: 1, sy: 1, a: 1, tint: 0, ...f(k / n) };
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    g.save();
    g.translate(S / 2 + m.dx * H, base + m.dy * H);
    g.rotate(m.r);
    g.scale(m.sx, m.sy);
    g.globalAlpha = m.a;
    g.drawImage(hero, -w / 2, -H, w, H);
    g.restore();
    if (m.tint > 0) {
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = `rgba(255,40,40,${m.tint})`;
      g.fillRect(0, 0, S, S);
      g.globalCompositeOperation = 'source-over';
    }
    frames.push(c);
  }
  return frames;
}
