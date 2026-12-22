let ctx = null;
let _masterGain = null;
let masterVol = 0.8;
const engines = {};

const LOCAL_FILES = {
  rain:    '595717__lynks__soft-rain-loop.mp3',
  fire:    '729396__heckfricker__campfire-02.mp3',
  train:   '737954__qubodup__train-driving-by-loop.mp3',
  thunder: '21043__acclivity__stormloop22jul06.mp3',
};
const LOCAL_FILE_GAIN = { fire: 6.0, train: 0.5 };
const audioEls = {};
// Sounds that must loop gaplessly — loaded via Web Audio API (fetch+decode)
// instead of HTML audio element, which adds an MP3 encoder-delay gap on loop.
const GAPLESS_SOUNDS = new Set(['rain', 'fire', 'train', 'thunder']);
const gaplessBuffers = {};

Object.entries(LOCAL_FILES).forEach(([key, filename]) => {
  if (GAPLESS_SOUNDS.has(key)) return; // handled separately
  const el = document.createElement('audio');
  el.src = filename;
  el.loop = true; el.preload = 'auto';
  el.style.cssText = 'display:none;position:absolute;left:-9999px';
  el.addEventListener('error', () => console.warn('[SoftHours] failed to load:', key, filename), { once: true });
  document.body.appendChild(el);
  audioEls[key] = el;
});

// Pre-fetch gapless sounds so they're ready when the user clicks
Object.entries(LOCAL_FILES).forEach(([key, filename]) => {
  if (!GAPLESS_SOUNDS.has(key)) return;
  if (location.protocol === 'file:') return;
  fetch(filename)
    .then(r => r.arrayBuffer())
    .then(ab => {
      const tmpCtx = new (window.AudioContext || window.webkitAudioContext)();
      return tmpCtx.decodeAudioData(ab).then(buf => { gaplessBuffers[key] = buf; tmpCtx.close(); });
    })
    .catch(() => console.warn('[SoftHours] gapless prefetch failed for', key, filename));
});

function makeGaplessAudio(sound, vol) {
  ensureCtx();
  const gainMul = LOCAL_FILE_GAIN[sound] || 1;
  const gain = ctx.createGain();
  gain.gain.value = vol * gainMul;
  gain.connect(getMaster());
  let src = null;
  let _vol = vol;
  let stopped = false;
  const engine = {
    gain: { gain: { setTargetAtTime(v, when, time) {
      _vol = v; gain.gain.setTargetAtTime(v * gainMul, when, time);
    }}},
    stop() { stopped = true; try { if (src) src.stop(); } catch(e){} gain.disconnect(); }
  };

  function startFromBuffer(buf) {
    if (stopped) return;
    src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.connect(gain);
    src.start(0);
  }

  if (gaplessBuffers[sound]) {
    startFromBuffer(gaplessBuffers[sound]);
  } else {
    // Buffer not ready yet — fetch now (user just clicked)
    fetch(LOCAL_FILES[sound])
      .then(r => r.arrayBuffer())
      .then(ab => ctx.decodeAudioData(ab))
      .then(buf => { gaplessBuffers[sound] = buf; if (!stopped && engines[sound] === engine) startFromBuffer(buf); })
      .catch(() => { if (!stopped && engines[sound] === engine) { engine.stop(); engines[sound] = makeDirectFileAudio(sound, _vol); } });
  }

  return engine;
}

// A browser opened directly from an unzipped package can block fetch(file:).
// Use the actual original recording via native HTML Audio in that mode.
// Native MP3 looping may have a short encoder-delay gap; served versions use
// the preserved gapless Web Audio path above.
function makeDirectFileAudio(sound, vol) {
  let _vol = vol;
  const el = new Audio(LOCAL_FILES[sound]);
  const gainMul = LOCAL_FILE_GAIN[sound] || 1;
  el.loop = true; el.preload = 'auto';
  let stopped = false, usedFallback = false;
  const engine = {
    isAudioEl: true, el, volRef: () => _vol,
    refreshVolume() { el.volume = Math.min(1, _vol * masterVol * gainMul); },
    gain: { gain: { setTargetAtTime(v) { _vol = v; engine.refreshVolume(); } }},
    stop() { stopped = true; el.pause(); try { el.currentTime = 0; } catch(e){} }
  };
  function fallback() {
    if (usedFallback || stopped || engines[sound] !== engine) return;
    usedFallback = true; engine.stop();
    if (synthMap[sound]) engines[sound] = synthMap[sound](_vol);
  }
  engine.refreshVolume();
  el.addEventListener('error', fallback, {once:true});
  // The UI declares isPaused before any user can trigger playback.
  if (!isPaused) el.play().catch(fallback);
  return engine;
}

