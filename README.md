# Orbitone 🌀 Webbased Polyrhythm Explorer

Orbitone is an opensource web-app designed to enable quick and intuitive generation of synth based polyrythms. <br>
[This video](https://www.youtube.com/watch?v=lsAlFKXAMjM&list=RDlsAlFKXAMjM&start_radio=1) by virtual riot sparked my interest for the project.

* [Visit the wep-app](https://ropaule.github.io/orbitone/) <br>
* [Support the Project (Ko-fi Link)]

## How it works

Every note in a chord gets its own orbit. Each orbit takes slightly longer than the one inside it, and **Phase** sets how much longer, so a repeating chord slowly drifts apart and comes back together. A bassline runs straight underneath.

* **Space** plays and pauses.
* Drag the tempo left or right, scroll over it, double-click to type, or tap along.
* The knobs beside the orbits affect everything. Left: phase, swing, width, low cut and high cut. Right: output, drive, chorus, delay and reverb.
* Pause and Stop silence everything at once, delay and reverb included.
* The red button records to a WAV file. Press it again to finish.
* The **Synth**, **Bass** and **Drums** tabs each have a sound and five knobs, and **Add FX** adds drive, bitcrush, chorus or low cut. Drag the upper edge of this area, or press the arrow at its right end, for a bigger editor. Synth and bass have a piano roll, the drums a grid to click or paint. Synth and bass loop 1, 2, 4 or 8 bars, the drums up to 4: click the strip above the notes to change that.
* **Chord** in the Synth tab fills the piano roll with notes, as a starting point for your own.
* In the synth's roll, the small marks show how far each orbit has drifted.
* Click an orbit to mute it.
* Every drum has mute (**M**), solo (**S**) and a loudness fader next to its pads.
* The **settings** button, next to share, has five styles (White, White glass, Dark glass, Painted metal, Acid) and four visuals for the middle (Lines, Light bars, Spark well, Liquid). If the picture stutters, set Graphics to Light.
* Drag a knob to turn it, hold Shift for fine steps, double-click to reset.
* The bottom and top letter rows of your keyboard play a bass. The settings turn that off.
* The share button copies a link that opens exactly your sound.

### Piano roll

| | |
| --- | --- |
| Click | Set a note |
| Drag a note, or its right end | Move it, or change its length |
| Right-click, or drag with the right button | Remove notes (on a touch screen: tap) |
| Ctrl + drag, Ctrl + click | Select several notes |
| Shift + drag | Copy |
| Ctrl + A, C, X, V, B | Select all, copy, cut, paste, duplicate |
| Delete | Remove the selection |
| Shift + arrows, Ctrl + up/down | Move, or shift by an octave |
| Ctrl + Z, Ctrl + Y | Undo, redo |
| Ctrl + wheel | Zoom |

On a Mac, Cmd works like Ctrl.

## Development

```bash
npm install
npm run dev
npm test
```
