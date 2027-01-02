// A theme is a set of CSS variables in themes.css plus the colours the canvases need.
// ink: lines and shading, as RGB. mark: the strongest contrast. accent: as RGB. orbit: saturation and lightness.
// hues: first hue of the orbits and how far they spread. hue: the spectrum. sky: the picture behind the orbits,
// its clouds and the star in the middle as hue, saturation, lightness.
const light = { ink: '0 0 0', mark: '#16181d', orbit: '72% 48%' };
const dark = { ink: '255 255 255', mark: '#ffffff', orbit: '85% 64%' };

export const THEMES = {
  soft: {
    label: 'Soft', ...light, accent: '46 91 199', hue: 225, hues: { from: 200, span: 330 },
    sky: { base: '#04060f', clouds: [[222, 90, 45], [262, 80, 42], [205, 90, 40], [320, 70, 36]], sun: [215, 100, 72] },
  },
  nova: {
    label: 'Nova', ...dark, accent: '255 184 77', hue: 50, hues: { from: 48, span: -230 },
    sky: { base: '#05040c', clouds: [[28, 95, 42], [265, 70, 40], [340, 80, 38], [230, 80, 38]], sun: [38, 100, 68] },
  },
  steel: {
    label: 'Steel', ...light, accent: '178 58 14', orbit: '82% 42%', hue: 42, hues: { from: 2, span: 54 },
    sky: { base: '#070605', clouds: [[16, 85, 32], [30, 60, 26], [210, 14, 26]], sun: [22, 100, 62] },
  },
  acid: {
    label: 'Acid', ...dark, accent: '198 255 0', orbit: '100% 58%', hue: 100, hues: { from: 52, span: 125 },
    sky: { base: '#030700', clouds: [[78, 100, 36], [110, 95, 30], [62, 100, 34], [165, 90, 28]], sun: [74, 100, 62] },
  },
};

let current = THEMES.soft;
export const palette = () => current;

export function applyTheme(id) {
  current = THEMES[id];
  document.documentElement.dataset.theme = id;
}
