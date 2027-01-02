// What the orbits are made of: a night sky, comets and sparks. Plain canvas, light adds up.
import { palette } from '../themes';

const TAU = 2 * Math.PI;
const SKY = 900; // px of the prepared picture
const MAX_GRAINS = 2600;
const rnd = (a, b) => a + Math.random() * (b - a);
const hsl = (h, s, l, a) => `hsl(${h} ${s}% ${l}% / ${a})`;

const blank = (size) => Object.assign(document.createElement('canvas'), { width: size, height: size });

// Clouds, dust and the far stars only have to be painted once per theme.
function paintSky({ base, clouds }) {
  const canvas = blank(SKY);
  const ctx = canvas.getContext('2d');
  const c = SKY / 2;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, SKY, SKY);
  ctx.globalCompositeOperation = 'lighter';
  const blob = (x, y, r, color, a) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, hsl(...color, a));
    g.addColorStop(0.5, hsl(...color, a * 0.35));
    g.addColorStop(1, hsl(...color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, SKY, SKY);
  };
  // Two spiral arms, each a string of clouds that dissolve into grain.
  for (let i = 0; i < 46; i++) {
    const t = i / 46;
    const turn = t * 4.4 + (i % 2) * Math.PI;
    const r = (0.1 + t * 0.8) * c;
    const color = clouds[i % clouds.length];
    const x = c + Math.cos(turn) * r + rnd(-40, 40);
    const y = c + Math.sin(turn) * r + rnd(-40, 40);
    const size = rnd(70, 190);
    blob(x, y, size, color, 0.15);
    ctx.fillStyle = hsl(color[0], color[1], 75, 1);
    for (let k = 0; k < 190; k++) {
      const d = size * Math.random() ** 0.8;
      const a = rnd(0, TAU);
      ctx.globalAlpha = rnd(0.06, 0.4) * (1 - d / size);
      ctx.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.3, 1.3);
    }
    ctx.globalAlpha = 1;
  }
  for (let i = 0; i < 520; i++) {
    const s = Math.random() ** 6 * 2 + 0.7;
    ctx.fillStyle = `rgb(255 255 255 / ${rnd(0.15, 0.75)})`;
    ctx.fillRect(rnd(0, SKY), rnd(0, SKY), s, s);
  }
  return canvas;
}

