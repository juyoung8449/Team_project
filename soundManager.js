"use strict";

(() => {
  let context;
  let master;
  let noise;
  let sandingNoise;
  let muted = false;
  let sawSide = false;
  const lastPlayed = new Map();
  const loops = new Map();

  function unlock() {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      if (!context) {
        context = new AudioContext();
        master = context.createGain();
        master.gain.value = muted ? 0 : .25;
        const compressor = context.createDynamicsCompressor();
        compressor.threshold.value = -30;
        compressor.knee.value = 12;
        compressor.ratio.value = 6;
        compressor.attack.value = .003;
        compressor.release.value = .15;
        master.connect(compressor);
        compressor.connect(context.destination);
        noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
        const samples = noise.getChannelData(0);
        for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1;
        sandingNoise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
        const sandingSamples = sandingNoise.getChannelData(0);
        let low = 0, middle = 0, high = 0;
        for (let index = 0; index < samples.length; index++) {
          const sample = samples[index];
          low = .99765 * low + sample * .099046;
          middle = .963 * middle + sample * .2965164;
          high = .57 * high + sample * 1.0526913;
          sandingSamples[index] = (low + middle + high + sample * .1848) * .12;
        }
      }
      if (context.state === "suspended") context.resume().catch(() => {});
    } catch (error) {
      console.warn("효과음을 준비할 수 없습니다.", error);
    }
  }

  function tone(frequency, end, duration, volume, delay = 0) {
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.frequency.exponentialRampToValueAtTime(end, start + duration);
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + .008);
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    oscillator.connect(gain); gain.connect(master);
    oscillator.start(start); oscillator.stop(start + duration + .01);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
  }

  function hiss(frequency, duration, volume, buffer = noise, attack = .012, endFrequency = frequency) {
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    const start = context.currentTime;
    source.buffer = buffer; filter.type = "bandpass"; filter.frequency.value = frequency; filter.Q.value = .8;
    filter.frequency.setValueAtTime(frequency, start);
    filter.frequency.exponentialRampToValueAtTime(endFrequency, start + duration);
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + attack);
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    source.connect(filter); filter.connect(gain); gain.connect(master);
    source.start(start, Math.random()); source.stop(start + duration + .01);
    source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
  }

  function play(name, amount = 0) {
    if (!context || context.state !== "running" || muted || document.hidden) return;
    const intervals = { saw: 130, sand: 130, brush: 160, swish: 130, rope: 130, knock: 35, crackle: 140, bend: 150 };
    const now = performance.now();
    if (now - (lastPlayed.get(name) ?? -Infinity) < (intervals[name] || 0)) return;
    lastPlayed.set(name, now);
    if (name === "saw") { sawSide = !sawSide; hiss(sawSide ? 1900 : 2400, .12, .1, noise, .025, sawSide ? 2400 : 1900); }
    else if (name === "sand") hiss(1050, .12, .2, sandingNoise, .035, 800);
    else if (name === "snap") { hiss(1800, .055, .06); tone(220, 95, .09, .07); }
    else if (name === "pop") tone(620, 340, .09, .1);
    else if (name === "knock") tone(230 + amount * 180, 95 + amount * 90, .1, .1);
    else if (name === "brush") hiss(1300, .18, .16, sandingNoise, .035, 750);
    else if (name === "swish") hiss(1450, .1, .18, sandingNoise, .025, 900);
    else if (name === "rope") { const speed = Math.max(0, Math.min(1, amount)); hiss(500 + speed * 200, .12, .08, noise, .02); [0, .035, .07].forEach(delay => tone(180 + speed * 80, 110 + speed * 50, .045, .045, delay)); }
    else if (name === "crackle") { hiss(1300, .07, .045); tone(180, 85, .06, .0225); }
    else if (name === "bend") tone(145 + amount * 100, 210 + amount * 120, .16, .1);
    else if (name === "tick") tone(790, 610, .08, .1);
    else if (name === "whoosh") hiss(1800, .28, .22);
    else if (name === "hit") { tone(160, 65, .18, .1); hiss(950, .08, .1); }
    else if (name === "thud") tone(105, 50, .22, .1);
    else if (name === "chime" || name === "success" || name === "badge") {
      if (name === "badge") tone(180, 70, .2, .1);
      [523, 659, 784, 1047].forEach((frequency, index) => tone(frequency, frequency * 1.01, .28, .055, index * .085));
    }
  }

  function loop(name, active, amount = 0) {
    if (!active || muted || document.hidden || !context || context.state !== "running") {
      const old = loops.get(name);
      if (old) {
        const now = context.currentTime;
        old.gain.gain.cancelScheduledValues(now);
        old.gain.gain.setTargetAtTime(0, now, .025);
        old.source.stop(now + .15);
        old.source.onended = () => { old.source.disconnect(); old.filter.disconnect(); old.gain.disconnect(); };
        loops.delete(name);
      }
      return;
    }
    let current = loops.get(name);
    if (!current) {
      const source = context.createBufferSource(), filter = context.createBiquadFilter(), gain = context.createGain();
      source.buffer = name === "aim" ? sandingNoise : noise; source.loop = true; filter.type = name === "fire" || name === "aim" ? "lowpass" : "bandpass"; filter.Q.value = name === "fire" ? .5 : 1;
      gain.gain.value = 0;
      source.connect(filter); filter.connect(gain); gain.connect(master); source.start();
      current = { source, filter, gain, startedAt: performance.now() }; loops.set(name, current);
    }
    current.filter.frequency.setTargetAtTime(name === "fire" ? 950 : name === "aim" ? 650 + Math.max(0, Math.min(1, amount)) * 350 : 300 + Math.max(0, Math.min(1, amount)) * 450, context.currentTime, .08);
    current.gain.gain.setTargetAtTime(name === "fire" ? .0375 : name === "aim" ? .12 : .1, context.currentTime, .08);
    if (name === "fire" && performance.now() - current.startedAt >= 400 && Math.random() < .18) play("crackle");
  }

  function stopAll() { for (const name of [...loops.keys()]) loop(name, false); }
  function setMuted(value) {
    muted = Boolean(value);
    if (master) master.gain.setTargetAtTime(muted ? 0 : .25, context.currentTime, .01);
    if (muted) stopAll();
  }
  window.SoundFX = { unlock, play, loop, stopAll, setMuted, get muted() { return muted; } };
  document.addEventListener("pointerdown", unlock, true);
  document.addEventListener("click", event => {
    unlock();
    const button = event.target instanceof Element && event.target.closest("button");
    if (!button || button.disabled) return;
    play("pop");
  }, true);
  window.addEventListener("blur", stopAll);
  document.addEventListener("visibilitychange", () => { if (document.hidden) stopAll(); });
})();