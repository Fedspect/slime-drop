# Slime Drop

A physics puzzle prototype. Steer squishy slimes into the glass; five of a kind touching go pop.

**Play:** https://fedspect.github.io/slime-drop/

Plain HTML and JavaScript with no build step. Serve this folder and open `index.html`.

- `sim.js` rules and soft-body physics
- `gl.js`, `view.js`, `cast.js` drawing and characters
- `sound.js` generated music and effects
- `game.js` modes, screens, saving and input
- `title.js` title animation frames, rendered in Blender by `tools/bubble.py` (fonts: Sniglet and Fredoka, both SIL Open Font License, included)
- `worlds.js` the five background worlds, rendered in Blender by `tools/worlds.py`
- `sw.js` lets it open without internet

Daily rivals, ads and purchases are simulated.
