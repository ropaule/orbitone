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

**State:** one `patch` object lives in `App.jsx`: tempo, shift, swing, width, the master effects, root, harmony, mutes, and the three instruments `synth`, `bass` and `drums`, which have the same shape (`sound`, five knobs, the optional effects in `fx` with their amounts, `bars`, `notes`); the drums also have `levels`, `muted` and `solo` per row. `src/state/patch.js` owns defaults, presets, validation (`sanitize`), share links (URL hash) and localStorage. Any new field must be added to `sanitize`, or it is dropped. Volume is kept apart because it belongs to the listener, not the sound.

**Notes:** a note is `{ n, s, l }`: MIDI pitch, start and length in sixteenths. For the drums `n` is the row in `DRUMS`; `drumHeard` decides whether a row sounds (solo wins over mute). Each instrument loops its own `bars` (`BARS` in `edit.js`: up to 8, drums up to 4); `App.jsx` remembers the bars a shorter loop hides, so clicking through the lengths loses nothing. Each distinct synth pitch is one orbit, lowest = innermost. The notes are the truth; key, chord and loop length are tools that rewrite them. New pitches set `harmony` to `custom`. All edits are pure functions in `src/music/edit.js`; they return the same patch object when a change isn't possible. Undo (`src/hooks/useUndo.js`) covers the whole patch; one step is everything between two presses.

**Timing:** `src/audio/clock.js` is a pure step clock with one position per voice. Voice 0 is the straight beat and plays the bass and the drums; voice `i + 1` is orbit `i` and needs `1 + i * shift` beats where the bass needs one. Positions are accumulated, not derived from a start time, so tempo and shift changes never make an orbit jump. `engine.js` queues notes 150 ms ahead on the Tone context's `tick` event; Tone's Transport is not used. Swing only delays the sound of every second sixteenth, not the clock. Orbits and piano roll read the same clock via `readOrbits()`, so picture and sound cannot drift apart.

**Signal path:** each instrument is a channel (`channel.js`): voices → gate → low cut → drive → crush → high cut → chorus → delay → reverb → level; its blocks are in `effects.js`. All channels and the play-along bass (`instrument.js`) meet at `master` (`output.js`): drive → low cut → high cut → chorus → delay → reverb → volume → cut → limiter → ceiling → speakers. Pause and Stop close `cut`, replace the voices, delay lines and reverbs while nothing is heard, and open it again (`silence`); Play waits for that, and `clock.rewind` takes back the notes that were queued but not heard. `recorder.js` records that output to a WAV file. Sounds are in `src/audio/sounds.js` (drum kits in `drums.js`), with a `gain` that levels them against each other; measure the output after changing one, it should stay below 1.

### Layout

Top bar: one pill in the middle of the window with presets, tempo display, and stop, play, record; then settings and share on the right. Below it the disc in the exact centre, with the master knobs on both sides (`Dials.jsx`, straight on the surface, no panel): Phase is the big one on the left above the general controls, Output the big one on the right above the effects. The instruments cover the whole bottom from edge to edge, a quarter of the window by default: one row with the tabs for Synth, Bass and Drums, the sound, its small knobs, Add FX, key and chord; below it the notes over the full width. `DockHandle.jsx` is the upper edge, which can be dragged (`dock` in the settings, `DOCK` in `patch.js`). All tabs have the panel's material, the open one only gets a light. The disc is the focal point and stays free of text. It fits one screen from 961x620 up; below that it is one column with a sticky pill, which is not developed further for now.

Labels use the usual words of synths and differ from the names in the patch, which old links depend on: `shift` is Phase, `tone` Cutoff or, in the master, High Cut (in Hz, `units.js`), `lowcut` Low Cut, `echo` Delay, the volume Output.

`PianoRoll.jsx` shows the whole loop standing still and follows FL Studio's mouse and key commands; the loop is always one line. It scrolls sideways only when zoomed in, or on touch screens with 4 bars or more. The `Ruler` above the notes is also the button for the loop length. `DrumGrid.jsx` has one lane per drum: mute, solo and a fader, then one pad per step; bars stand side by side, on a phone below each other. The roll's canvas covers only the visible part of the sheet.

`Settings.jsx` holds what belongs to the listener and not to the sound: style, visual, graphics quality and the bass on the computer keyboard. It is saved with the volume (`cleanSettings` in `patch.js`) and is not part of links or undo.

### Styles

Five styles, set as `data-theme` on `<html>`: `soft` (White, the default), `light` and `dark` (glass), `steel` (Painted metal), `acid`. `src/styles/` has the layout (`base`, `controls`, `knob`, `panel`) and one file per look; `soft.css` lists the custom properties that each must define. `src/themes.js` has the colours of the voices and what the WebGL pictures need; the piano roll's canvas reads the rest from the stylesheet through `palette()`. Never write a style's colour into a component. Effects stay subtle. Fonts (Geist, Saira, Anybody) are self-hosted through Fontsource, their licences are in `public/font-licenses.txt`. Lists are a `Picker` (`Controls.jsx`): arrows to step, name to open. Don't put `backdrop-filter` or `clip-path` on an element that has a list inside; use a pseudo-element.

### Visuals

`src/visuals/Visual.js` draws the disc with WebGL2, `shaders.js` has the shaders: `rings` (Lines), `arcs` (Light bars), `well` (a 3D bowl of sparks) and `liquid` (a fluid simulation that the dots stir and every note drips into; clear water in White glass, paint elsewhere). `Visualiser.jsx` feeds it from `readOrbits()`, finds the orbit under the pointer, and lowers the resolution when frames are slow; if that isn't enough it goes back to Lines and says so. Without WebGL2 it draws flat lines. Play enters the well, Stop empties the liquid.

### Knob (`src/components/Knob.jsx`)

One rotary control for continuous values (`min`, `max`) and fixed lists (`steps`). The knob is a rendered picture with its shadow (`src/assets`), its light a second picture of the same knob that a mask shows up to the value; lists have one dot per step instead, with only the current one lit. Only the pointer turns. Pointer events cover mouse and touch; it is an ARIA slider with arrow, Page and Home/End keys. Shift-drag is fine, double-click returns to `defaultValue`.

## ESLint rules

- `no-unused-vars` errors, but ignores variables matching `/^[A-Z_]/` (constants/components pattern).