// A soft ball of light, prepared because gradients are slow.
function paintGlow(color) {
  const canvas = blank(128);
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgb(255 255 255 / 1)');
  g.addColorStop(0.07, 'rgb(255 255 255 / 0.9)');
  g.addColorStop(0.16, color(0.75));
  g.addColorStop(0.42, color(0.2));
  g.addColorStop(1, color(0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return canvas;
}

// Keeps what has to last from one frame to the next. All positions are shares of the dish radius.
export function createSky() {
  let theme = null;
  let picture = null;
  let glows = new Map();
  let grains = []; // { x, y, vx, vy, life, age, size, color }
  let rings = []; // { r, x, y, age, color }
  const ages = []; // time since the last hit, per orbit
  const twinkle = Array.from({ length: 46 }, () => ({ a: rnd(0, TAU), r: Math.sqrt(Math.random()) * 0.97, speed: rnd(0.6, 2.4), at: rnd(0, TAU), size: rnd(0.8, 2) }));
  let last = 0;
  let pace = 1 / 60; // usual time between two frames

  const glow = (color) => {
    const key = color(1);
    if (!glows.has(key)) glows.set(key, paintGlow(color));
    return glows.get(key);
  };
  const ball = (ctx, color, x, y, r, alpha) => {
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(glow(color), x - r, y - r, 2 * r, 2 * r);
  };
  const flare = (ctx, x, y, r, alpha) => {
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const d = i % 2 ? r * 0.045 : i % 4 ? r * 0.55 : r;
      ctx.lineTo(x + Math.cos((i * TAU) / 8 - Math.PI / 2) * d, y + Math.sin((i * TAU) / 8 - Math.PI / 2) * d);
    }
    ctx.fill();
  };

  // orbits: { r, angle, age, color, muted, hovered }. level: loudness from 0 to 1. calm: no flying sparks.
  return function draw(ctx, size, now, { orbits, started, level, calm }) {
    const c = size / 2;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    pace += (dt - pace) * 0.03;
    const slowMachine = pace > 1 / 38; // then half the sparks and a simpler trail
    if (theme !== palette()) {
      theme = palette();
      picture = paintSky(theme.sky);
      glows = new Map();
      grains = [];
    }
    const unit = c / 280; // keeps lines and sparks in proportion

    ctx.fillStyle = theme.sky.base; // nothing may shine through
    ctx.fillRect(0, 0, size, size);
    ctx.save();
    ctx.translate(c, c);
    ctx.save();
    ctx.rotate(calm ? 0 : now / 190000);
    ctx.globalAlpha = 0.85 + level * 0.15;
    ctx.drawImage(picture, -c * 1.02, -c * 1.02, c * 2.04, c * 2.04);
    ctx.fillStyle = '#fff';
    for (const t of twinkle) {
      ctx.globalAlpha = calm ? 0.5 : 0.12 + 0.88 * Math.max(0, Math.sin((now / 1000) * t.speed + t.at)) ** 3;
      ctx.fillRect(Math.cos(t.a) * t.r * c, Math.sin(t.a) * t.r * c, t.size * unit, t.size * unit);
    }
    ctx.restore();

    ctx.globalCompositeOperation = 'lighter';
    // The star in the middle breathes with the sound.
    const sun = (a) => hsl(...theme.sky.sun, a);
    ball(ctx, sun, 0, 0, c * (0.2 + level * 0.28), 0.55 + level * 0.45);
    flare(ctx, 0, 0, c * (0.05 + level * 0.2), 0.5 + level * 0.5);

    // The beat: an orbit passes here once per lap.
    ctx.globalAlpha = 1;
    const beam = ctx.createLinearGradient(0, -c * 0.1, 0, -c * 0.95);
    beam.addColorStop(0, 'rgb(255 255 255 / 0)');
    beam.addColorStop(0.5, 'rgb(255 255 255 / 0.4)');
    beam.addColorStop(1, 'rgb(255 255 255 / 0)');
    ctx.fillStyle = beam;
    ctx.fillRect(-0.6 * unit, -c * 0.95, 1.2 * unit, c * 0.85);

    orbits.forEach(({ r, angle, age, color, muted, hovered }, i) => {
      const R = r * c;
      const pulse = muted ? 0 : Math.max(0, 1 - age / 0.45);
      const x = Math.cos(angle);
      const y = Math.sin(angle);
      const hit = started && !muted && age < (ages[i] ?? Infinity) && age < 0.12;
      ages[i] = started ? age : Infinity;

      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, TAU);
      ctx.strokeStyle = color(muted ? 0.13 : 0.24 + pulse * 0.5 + (hovered ? 0.4 : 0));
      ctx.lineWidth = (hovered ? 2 : 1 + pulse) * unit;
      ctx.stroke();
      if (muted) {
        ball(ctx, color, x * R, y * R, 8 * unit, 0.4);
        return;
      }

      if (started) {
        const tail = TAU * 0.4;
        for (const [width, alpha] of slowMachine ? [[2.2, 1]] : [[9, 0.16], [3.4, 0.5], [1.3, 1]]) {
          const g = ctx.createConicGradient(angle - tail, 0, 0);
          g.addColorStop(0, color(0));
          g.addColorStop(0.28, color(alpha * 0.25));
          g.addColorStop(0.4, color(alpha));
          ctx.beginPath();
          ctx.arc(0, 0, R, angle - tail, angle);
          ctx.strokeStyle = g;
          ctx.lineWidth = width * unit;
          ctx.stroke();
        }
      }

      if (!calm && grains.length < MAX_GRAINS) {
        // Embers fall off the head all the time, a hit throws a handful.
        const falling = started ? (slowMachine ? 50 : 130) : 9;
        for (let k = falling * dt + Math.random(); k >= 1; k--) {
          const back = rnd(0, started ? 0.06 : TAU);
          const off = r + rnd(-0.008, 0.008);
          const push = rnd(-0.05, 0.05);
          const along = started ? rnd(0, 0.09) : 0.015;
          const a = angle - back;
          grains.push({ x: Math.cos(a) * off, y: Math.sin(a) * off, vx: Math.cos(a) * push - Math.sin(a) * along, vy: Math.sin(a) * push + Math.cos(a) * along, age: 0, life: rnd(0.4, 1.7), size: rnd(0.7, 1.9), color });
        }
        if (hit) {
          rings.push({ x: x * r, y: y * r, age: 0, color });
          for (let k = 0; k < (slowMachine ? 20 : 46); k++) {
            const a = rnd(0, TAU);
            const speed = Math.random() ** 2 * 0.75 + 0.05;
            grains.push({ x: x * r, y: y * r, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, age: 0, life: rnd(0.25, 1), size: rnd(0.8, 2.5), color });
          }
        }
      }

      const flicker = calm ? 1 : rnd(0.85, 1.1);
      ball(ctx, color, x * R, y * R, (19 + pulse * 30) * unit * flicker, 1);
      flare(ctx, x * R, y * R, (9 + pulse * 34) * unit * flicker, 0.45 + pulse * 0.55);
    });

    rings = rings.filter((w) => (w.age += dt) < 0.6);
    for (const w of rings) {
      const t = w.age / 0.6;
      ctx.globalAlpha = (1 - t) ** 2 * 0.4;
      ctx.strokeStyle = w.color(1);
      ctx.lineWidth = (2.2 - 1.8 * t) * unit;
      ctx.beginPath();
      ctx.arc(w.x * c, w.y * c, (4 + 46 * (1 - (1 - t) ** 3)) * unit, 0, TAU);
      ctx.stroke();
    }

    const slow = Math.exp(-2.6 * dt);
    grains = grains.filter((g) => (g.age += dt) < g.life);
    ctx.lineCap = 'round';
    for (const g of grains) {
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.vx *= slow;
      g.vy *= slow;
      const t = 1 - g.age / g.life;
      ctx.globalAlpha = t;
      // Fast sparks are streaks and start white, slow ones are grains.
      const fast = Math.hypot(g.vx, g.vy);
      const color = t > 0.8 ? '#fff' : g.color(1);
      if (fast > 0.12) {
        ctx.strokeStyle = color;
        ctx.lineWidth = g.size * unit * 0.8;
        ctx.beginPath();
        ctx.moveTo(g.x * c, g.y * c);
        ctx.lineTo((g.x - g.vx * 0.045) * c, (g.y - g.vy * 0.045) * c);
        ctx.stroke();
      } else {
        ctx.fillStyle = color;
        ctx.fillRect(g.x * c, g.y * c, g.size * unit, g.size * unit);
      }
    }
    ctx.restore();

    // The glass is darker towards the rim.
    const rim = ctx.createRadialGradient(c, c, c * 0.78, c, c, c);
    rim.addColorStop(0, 'rgb(0 0 0 / 0)');
    rim.addColorStop(1, 'rgb(0 0 0 / 0.75)');
    ctx.fillStyle = rim;
    ctx.fillRect(0, 0, size, size);
  };
}