function makeLocalAudio(sound, vol) {
  if (location.protocol === 'file:' && LOCAL_FILES[sound]) return makeDirectFileAudio(sound, vol);
  if (GAPLESS_SOUNDS.has(sound)) return makeGaplessAudio(sound, vol);
  const el = audioEls[sound];
  const gainMul = LOCAL_FILE_GAIN[sound] || 1;
  el.volume = Math.min(1, vol * masterVol * gainMul);
  let _vol = vol;
  let usingSynth = false;

  function fallbackToSynth() {
    if (usingSynth || !synthMap[sound]) return;
    usingSynth = true;
    console.warn('[SoftHours] falling back to synth for', sound);
    if (engines[sound] && engines[sound].isAudioEl) {
      engines[sound] = synthMap[sound](_vol);
    }
  }

  function startPlay() {
    el.play().catch(err => {
      console.warn('[SoftHours] play failed for', sound, '-', err.name);
      fallbackToSynth();
    });
  }

  if (el.error) {
    fallbackToSynth();
  } else if (el.readyState >= 3) {
    startPlay();
  } else {
    el.addEventListener('canplay', startPlay, { once: true });
    el.addEventListener('error', () => fallbackToSynth(), { once: true });
  }

  return {
    gain: { gain: { setTargetAtTime(v) { _vol = v; if (!usingSynth) el.volume = Math.min(1, v * masterVol * gainMul); } } },
    isAudioEl: true, el, volRef: () => _vol,
    stop() { el.pause(); el.currentTime = 0; }
  };
}

function updateAudioElVolumes() {
  Object.values(engines).forEach(eng => {
    if (eng.isAudioEl) {
      if (eng.refreshVolume) eng.refreshVolume();
      else eng.el.volume = Math.min(1, eng.volRef() * masterVol);
    }
  });
}

function getMaster() {
  if (!_masterGain && ctx) {
    _masterGain = ctx.createGain();
    _masterGain.connect(ctx.destination);
    _masterGain.gain.value = masterVol;
  }
  return _masterGain;
}

function ensureCtx() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    _masterGain = ctx.createGain();
    _masterGain.connect(ctx.destination);
    _masterGain.gain.value = masterVol;
  }
  if (ctx.state === 'suspended') ctx.resume();
}

// ── Real audio elements (rain, fire, breeze) ─────────────────────────────────
// ── Rain (synth) ─────────────────────────────────────────────────────────────
// Pink noise softened through gentle low-pass (not bandpass) = no harshness.
function makeRain(vol) {
  const gain = ctx.createGain();
  gain.gain.value = vol * 0.85;
  gain.connect(getMaster());
  const sr = ctx.sampleRate;
  const srcs = [];

  // Pink noise via Paul Kellet
  function pinkBuf(secs) {
    const buf = ctx.createBuffer(1, sr * secs, sr);
    const d = buf.getChannelData(0);
    let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random()*2-1;
      b0=0.99886*b0+w*0.0555179; b1=0.99332*b1+w*0.0750759;
      b2=0.96900*b2+w*0.1538520; b3=0.86650*b3+w*0.3104856;
      b4=0.55000*b4+w*0.5329522; b5=-0.7616*b5-w*0.0168980;
      d[i]=(b0+b1+b2+b3+b4+b5+b6+w*0.5362)*0.11;
      b6=w*0.115926;
    }
    return buf;
  }

  // Three layers — each through gentle lowpass, NOT bandpass.
  // Lowpass keeps it soft; different cutoffs give frequency depth.
  // High layer gives presence, mid gives body, low gives rumble.
  const buf = pinkBuf(10);
  [[2200, 0.55], [900, 0.7], [300, 0.25]].forEach(([cutoff, g], i) => {
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    src.loopStart = i * 3.1; src.loopEnd = buf.duration - 0.5;
    // Two gentle lowpass stages — removes the harsh "static" edge
    const lp1 = ctx.createBiquadFilter(); lp1.type='lowpass'; lp1.frequency.value=cutoff; lp1.Q.value=0.3;
    const lp2 = ctx.createBiquadFilter(); lp2.type='lowpass'; lp2.frequency.value=cutoff*0.7; lp2.Q.value=0.3;
    const gn = ctx.createGain(); gn.gain.value = g;
    src.connect(lp1); lp1.connect(lp2); lp2.connect(gn); gn.connect(gain);
    src.start(0, i * 3.3); srcs.push(src);
  });

  return { gain, stop() { srcs.forEach(s => { try{s.stop();}catch(e){} }); } };
}

