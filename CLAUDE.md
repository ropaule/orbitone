# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Orbitone is a web-based **polyshifting** explorer built with React and Tone.js. The core concept is *not* traditional polyrhythm — instead, each tone in a chord is played at a slightly different repeating interval. For example: Tone A fires every X seconds, Tone B every X+1 seconds, Tone C every X+2 seconds, and so on. This offset-interval approach creates evolving, shifting patterns as the tones drift in and out of phase with each other.

## Commands

```bash
npm run dev      # Start dev server (Vite)
npm run build    # Production build
npm run preview  # Preview production build locally
npm run lint     # ESLint (flat config, JS/JSX files)
npm test         # Vitest (clock, patch, note editing)
```

Pushing to `main` runs lint, tests and build, then deploys to GitHub Pages.

## Architecture

**Stack:** React 19 + Vite 8, Tone.js 15 for Web Audio, plain CSS (no CSS-in-JS or utility framework).

**State:** one `patch` object lives in `App.jsx`: tempo, shift, swing, the master effects, root, harmony, mutes, and the three instruments `synth`, `bass` and `drums`, which have the same shape (`sound`, five knobs, `bars`, `notes`). `src/state/patch.js` owns defaults, presets, validation (`sanitize`), share links (URL hash) and localStorage. Any new field must be added to `sanitize`, or it is dropped. Volume is kept apart because it belongs to the listener, not the sound.

**Notes:** a note is `{ n, s, l }`: MIDI pitch, start and length in sixteenths. For the drums `n` is the row in `DRUMS`. Each instrument loops its own `bars` (`BARS` in `edit.js`: up to 8, drums up to 4); `App.jsx` remembers the bars a shorter loop hides, so clicking through the lengths loses nothing. Each distinct synth pitch is one orbit, lowest = innermost. The notes are the truth; key, chord and loop length are tools that rewrite them. New pitches set `harmony` to `custom`. All edits are pure functions in `src/music/edit.js`; they return the same patch object when a change isn't possible. Undo (`src/hooks/useUndo.js`) covers the whole patch; one step is everything between two presses.

**Timing:** `src/audio/clock.js` is a pure step clock with one position per voice. Voice 0 is the straight beat and plays the bass and the drums; voice `i + 1` is orbit `i` and needs `1 + i * shift` beats where the bass needs one. Positions are accumulated, not derived from a start time, so tempo and shift changes never make an orbit jump. `engine.js` queues notes 150 ms ahead on the Tone context's `tick` event; Tone's Transport is not used. Swing only delays the sound of every second sixteenth, not the clock. Orbits and piano roll read the same clock via `readOrbits()`, so picture and sound cannot drift apart.

**Signal path:** each instrument is a channel (`channel.js`): voices → gate → tone filter → echo → reverb → level. All channels and the play-along bass (`instrument.js`) meet at `master` (`output.js`): drive → tone → chorus → echo → reverb → volume → limiter → ceiling → speakers. `recorder.js` records that output to a WAV file. Sounds are in `src/audio/sounds.js` (drum kits in `drums.js`), with a `gain` that levels them against each other; measure the output after changing one, it should stay below 1.

### Layout

Top bar: one pill with presets, the tempo display in the exact centre, and stop, play, record; then theme and share. Below it three columns: `Dials.jsx` on the left (shift, swing, master effects, volume: big knobs straight on the surface, no panel), the orbits in the exact centre, and the instrument panel on the right with the tabs Synth, Bass and Drums. The panel is flush with the top bar and the window edges, with lines running through; it reads top to bottom: how it sounds, then what it plays. The orbits are the focal point, stay free of text and are a dark window in every theme, because sparks need the dark: `sky.js` draws the night sky, comets and sparks, with fewer of them on a slow machine and none flying with reduced motion. It fits one screen from 981x700 up; below that it is one column with a sticky transport. `PianoRoll.jsx` shows the whole loop standing still and follows FL Studio's mouse and key commands; 8 bars stand on two lines that show the same pitches. It scrolls sideways only when zoomed in, or on touch screens with 4 bars or more. The `Ruler` above the notes is also the button for the loop length. `DrumGrid.jsx` is one pad per step, with the bars below each other. The roll's canvas covers only the visible part of the sheet.

### Design system

CSS custom properties are in `src/index.css`; that is the default theme, Soft. The others override them in `src/themes.css`, and `src/themes.js` holds the colours the canvases need. So never write a theme's colour into a component or a canvas. `--material` (grain over a gradient) is for large areas, `--face` for raised parts; the grain and scratches are inline SVG noise. The theme is saved like the volume, not shared in links. Soft is white and neumorphic (`--shadow-dark` / `--shadow-light`), Nova night blue metal with amber light, Steel worn and brushed with ribbed knobs, Acid toxic green. `--raised` marks what can be pressed, `--sunken` what holds a value; `--color-lit` with `--glow` is a light that is on. Every list is a `Picker` (`Controls.jsx`): arrows to step, name to open. Accent `--color-accent`, font Space Grotesk (self-hosted through Fontsource).

### Knob (`src/components/Knob.jsx`)

One rotary control for continuous values (`min`, `max`) and fixed lists (`steps`). Continuous values have a curved bar of light around the knob, lists have one dot per step with only the current one lit. The layers body, grip, cap and pointer are styled per theme; only the grip and the pointer turn, so the light stays put. Pointer events cover mouse and touch; it is an ARIA slider with arrow, Page and Home/End keys. Shift-drag is fine, double-click returns to `defaultValue`.

## ESLint rules

- `no-unused-vars` errors, but ignores variables matching `/^[A-Z_]/` (constants/components pattern).
