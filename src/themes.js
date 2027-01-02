// The looks. A look is a file in src/styles plus the colours that the canvases need, as RGB from 0 to 1.
// notes: colours of the voices from low to high. muted: a voice that is off. draw: how the piano roll paints a note.
// rings, well, liquid: see src/visuals. The mode picks the light: 0 ink on white, 1 light on dark, 2 metal, 3 acid.
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const all = (...list) => list.map(hex);

const BLUE_ON_WHITE = {
  notes: all('#1b2f8f', '#2e5bc7', '#3d86f2', '#39b9f2'), muted: hex('#c3cad6'), draw: 'gloss',
  rings: { mode: 0, ink: hex('#2e5bc7') },
  well: { notes: all('#7a5cff', '#3f7bff', '#39c2ff', '#b9f3ff'), hot: hex('#9fc4ff'), cold: hex('#2c49c9'), bg: [0.012, 0.022, 0.075] },
  liquid: {
    key: 'paint', mode: 0, metal: 0, base: hex('#eef2f8'), env: [0.95, 0.98, 1.05],
    pig: all('#14267e', '#2450c8', '#2f7df0', '#35b6f0', '#0d1a55', '#6a5cf0', '#2e5bc7', '#8fd8ff', '#1b3aa8', '#ff7d6b'), alt: all('#ffffff', '#f6f9ff'),
  },
};

export const THEMES = {
  soft: { label: 'White', ...BLUE_ON_WHITE },
  light: {
    label: 'White glass', ...BLUE_ON_WHITE,
    rings: { ...BLUE_ON_WHITE.rings, glass: true },
    liquid: {
      ...BLUE_ON_WHITE.liquid, key: 'water', water: true, base: hex('#dff1ff'),
      pig: all('#1f6df2', '#22b4f5', '#2b4fe0', '#36d6e8', '#123fb8', '#5b7bff', '#17a0ee', '#7fe3ff', '#2a62e8', '#4f5df0'), alt: all('#8feaff', '#3f8cff'),
    },
  },
  dark: {
    label: 'Dark glass', notes: all('#6a55ff', '#3f7bff', '#35b4ff', '#a4ecff'), muted: hex('#2b3550'), draw: 'gloss',
    rings: { mode: 1, glass: true, ink: hex('#5b8cff') },
    well: BLUE_ON_WHITE.well,
    liquid: {
      key: 'dark', mode: 1, metal: 0, base: hex('#070b1c'), env: [0.35, 0.5, 0.95],
      pig: all('#1b2fd0', '#2f6bff', '#22b7ff', '#7a3dff', '#0b1550', '#b04dff', '#3f7bff', '#8fe6ff', '#1a2a9c', '#ff5fa8'), alt: all('#050816', '#dff4ff'),
    },
  },
  steel: {
    label: 'Painted metal', notes: all('#ff5a12', '#ff8a1c', '#ffb338', '#ffe0a0'), muted: hex('#4a3a20'), draw: 'glow',
    rings: { mode: 2, ink: hex('#ffae3b') },
    well: { notes: all('#ff4a12', '#ff8420', '#ffb545', '#fff0cc'), hot: hex('#ffb45a'), cold: hex('#a3401a'), bg: [0.05, 0.018, 0.006] },
    liquid: {
      key: 'metal', mode: 2, metal: 1, base: hex('#8d9196'), env: [0.62, 0.66, 0.72],
      pig: all('#c4540f', '#f0941f', '#ffc55c', '#e8e9ea', '#5a2a12', '#ffb03a', '#d9dcdf', '#a8501c', '#ffdf9e', '#3a3d42'), alt: all('#f4f5f6', '#26282c'),
    },
  },
  acid: {
    label: 'Acid', notes: all('#16e05a', '#7dff14', '#ccff00', '#f4ffb0'), muted: hex('#26350f'), draw: 'outline',
    rings: { mode: 3, ink: hex('#a8ff00') },
    well: { notes: all('#12e05c', '#6dff14', '#c8ff00', '#f6ffb8'), hot: hex('#c6ff2e'), cold: hex('#1f8f2a'), bg: [0.012, 0.045, 0.006] },
    liquid: {
      key: 'acid', mode: 3, metal: 0, base: hex('#060a04'), env: [0.55, 0.9, 0.25],
      pig: all('#8cff00', '#050a03', '#14d24e', '#d4ff00', '#0b3d12', '#a4ff00', '#060b04', '#3cf01e', '#0a1f08', '#eaff3a'), alt: all('#030602', '#050a03', '#f0ffc0'),
    },
  },
};

export const VISUALS = { rings: 'Lines', arcs: 'Light bars', well: 'Spark well', liquid: 'Liquid' };

// Point i of n on the way through the colours.
export function ramp(stops, i, n) {
  const x = (n > 1 ? i / (n - 1) : 0.4) * (stops.length - 1);
  const k = Math.min(Math.floor(x), stops.length - 2);
  return stops[k].map((v, j) => v + (stops[k + 1][j] - v) * (x - k));
}
export const toCss = (rgb, alpha = 1) => `rgb(${rgb.map((v) => Math.round(v * 255)).join(' ')} / ${alpha})`;
export const voiceColor = (theme, i, n) => toCss(ramp(THEMES[theme].notes, i, n));

let id = 'soft';
let colors = null;

export function applyTheme(next) {
  id = next;
  colors = null;
  document.documentElement.dataset.theme = next;
}

// What the piano roll's canvas needs. The colours are those of the stylesheet, so they are written down only once.
export function palette() {
  if (!colors) {
    const css = getComputedStyle(document.documentElement);
    const get = (name) => css.getPropertyValue(name).trim();
    colors = {
      theme: id, draw: THEMES[id].draw, muted: toCss(THEMES[id].muted),
      line: get('--gl'), strong: get('--gl2'), shade: get('--shade'), text: get('--ruler-ink'), mark: get('--mark'), head: get('--head'),
      accent: hex(get('--accent')),
    };
  }
  return colors;
}
