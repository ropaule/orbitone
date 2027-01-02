# Orbitone 🌀 Webbased Polyrhythm Explorer

Orbitone is an opensource web-app designed to enable quick and intuitive generation of synth based polyrythms. <br>
[This video](https://www.youtube.com/watch?v=lsAlFKXAMjM&list=RDlsAlFKXAMjM&start_radio=1) by virtual riot sparked my interest for the project.

* [Visit the wep-app](https://ropaule.github.io/orbitone/) <br>
* [Support the Project (Ko-fi Link)]

## How it works

Every note in a chord gets its own orbit. Each orbit takes slightly longer than the one inside it, and **Shift** sets how much longer, so a repeating chord slowly drifts apart and comes back together. A bassline runs straight underneath.

* **Space** plays and pauses.
* Drag the tempo left or right, scroll over it, double-click to type, or tap along.
* The left side holds what affects everything: tempo, shift, swing, key and the master effects.
* The **Synth** and **Bass** tabs each have a sound, five knobs and a piano roll that loops 1, 2 or 4 bars. Click the length to go to the next one.
* **Chord** in the Synth tab fills the piano roll with notes, as a starting point for your own.
* In the synth's roll, the small black marks show how far each orbit has drifted.
* Click an orbit to mute it.
* Drag a knob to turn it, hold Shift for fine steps, double-click to reset.
* The bottom and top letter rows of your keyboard play a bass.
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
