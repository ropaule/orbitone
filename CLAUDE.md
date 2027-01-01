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
npm test         # Vitest (clock, patch, harmony)
```

Pushing to `main` runs lint, tests and build, then deploys to GitHub Pages.

## Architecture

**Stack:** React 19 + Vite 8, Tone.js 15 for Web Audio, plain CSS (no CSS-in-JS or utility framework).

**State:** one `patch` object (tempo, shift, notes, sound, effects, mutes) lives in `App.jsx`. `src/state/patch.js` owns its defaults, presets, validation (`sanitize`), share links (URL hash) and localStorage. Any new field must be added to `sanitize`, or it is dropped. Volume is kept apart because it belongs to the listener, not the sound.

**Timing:** `src/audio/clock.js` is a pure phase clock. Voice `i` takes `1 + i * shift` beats per lap. Phases are accumulated, not derived from a start time, so tempo and shift changes never make an orbit jump. `engine.js` queues notes 150 ms ahead on the Tone context's `tick` event; Tone's Transport is not used. The visualiser reads positions from the same clock via `readOrbits()`, so picture and sound cannot drift apart.

**Signal path:** voices → delay → reverb → `master` volume → limiter → speakers. The play-along bass (`instrument.js`) joins at `master`. Sounds are defined in `src/audio/sounds.js`, with a `gain` that levels them against each other.

### Design system

CSS custom properties are in `src/index.css` under `:root`. Neumorphic look (`--shadow-dark` / `--shadow-light` on `--color-surface`), accent `--color-accent`, font Space Grotesk (self-hosted through Fontsource). Below 860px the panel stacks under the stage.

### Knob (`src/components/Knob.jsx`)

One rotary control for continuous values (`min`, `max`) and fixed lists (`steps`). Pointer events cover mouse and touch; it is an ARIA slider with arrow, Page and Home/End keys. Shift-drag is fine, double-click returns to `defaultValue`.

## ESLint rules

- `no-unused-vars` errors, but ignores variables matching `/^[A-Z_]/` (constants/components pattern).
