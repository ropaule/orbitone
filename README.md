# Orbitone 🌀 Webbased Polyrhythm Explorer

Orbitone is an opensource web-app designed to enable quick and intuitive generation of synth based polyrythms. <br>
[This video](https://www.youtube.com/watch?v=lsAlFKXAMjM&list=RDlsAlFKXAMjM&start_radio=1) by virtual riot sparked my interest for the project.

* [Visit the wep-app](https://ropaule.github.io/orbitone/) <br>
* [Support the Project (Ko-fi Link)]

## How it works

Every note in a chord gets its own orbit. Each orbit takes slightly longer than the one inside it, and **Shift** sets how much longer, so a repeating chord slowly drifts apart and comes back together. A bassline runs straight underneath.

* **Space** plays and pauses.
* Drag the tempo left or right, scroll over it, or double-click to type.
* **General** holds what affects everything: shift, volume, tone and key.
* **Chord** in the Synth tab fills the piano roll with notes, as a starting point for your own.
* The **Synth** and **Bass** tabs each have a sound, five knobs and a piano roll of one bar. Click to set a note, drag to move it, drag its right end to change the length, click it again to remove it.
* In the synth's roll, the small black marks show how far each orbit has drifted.
* Click an orbit to mute it.
* Drag a knob to turn it, hold Shift for fine steps, double-click to reset.
* The bottom and top letter rows of your keyboard play a bass.
* The share button copies a link that opens exactly your sound.

## Development

```bash
npm install
npm run dev
npm test
```
