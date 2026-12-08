export function createAudioEngine(onUnavailable = () => {}) {
  let context = null;
  let humOscillator = null;
  let humGain = null;
  let windGain = null;
  let masterGain = null;
  let sfxGain = null;
  let muted = false;
  let humWasActive = false;
  let humWasPlasma = false;
  let masterVolume = .7;
  let sfxVolume = .8;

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
    masterGain = context.createGain();
    masterGain.gain.value = masterVolume;
    masterGain.connect(context.destination);
    sfxGain = context.createGain();
    sfxGain.gain.value = sfxVolume;
    sfxGain.connect(masterGain);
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
    wind.connect(windFilter).connect(windGain).connect(masterGain);
    wind.start();
    humOscillator = context.createOscillator();
    humGain = context.createGain();
    const filter = context.createBiquadFilter();
    humOscillator.type = "sawtooth";
    humOscillator.frequency.value = 76;
    filter.type = "lowpass";
    filter.frequency.value = 370;
    humGain.gain.value = 0;
    humOscillator.connect(filter).connect(humGain).connect(masterGain);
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
        note.connect(gain).connect(sfxGain);
        note.start(now + i * .045);
        note.stop(now + .3 + i * .045);
      }
      return;
    }
    const profiles = {
      power: [390, 1240, .28, .035, "sine"],
      crack: [210, 68, .18, .06, "triangle"],
      dash: [260, 1140, .2, .05, "sawtooth"],
      nova: [95, 540, .36, .065, "triangle"],
      geyser: [170, 950, .48, .045, "sine"],
      orbital: [820, 80, .5, .08, "sawtooth"],
      boss: [120, 34, .75, .09, "sawtooth"],
      upgrade: [550, 1480, .32, .045, "sine"],
      takeoff: [260, 1280, .9, .05, "sine"],
      victory: [440, 1760, .85, .08, "sine"]
    };
    const [startFrequency, endFrequency, duration, volume, waveform] = profiles[type] || [740, 1480, .28, .035, "sine"];
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = waveform;
    oscillator.frequency.setValueAtTime(startFrequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(endFrequency, now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(.001, now + duration);
    oscillator.connect(gain).connect(sfxGain);
    oscillator.start(now);
    oscillator.stop(now + duration + .01);
  }

  function setMuted(value) {
    muted = value;
    if (!context) return;
    const now = context.currentTime;
    masterGain.gain.setTargetAtTime(muted ? 0 : masterVolume, now, .04);
    if (!muted) {
      humWasActive = false;
      humWasPlasma = false;
      start();
    }
  }

  function setVolumes(master, sfx) {
    masterVolume = Math.max(0, Math.min(1, Number(master) || 0));
    sfxVolume = Math.max(0, Math.min(1, Number(sfx) || 0));
    if (!context) return;
    const now = context.currentTime;
    masterGain.gain.setTargetAtTime(muted ? 0 : masterVolume, now, .04);
    sfxGain.gain.setTargetAtTime(sfxVolume, now, .04);
  }

  return { start, play, setMuted, setVolumes };
}
