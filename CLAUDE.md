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

**State:** one `patch` object lives in `App.jsx`: tempo, shift, swing, the master effects, root, harmony, mutes, and the two instruments `synth` and `bass`, which have the same shape (`sound`, five knobs, `bars`, `notes`). `src/state/patch.js` owns defaults, presets, validation (`sanitize`), share links (URL hash) and localStorage. Any new field must be added to `sanitize`, or it is dropped. Volume is kept apart because it belongs to the listener, not the sound.

**Notes:** a note is `{ n, s, l }`: MIDI pitch, start and length in sixteenths. Each instrument loops its own `bars` (1, 2 or 4); `App.jsx` remembers the bars a shorter loop hides, so clicking through the lengths loses nothing. Each distinct synth pitch is one orbit, lowest = innermost. The notes are the truth; key, chord and loop length are tools that rewrite them. New pitches set `harmony` to `custom`. All edits are pure functions in `src/music/edit.js`; they return the same patch object when a change isn't possible. Undo (`src/hooks/useUndo.js`) covers the whole patch; one step is everything between two presses.

**Timing:** `src/audio/clock.js` is a pure step clock with one position per voice. Voice 0 is the straight beat and plays the bass; voice `i + 1` is orbit `i` and needs `1 + i * shift` beats where the bass needs one. Positions are accumulated, not derived from a start time, so tempo and shift changes never make an orbit jump. `engine.js` queues notes 150 ms ahead on the Tone context's `tick` event; Tone's Transport is not used. Swing only delays the sound of every second sixteenth, not the clock. Orbits and piano roll read the same clock via `readOrbits()`, so picture and sound cannot drift apart.

**Signal path:** each instrument is a channel (`channel.js`): voices → gate → tone filter → echo → reverb → level. Both channels and the play-along bass (`instrument.js`) meet at `master` (`output.js`): drive → tone → chorus → echo → reverb → volume → limiter → speakers. Sounds are in `src/audio/sounds.js`, with a `gain` that levels them against each other; measure the output after changing one, it should stay below 1.

### Layout

Top bar (presets and transport in one pill in the centre, share). Below it three columns: General on the left (tempo display, tap, shift, swing; key; master effects and volume), the orbits in the exact centre, and the instrument panel on the right with a Synth and a Bass tab. Both panels are flush with the top bar and the window edges, with lines running through; the right one reads top to bottom: how it sounds, then what it plays. The orbits are the focal point and stay free of text. It fits one screen from 981x700 up; below that it is one column with a sticky transport. `PianoRoll.jsx` shows the whole loop standing still and follows FL Studio's mouse and key commands; it scrolls sideways only when zoomed in, or on touch screens with 4 bars. Its canvas covers only the visible part of the sheet.

### Design system

CSS custom properties are in `src/index.css` under `:root`. Neumorphic look (`--shadow-dark` / `--shadow-light` on `--color-surface`), `--raised` marks what can be pressed, `--sunken` what holds a value; shared controls are in `Controls.jsx`. Accent `--color-accent`, font Space Grotesk (self-hosted through Fontsource).

### Knob (`src/components/Knob.jsx`)

One rotary control for continuous values (`min`, `max`) and fixed lists (`steps`). Pointer events cover mouse and touch; it is an ARIA slider with arrow, Page and Home/End keys. Shift-drag is fine, double-click returns to `defaultValue`.

## ESLint rules

- `no-unused-vars` errors, but ignores variables matching `/^[A-Z_]/` (constants/components pattern).
