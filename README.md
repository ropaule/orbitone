# Orbitone 🌀 Webbased Polyrhythm Explorer

Orbitone is an opensource web-app designed to enable quick and intuitive generation of synth based polyrythms. <br>
[This video](https://www.youtube.com/watch?v=lsAlFKXAMjM&list=RDlsAlFKXAMjM&start_radio=1) by virtual riot sparked my interest for the project.

* [Visit the wep-app](https://ropaule.github.io/orbitone/) <br>
* [Support the Project (Ko-fi Link)]

## How it works

Every note in a chord gets its own orbit and sounds when it passes the line at the top. Each orbit takes slightly longer than the one inside it. **Shift** sets how much longer: at 1/256 the two inner notes drift apart and meet again every 257 beats.

* **Space** plays and pauses. Realign brings all notes back together while playing.
* Drag a knob to turn it, hold Shift for fine steps, double-click to reset. Arrow keys work too.
* Click in the piano roll to set a note, click it again to remove it, drag to move it. The roll zooms to fit your notes.
* The Bassline tab is a 16-step roll for a bass that runs straight under the drifting orbits.
* Press a note button or click its orbit to mute it.
* The bottom and top letter rows of your keyboard play a bass.
* **Copy link to this sound** puts all settings into a link you can share.

## Development

```bash
npm install
npm run dev
npm test
```