// ── Fire (synth) ─────────────────────────────────────────────────────────────
// Brown noise through very low bandpass = warm roar. No high frequencies.
function makeFire(vol) {
  const gain = ctx.createGain();
  gain.gain.value = vol * 1.1;
  gain.connect(getMaster());
  let active = true;
  const srcs = [];

  // Three brown layers at different very-low center frequencies
  // Brown noise through gentle lowpass = warm fire body without static
  [[0.006, 180, 1.1, 13], [0.003, 90, 0.6, 17], [0.010, 280, 0.38, 10]].forEach(([k, cutoff, g, len], i) => {
    const buf = makeBrownBuf(len, k);
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    src.loopStart = 0.5; src.loopEnd = len - 0.5;
    src.playbackRate.value = 0.75 + i * 0.08;
    // Gentle lowpass — no resonant peaks
    const lp1 = ctx.createBiquadFilter(); lp1.type='lowpass'; lp1.frequency.value=cutoff; lp1.Q.value=0.3;
    const lp2 = ctx.createBiquadFilter(); lp2.type='lowpass'; lp2.frequency.value=cutoff*0.6; lp2.Q.value=0.3;
    const gn = ctx.createGain(); gn.gain.value = g;
    src.connect(lp1); lp1.connect(lp2); lp2.connect(gn); gn.connect(gain);
    src.start(0, i * 4.1); srcs.push(src);
  });

  // Very slow breathing — fire settles and rises, not wave-like
  const lfo = ctx.createOscillator(); lfo.type='sine'; lfo.frequency.value=0.07;
  const lfoG = ctx.createGain(); lfoG.gain.value=0.12;
  lfo.connect(lfoG); lfoG.connect(gain.gain); lfo.start(); srcs.push(lfo);

  // Second micro-flicker LFO for realism
  const lfo2 = ctx.createOscillator(); lfo2.type='sine'; lfo2.frequency.value=0.23;
  const lfoG2 = ctx.createGain(); lfoG2.gain.value=0.05;
  lfo2.connect(lfoG2); lfoG2.connect(gain.gain); lfo2.start(); srcs.push(lfo2);

  // Occasional low wood pops — sine thud, short, sparse
  function pop() {
    if (!active) return;
    setTimeout(() => {
      if (!active) return;
      const osc = ctx.createOscillator(); osc.type='sine'; osc.frequency.value=48+Math.random()*22;
      const env = ctx.createGain(); const now=ctx.currentTime;
      env.gain.setValueAtTime(0, now);
      env.gain.linearRampToValueAtTime(0.5+Math.random()*0.25, now+0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, now+0.22);
      osc.connect(env); env.connect(gain); osc.start(now); osc.stop(now+0.25);
      pop();
    }, 1400 + Math.random() * 4000);
  }
  pop();

  return { gain, stop() { active=false; srcs.forEach(s=>{ try{s.stop();}catch(e){} }); } };
}

// ── Breeze (synth) ────────────────────────────────────────────────────────────
function makeBreeze(vol) {
  const gain = ctx.createGain();
  gain.gain.value = vol * 0.55;
  gain.connect(getMaster());
  const srcs = [];

  [[0.009, 140, 0.8, 18, 0.48], [0.004, 80, 0.6, 24, 0.38]].forEach(([k, lp, g, len, pb], i) => {
    const buf = makeBrownBuf(len, k);
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    src.loopStart = 1; src.loopEnd = len - 1;
    src.playbackRate.value = pb;
    const f1 = ctx.createBiquadFilter(); f1.type='lowpass'; f1.frequency.value=lp;
    const f2 = ctx.createBiquadFilter(); f2.type='lowpass'; f2.frequency.value=lp*0.5;
    const gn = ctx.createGain(); gn.gain.value = g;
    src.connect(f1); f1.connect(f2); f2.connect(gn); gn.connect(gain);
    src.start(0, i*6); srcs.push(src);
  });

  const lfo = ctx.createOscillator(); lfo.type='sine'; lfo.frequency.value=0.04;
  const lfoG = ctx.createGain(); lfoG.gain.value=0.2;
  lfo.connect(lfoG); lfoG.connect(gain.gain); lfo.start(); srcs.push(lfo);

  return { gain, stop() { srcs.forEach(s=>{ try{s.stop();}catch(e){} }); } };
}


// ── Synth helpers ─────────────────────────────────────────────────────────────
function makeBrownBuf(seconds, k) {
  const sr = ctx.sampleRate;
  const buf = ctx.createBuffer(1, sr * seconds, sr);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1;
    d[i] = (last + k * w) / (1 + k);
    last = d[i];
    d[i] *= (3 / k) * 0.006;
  }
  return buf;
}

