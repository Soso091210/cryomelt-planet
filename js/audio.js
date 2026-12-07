export function createAudioEngine(onUnavailable = () => {}) {
  let context = null;
  let humOscillator = null;
  let humGain = null;
  let windGain = null;
  let muted = false;
  let humWasActive = false;
  let humWasPlasma = false;

  function start() {
    if (muted) return;
    if (context) {
      if (context.state === "suspended") void context.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) {
      onUnavailable();
      return;
    }
    context = new AudioCtor();
    const noiseBuffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const noise = noiseBuffer.getChannelData(0);
    for (let i = 0; i < noise.length; i++) noise[i] = (Math.random() * 2 - 1) * .14;
    const wind = context.createBufferSource();
    const windFilter = context.createBiquadFilter();
    windGain = context.createGain();
    wind.buffer = noiseBuffer;
    wind.loop = true;
    windFilter.type = "lowpass";
    windFilter.frequency.value = 340;
    windGain.gain.value = .018;
    wind.connect(windFilter).connect(windGain).connect(context.destination);
    wind.start();
    humOscillator = context.createOscillator();
    humGain = context.createGain();
    const filter = context.createBiquadFilter();
    humOscillator.type = "sawtooth";
    humOscillator.frequency.value = 76;
    filter.type = "lowpass";
    filter.frequency.value = 370;
    humGain.gain.value = 0;
    humOscillator.connect(filter).connect(humGain).connect(context.destination);
    humOscillator.start();
  }

  function play(type, state = {}) {
    if (!context || muted) return;
    const now = context.currentTime;
    if (type === "hum") {
      const plasma = state.overdriveTime > 0;
      if (state.meltActive !== humWasActive) {
        humGain.gain.setTargetAtTime(state.meltActive ? .022 : 0, now, .08);
        humWasActive = state.meltActive;
      }
      if (state.meltActive) {
        humOscillator.frequency.setTargetAtTime((76 + state.meltHeat * 38) * (plasma ? 1.45 : 1), now, .12);
        humWasPlasma = plasma;
      }
      return;
    }
    if (type === "collect") {
      const scale = [523.25, 587.33, 659.25, 783.99, 880];
      const base = scale[Math.min(scale.length - 1, Math.max(0, state.comboCount - 1) % scale.length)];
      for (let i = 0; i < 3; i++) {
        const note = context.createOscillator();
        const gain = context.createGain();
        note.type = "sine";
        note.frequency.value = base * [1, 1.25, 1.5][i];
        gain.gain.setValueAtTime(.035 / (i + 1), now + i * .045);
        gain.gain.exponentialRampToValueAtTime(.001, now + .28 + i * .045);
        note.connect(gain).connect(context.destination);
        note.start(now + i * .045);
        note.stop(now + .3 + i * .045);
      }
      return;
    }
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const crack = type === "crack";
    oscillator.type = crack ? "triangle" : "sine";
    oscillator.frequency.setValueAtTime(type === "power" ? 390 : crack ? 210 : 740, now);
    oscillator.frequency.exponentialRampToValueAtTime(type === "power" ? 1240 : crack ? 68 : 1480, now + (crack ? .18 : .28));
    gain.gain.setValueAtTime(crack ? .06 : .035, now);
    gain.gain.exponentialRampToValueAtTime(.001, now + .3);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + .31);
  }

  function setMuted(value) {
    muted = value;
    if (!context) return;
    const now = context.currentTime;
    if (humGain) humGain.gain.setTargetAtTime(muted ? 0 : .022 * Number(humWasActive), now, .04);
    if (windGain) windGain.gain.setTargetAtTime(muted ? 0 : .018, now, .04);
    if (!muted) {
      humWasActive = false;
      humWasPlasma = false;
      start();
    }
  }

  return { start, play, setMuted };
}
