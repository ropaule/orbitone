// A theme is a set of CSS variables in themes.css plus the colours the canvases need.
// ink: lines and shading, as RGB. mark: the strongest contrast. accent: as RGB. orbit: saturation and lightness.
// hue: the spectrum.
const light = { ink: '0 0 0', mark: '#1c1c1c', orbit: '68% 46%' };
const dark = { ink: '255 255 255', mark: '#ffffff', orbit: '78% 62%' };

export const THEMES = {
  soft: { label: 'Soft', ...light, accent: '46 91 199', hue: 225 },
  night: { label: 'Night', ...dark, accent: '110 155 255', hue: 232 },
  vintage: { label: 'Vintage', ...light, accent: '138 61 20', orbit: '62% 42%', hue: 55 },
  steel: { label: 'Steel', ...light, accent: '11 104 118', orbit: '72% 40%', hue: 215 },
  acid: { label: 'Acid', ...dark, accent: '182 255 46', hue: 105 },
};

let current = THEMES.soft;
export const palette = () => current;

export function applyTheme(id) {
  current = THEMES[id];
  document.documentElement.dataset.theme = id;
}
