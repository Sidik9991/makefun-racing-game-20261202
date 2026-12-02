// Synthesised sound for Duskfall Grand Prix — no audio files, everything is
// built from oscillators and filtered noise in the Web Audio API.
//
// The engine is a sawtooth whose pitch follows the car's speed, the skid is
// looped white noise through a band-pass filter, and the countdown, lap
// chime and finish fanfare are short scheduled blips. The context is only
// created after a user gesture (a click or a key press), and every method is
// safe to call before that: with no context yet, calls simply do nothing.
export function createAudio() {
  let ctx = null;
  let master = null;
  let engineOsc = null;
  let engineGain = null;
  let engineFilter = null;
  let skidSource = null;
  let skidGain = null;
  let muted = false;
  let engineOn = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
    } catch (err) {
      ctx = null;
    }
    return ctx;
  }

  function noiseBuffer() {
    const len = ctx.sampleRate;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  function blip(freq, at, dur, type, vol) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function startEngineLoop() {
    if (engineOsc || !ensure()) return;
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 55;
    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(master);
    engineOsc.start();
    skidSource = ctx.createBufferSource();
    skidSource.buffer = noiseBuffer();
    skidSource.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 900;
    band.Q.value = 0.8;
    skidGain = ctx.createGain();
    skidGain.gain.value = 0;
    skidSource.connect(band);
    band.connect(skidGain);
    skidGain.connect(master);
    skidSource.start();
  }

  return {
    // Call from any click or key handler so the context may start.
    ensure,
    setMuted(m) {
      muted = !!m;
      if (master) master.gain.value = muted ? 0 : 0.5;
    },
    isMuted() {
      return muted;
    },
    toggleMute() {
      this.setMuted(!muted);
      return muted;
    },
    // One light in the 3-2-1 countdown; `final` is the GO! blip.
    countdownTick(final) {
      if (final) {
        blip(880, 0, 0.5, 'square', 0.22);
        blip(1320, 0.02, 0.4, 'sine', 0.14);
      } else {
        blip(440, 0, 0.22, 'square', 0.18);
      }
    },
    // Two-note chime when a lap line is crossed.
    lapChime() {
      blip(660, 0, 0.16, 'sine', 0.16);
      blip(990, 0.12, 0.24, 'sine', 0.16);
    },
    // Rising arpeggio for the chequered flag.
    fanfare() {
      const notes = [523, 659, 784, 1047, 1319];
      notes.forEach((f, i) => blip(f, i * 0.13, 0.4, 'triangle', 0.2));
      blip(1568, 0.65, 0.7, 'triangle', 0.16);
    },
    // Turn the continuous engine/skid layer on or off (race vs menus).
    setEngineOn(on) {
      engineOn = !!on;
      if (on) startEngineLoop();
      if (engineGain) engineGain.gain.setTargetAtTime(on ? 0.05 : 0, ctx.currentTime, 0.1);
      if (skidGain) skidGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    },
    // Called every frame while racing: `ratio` is speed over top speed,
    // `boosting` while a pad or nitro is pushing, `skidding` while drifting.
    updateEngine(ratio, boosting, skidding) {
      if (!engineOn || !engineOsc) return;
      const t = ctx.currentTime;
      const clamped = Math.max(0, Math.min(1, ratio));
      engineOsc.frequency.setTargetAtTime(52 + clamped * 165 + (boosting ? 28 : 0), t, 0.06);
      engineFilter.frequency.setTargetAtTime(380 + clamped * 900, t, 0.08);
      engineGain.gain.setTargetAtTime(0.035 + clamped * 0.05, t, 0.1);
      if (skidGain) skidGain.gain.setTargetAtTime(skidding ? 0.09 : 0, t, 0.05);
    },
  };
}
