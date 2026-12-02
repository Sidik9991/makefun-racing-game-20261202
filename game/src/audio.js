// Synthesised sound: no audio files, everything is built from
// oscillators and filtered noise at runtime. The engine hum follows
// the player's speed, the tyres hiss while drifting, and the race
// moments — countdown beeps, lap chime, finish fanfare — are short
// envelopes. Nothing here plays until unlock() runs from a user
// gesture, so the game stays silent (and error-free) in headless runs.

export function createAudio() {
  let ctx = null;
  let master = null;
  let engineOsc = null;
  let engineSub = null;
  let engineGain = null;
  let skidGain = null;
  let muted = false;

  function makeNoiseBuffer() {
    const len = ctx.sampleRate;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  // Call from a click or keypress. Safe to call repeatedly; only the
  // first call builds the graph.
  function unlock() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);

      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      engineSub = ctx.createOscillator();
      engineSub.type = 'sine';
      engineSub.frequency.value = 28;
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 900;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(engineFilter);
      engineSub.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(master);
      engineOsc.start();
      engineSub.start();

      const noise = ctx.createBufferSource();
      noise.buffer = makeNoiseBuffer();
      noise.loop = true;
      const skidFilter = ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 1400;
      skidFilter.Q.value = 0.8;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      noise.connect(skidFilter);
      skidFilter.connect(skidGain);
      skidGain.connect(master);
      noise.start();
    } catch (err) {
      ctx = null;
    }
  }

  // Per-frame engine + skid levels. `speed` is world units per second.
  function update(speed, drifting, racing) {
    if (!ctx || !engineGain) return;
    const now = ctx.currentTime;
    const rev = 55 + Math.min(1, Math.abs(speed) / 620) * 165;
    engineOsc.frequency.setTargetAtTime(rev, now, 0.06);
    engineSub.frequency.setTargetAtTime(rev / 2, now, 0.06);
    const level = racing ? 0.05 + Math.min(1, Math.abs(speed) / 620) * 0.075 : 0;
    engineGain.gain.setTargetAtTime(level, now, 0.08);
    skidGain.gain.setTargetAtTime(drifting && racing ? 0.11 : 0, now, 0.05);
  }

  function tone(freq, startAt, dur, type, vol) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, ctx.currentTime + startAt);
    gain.gain.linearRampToValueAtTime(vol, ctx.currentTime + startAt + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startAt + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(ctx.currentTime + startAt);
    osc.stop(ctx.currentTime + startAt + dur + 0.05);
  }

  // Countdown blip: low for 3-2-1, high and longer for GO.
  function beep(go) {
    tone(go ? 880 : 440, 0, go ? 0.5 : 0.18, 'square', 0.16);
  }

  function lapChime() {
    tone(660, 0, 0.14, 'sine', 0.18);
    tone(990, 0.12, 0.22, 'sine', 0.18);
  }

  // Little rising arpeggio for the chequered flag.
  function fanfare() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.13, 0.3, 'triangle', 0.2));
    tone(1319, 0.55, 0.5, 'triangle', 0.2);
  }

  function click() {
    tone(1200, 0, 0.05, 'sine', 0.1);
  }

  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.5;
    return muted;
  }

  function isMuted() {
    return muted;
  }

  return { unlock, update, beep, lapChime, fanfare, click, toggleMute, isMuted };
}