function loopBuf(buf, gainNode, offset) {
  const src = ctx.createBufferSource();
  src.buffer = buf; src.loop = true;
  src.loopStart = 0.5; src.loopEnd = buf.duration - 0.5;
  src.connect(gainNode);
  src.start(0, offset || 0);
  return src;
}

// ── Brown noise (synth) ───────────────────────────────────────────────────────
function makeBrownNoise(vol) {
  const buf = makeBrownBuf(10, 0.022);
  const gain = ctx.createGain();
  gain.gain.value = vol * 0.175;
  gain.connect(getMaster());
  const src = loopBuf(buf, gain);
  return {
    gain: { gain: { setTargetAtTime(value, when, time) {
      gain.gain.setTargetAtTime(value * .175, when, time);
    }}},
    stop() { try { src.stop(); } catch(e){} gain.disconnect(); }
  };
}

// ── Thunder (synth) ───────────────────────────────────────────────────────────
function makeThunder(vol) {
  const gain = ctx.createGain();
  gain.gain.value = vol * 50;
  gain.connect(getMaster());
  let active = true;

  function rumble() {
    if (!active) return;
    setTimeout(() => {
      if (!active) return;
      const bufSize = ctx.sampleRate * (2.5 + Math.random() * 3.5);
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < bufSize; i++) {
        const w = Math.random() * 2 - 1;
        d[i] = (last + 0.02 * w) / 1.02;
        last = d[i]; d[i] *= 6;
      }
      const src = ctx.createBufferSource(); src.buffer = buf;
      const env = ctx.createGain();
      const attack = 0.06 + Math.random() * 0.2;
      const sustain = 0.5 + Math.random() * 1.2;
      const decay  = 1.5 + Math.random() * 2.5;
      const now = ctx.currentTime;
      env.gain.setValueAtTime(0, now);
      env.gain.linearRampToValueAtTime(1.0, now + attack);
      env.gain.setValueAtTime(1.0, now + attack + sustain);
      env.gain.exponentialRampToValueAtTime(0.0001, now + attack + sustain + decay);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 160 + Math.random() * 100;
      src.connect(lp); lp.connect(env); env.connect(gain);
      src.start();
      rumble();
    }, 4000 + Math.random() * 16000);
  }
  rumble();
  return { gain, stop() { active = false; } };
}

// ── Railroad (synth) ──────────────────────────────────────────────────────────
function makeTrain(vol) {
  const gain = ctx.createGain();
  gain.gain.value = vol * 2.0;
  gain.connect(getMaster());
  let active = true;
  const oscs = [];
  const now = ctx.currentTime;

  // Three detuned low oscillators — natural beating = rumble texture
  [[48, 'triangle', 0.5], [51, 'triangle', 0.4], [72, 'sine', 0.22]].forEach(function(args) {
    var freq=args[0], type=args[1], g=args[2];
    var osc = ctx.createOscillator();
    osc.type = type; osc.frequency.value = freq;
    var og = ctx.createGain(); og.gain.value = g;
    var lp = ctx.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=150;
    osc.connect(lp); lp.connect(og); og.connect(gain);
    osc.start(now); oscs.push(osc);
  });

  // LFO sway
  var lfo = ctx.createOscillator();
  lfo.type = 'sine'; lfo.frequency.value = 0.45;
  var lfoG = ctx.createGain(); lfoG.gain.value = 0.1;
  lfo.connect(lfoG); lfoG.connect(gain.gain);
  lfo.start(now); oscs.push(lfo);

  function makeClack(freq, loudness) {
    var osc2 = ctx.createOscillator(); osc2.type='sine'; osc2.frequency.value=freq;
    var env = ctx.createGain(); var t2=ctx.currentTime;
    env.gain.setValueAtTime(0, t2);
    env.gain.linearRampToValueAtTime(loudness, t2+0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, t2+0.24);
    osc2.connect(env); env.connect(gain);
    osc2.start(t2); osc2.stop(t2+0.28);
  }

  function daDUM() {
    if (!active) return;
    var base = 75 + Math.random()*20;
    makeClack(base, 0.7+Math.random()*0.15);
    setTimeout(function(){ if(active) makeClack(base*0.82, 0.9+Math.random()*0.08); }, 88+Math.random()*18);
    setTimeout(daDUM, 1900+Math.random()*1000);
  }
  daDUM();

  return { gain: gain, stop: function() { active=false; oscs.forEach(function(o){ try{o.stop();}catch(e){} }); } };
}

// ── UI ────────────────────────────────────────────────────────────────────────
