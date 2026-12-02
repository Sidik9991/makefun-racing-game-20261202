// Staged screenshot scenes (?shot=...&seed=N). Each plays the real rules forward
// from a fresh grid with the autopilot driving every car, so the frame is what a
// short race really looks like — and the same seed always gives the same frame.
// Every scene is mid-race with live instruments: no menu, no results card.
import { STEP } from './config.js';

// Scenes: track index, car index, and when to stop the tape.
const SCENES = {
  cover: { track: 0, car: 0, seconds: 34, until: null },
  corner: { track: 2, car: 0, seconds: 36, until: null },
  finish: { track: 0, car: 0, seconds: 120, until: (race) => race.player.lap >= 3 && race.player.progress > race.track.totalLength * 0.9 },
  docks: { track: 1, car: 2, seconds: 30, until: null, seed: 3 },
};

/**
 * Stage `race` (already reset to the scene's track/car, phase 'race') forward
 * until the scene's stop condition, then return the screen to paint.
 */
export function stageShot(name, race, stepRace, secondsOverride) {
  const scene = SCENES[name] || SCENES.cover;
  const maxSteps = Math.floor((secondsOverride ?? scene.seconds) / STEP);
  for (let i = 0; i < maxSteps; i += 1) {
    stepRace(race, STEP, null);
    if (scene.until && scene.until(race)) break;
  }
  return { screen: 'race', scene: name };
}

export function shotScene(name) {
  return SCENES[name] || SCENES.cover;
}
