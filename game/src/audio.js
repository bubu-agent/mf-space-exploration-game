// audio.js — every sound in Ekspedisi ULAR-1 is synthesised with the Web Audio API:
// a slow ambient pad for the music, and short shaped-noise / oscillator blips for the
// effects. No audio files are loaded, which keeps the game fully offline.
'use strict';

window.SG = window.SG || {};

SG.audio = (function () {
  let ctx = null;
  let master = null;
  let musicGain = null;
  let muted = false;
  let volume = 0.8;
  let padTimer = null;

  // The context can only start after a user gesture, so game.js calls unlock() from the
  // title screen's start button.
  function unlock() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = volume;
    master.connect(ctx.destination);
    musicGain = ctx.createGain();
    musicGain.gain.value = 0.16;
    musicGain.connect(master);
    startPad();
    if (ambPending) {
      const pa = ambPending;
      ambPending = null;
      startAmbience(pa[0], pa[1]);
    }
  }

  // A drifting minor pad: two detuned triangles through a low-pass filter, retuned every
  // few seconds along a pentatonic ladder so it never quite repeats.
  const LADDER = [110.0, 130.81, 164.81, 196.0, 220.0, 261.63];
  function padChord() {
    if (!ctx || muted) return;
    const base = LADDER[Math.floor(Math.random() * 3)];
    const notes = [base, base * 1.5, base * 2.02];
    const now = ctx.currentTime;
    notes.forEach(function (freq, i) {
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq * (1 + (Math.random() - 0.5) * 0.004);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(0.05 / (i + 1), now + 2.4);
      g.gain.linearRampToValueAtTime(0, now + 7.5);
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = 640;
      osc.connect(g); g.connect(f); f.connect(musicGain);
      osc.start(now); osc.stop(now + 7.6);
    });
  }
  function startPad() {
    padChord();
    padTimer = setInterval(padChord, 7000);
  }

  // ---- ambience: a living bed under the music -------------------------------------
  // Wind on the planets (band-passed noise with slow gusts, strength follows the
  // planet's weather) and the soft hum of the station. All synthesised, looped,
  // cross-faded on state changes by game.js via setAmbience().
  let amb = null;
  let ambPending = null;
  function makeNoiseBuffer() {
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }
  function stopAmbience() {
    if (!amb) return;
    const a = amb;
    amb = null;
    const now = ctx.currentTime;
    a.gain.gain.cancelScheduledValues(now);
    a.gain.gain.setValueAtTime(a.gain.gain.value, now);
    a.gain.gain.linearRampToValueAtTime(0, now + 0.5);
    setTimeout(function () {
      a.nodes.forEach(function (n) { try { n.stop(); } catch (e) {} });
    }, 600);
  }
  function startAmbience(kind, strength) {
    stopAmbience();
    if (kind === 'none' || !ctx) return;
    const nodes = [];
    const g = ctx.createGain();
    g.connect(master);
    const src = ctx.createBufferSource();
    src.buffer = makeNoiseBuffer();
    src.loop = true;
    nodes.push(src);
    const f = ctx.createBiquadFilter();
    let target;
    if (kind === 'wind') {
      f.type = 'bandpass';
      f.frequency.value = 460;
      f.Q.value = 0.55;
      target = 0.04 + (strength == null ? 0.5 : strength) * 0.12;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.09;
      const lg = ctx.createGain();
      lg.gain.value = 200;
      lfo.connect(lg);
      lg.connect(f.frequency);
      lfo.start();
      nodes.push(lfo);
    } else {
      // The station: soft air-handling noise plus a low mains hum.
      f.type = 'lowpass';
      f.frequency.value = 200;
      target = 0.045;
      const hum = ctx.createOscillator();
      hum.type = 'sine';
      hum.frequency.value = 58;
      const hg = ctx.createGain();
      hg.gain.value = 0.35;
      hum.connect(hg);
      hg.connect(g);
      hum.start();
      nodes.push(hum);
    }
    src.connect(f);
    f.connect(g);
    const now = ctx.currentTime;
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(target, now + 1.4);
    src.start();
    amb = { gain: g, nodes: nodes };
  }
  function setAmbience(kind, strength) {
    if (!ctx) { ambPending = [kind, strength]; return; }
    startAmbience(kind, strength);
  }

  function blip(freqA, freqB, dur, type, gain) {
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freqA, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(freqB, 1), now + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain || 0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g); g.connect(master);
    osc.start(now); osc.stop(now + dur);
  }

  function noise(dur, gain, filterFreq, type) {
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = type || 'lowpass'; f.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(f); f.connect(g); g.connect(master);
    src.start(now);
  }

  // ---- the radio voice ---------------------------------------------------------
  // Nusantara Control talks the astronaut through the mission: a real spoken
  // voice (the device's own speech synthesiser, Indonesian where available),
  // framed by radio squelch beeps so it lands as a transmission, not a narrator.
  function radio(text) {
    if (!ctx || muted) return;
    if (!('speechSynthesis' in window)) return;
    try {
      blip(1250, 1250, 0.06, 'square', 0.05);
      const u = new SpeechSynthesisUtterance(text);
      const voices = window.speechSynthesis.getVoices();
      for (let i = 0; i < voices.length; i++) {
        if (/en[-_]US|english/i.test((voices[i].lang || '') + ' ' + (voices[i].name || ''))) { u.voice = voices[i]; break; }
      }
      u.lang = 'en-US';
      u.rate = 1.03;
      u.pitch = 0.85;
      u.volume = 0.95;
      setTimeout(function () {
        if (muted) return;
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(u);
        setTimeout(function () { blip(950, 950, 0.06, 'square', 0.04); }, 400 + text.length * 82);
      }, 110);
    } catch (e) {}
  }

  return {
    unlock: unlock,
    radio: radio,
    collect: function () { blip(660, 990, 0.16, 'sine', 0.14); },
    artifact: function () { blip(523, 1046, 0.4, 'triangle', 0.14); setTimeout(function () { blip(784, 1568, 0.4, 'triangle', 0.1); }, 90); },
    fuel: function () { blip(330, 495, 0.22, 'sine', 0.13); },
    thud: function () { noise(0.35, 0.5, 160); blip(72, 38, 0.4, 'sine', 0.3); },
    rumble: function () { noise(0.8, 0.22, 300); },
    step: function () { noise(0.07, 0.06, 500); },
    scan: function () { blip(1180, 1180, 0.07, 'square', 0.04); },
    ui: function () { blip(440, 440, 0.05, 'sine', 0.06); },
    setMuted: function (m) {
      muted = m;
      if (master) master.gain.value = m ? 0 : volume;
    },
    setVolume: function (v) {
      volume = v;
      if (master && !muted) master.gain.value = v;
    },
    setAmbience: setAmbience,
    isMuted: function () { return muted; }
  };
})();
