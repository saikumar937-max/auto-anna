/**
 * Procedural Web Audio Engine for THE LAST AUTO.
 * Generates 3-stroke auto engine hum, rain, Indian horn, forest crickets & wind,
 * eerie sub-bass horror drone, heartbeat, streetlight buzz, door latch, phone cues,
 * scare stings, and Indian male driver voice synthesis with eerie pitch shift.
 */
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.initialized = false;
    this.masterVolume = 0.8;
    this.ambienceVolume = 0.75;
    this.sfxVolume = 0.85;
    this.voiceEnabled = true;

    this.engineOsc = null;
    this.engineGain = null;
    this.rainGain = null;
    this.forestGain = null;
    this.droneGain = null;
    this.droneOsc = null;
    this.lastHeartbeat = 0;
  }

  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.masterVolume;
    this.masterGain.connect(this.ctx.destination);

    this.ambGain = this.ctx.createGain();
    this.ambGain.gain.value = this.ambienceVolume;
    this.ambGain.connect(this.masterGain);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = this.sfxVolume;
    this.sfxGain.connect(this.masterGain);

    this._createRainLoop();
    this._createAutoEngine();
    this._createForestWind();
    this._createHorrorDrone();
    this.initialized = true;
  }

  _createNoiseBuffer(duration = 3) {
    const sr = this.ctx.sampleRate;
    const len = sr * duration;
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 2.8;
    }
    return buf;
  }

  _createRainLoop() {
    const src = this.ctx.createBufferSource();
    src.buffer = this._createNoiseBuffer(4);
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1150;
    filter.Q.value = 0.55;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0.16;
    src.connect(filter);
    filter.connect(this.rainGain);
    this.rainGain.connect(this.ambGain);
    src.start();
  }

  _createAutoEngine() {
    // Classic chugging 3-stroke Bajaj auto hum
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 46;

    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 9.5;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 5.5;
    lfo.connect(lfoGain);
    lfoGain.connect(this.engineOsc.frequency);
    lfo.start();
    this.engineLfo = lfo;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 185;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.0;

    this.engineOsc.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.ambGain);
    this.engineOsc.start();
  }

  _createForestWind() {
    const src = this.ctx.createBufferSource();
    src.buffer = this._createNoiseBuffer(5);
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;
    this.forestGain = this.ctx.createGain();
    this.forestGain.gain.value = 0.0;
    src.connect(filter);
    filter.connect(this.forestGain);
    this.forestGain.connect(this.ambGain);
    src.start();
  }

  _createHorrorDrone() {
    this.droneOsc = this.ctx.createOscillator();
    this.droneOsc.type = 'triangle';
    this.droneOsc.frequency.value = 48;

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.value = 51.2; // dissonant beating!

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 140;

    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0.0;

    this.droneOsc.connect(filter);
    osc2.connect(filter);
    filter.connect(this.droneGain);
    this.droneGain.connect(this.ambGain);
    this.droneOsc.start();
    osc2.start();
  }

  updateVolumes({ masterVolume, ambienceVolume, sfxVolume, voiceEnabled }) {
    if (masterVolume !== undefined) {
      this.masterVolume = masterVolume;
      if (this.masterGain) this.masterGain.gain.value = masterVolume;
    }
    if (ambienceVolume !== undefined) {
      this.ambienceVolume = ambienceVolume;
      if (this.ambGain) this.ambGain.gain.value = ambienceVolume;
    }
    if (sfxVolume !== undefined) {
      this.sfxVolume = sfxVolume;
      if (this.sfxGain) this.sfxGain.gain.value = sfxVolume;
    }
    if (voiceEnabled !== undefined) {
      this.voiceEnabled = voiceEnabled;
    }
  }

  update(time, { speed = 0, forestBlend = 0, horrorLevel = 0, engineRunning = true }) {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;

    const engTarget = engineRunning ? 0.045 + Math.min(0.06, speed * 0.005) : 0.0;
    this.engineGain.gain.setTargetAtTime(engTarget, now, 0.25);
    this.engineOsc.frequency.setTargetAtTime(42 + speed * 3.1, now, 0.15);
    this.engineLfo.frequency.setTargetAtTime(7.5 + speed * 1.4, now, 0.15);

    this.rainGain.gain.setTargetAtTime(0.14 + forestBlend * 0.10, now, 0.4);
    this.forestGain.gain.setTargetAtTime(forestBlend * 0.22, now, 0.5);
    this.droneGain.gain.setTargetAtTime(horrorLevel * 0.24 + forestBlend * 0.06, now, 0.4);

    // Heartbeat pulse when tension rises
    if (horrorLevel > 0.35) {
      const interval = Math.max(0.42, 1.05 - horrorLevel * 0.55);
      if (time - this.lastHeartbeat > interval) {
        this.lastHeartbeat = time;
        this.playHeartbeat(0.16 + horrorLevel * 0.26);
      }
    }
  }

  playHeartbeat(vol = 0.25) {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const beat = (offset, freq, gainVal) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(28, now + offset + 0.14);
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(gainVal, now + offset + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.2);
    };
    beat(0, 62, vol);
    beat(0.2, 54, vol * 0.65);
  }

  playHorn() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    [390, 488].forEach((f) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.value = f;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = 1100;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.08, now + 0.03);
      g.gain.setValueAtTime(0.08, now + 0.28);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      o.connect(flt);
      flt.connect(g);
      g.connect(this.sfxGain);
      o.start(now);
      o.stop(now + 0.4);
    });
  }

  playDoorLatch() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'square';
    o.frequency.setValueAtTime(220, now);
    o.frequency.exponentialRampToValueAtTime(65, now + 0.09);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    o.connect(g);
    g.connect(this.sfxGain);
    o.start(now);
    o.stop(now + 0.13);
  }

  playPhoneBeep(noSignal = false) {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const freqs = noSignal ? [480, 420, 360] : [880, 1180];
    freqs.forEach((f, idx) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      const t = now + idx * 0.12;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.09, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.10);
      o.connect(g);
      g.connect(this.sfxGain);
      o.start(t);
      o.stop(t + 0.12);
    });
  }

  playHorrorSting(intensity = 0.8) {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    [138, 146, 283, 519].forEach((f, idx) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      o.frequency.setValueAtTime(f * (1 + Math.random() * 0.04), now);
      o.frequency.exponentialRampToValueAtTime(f * 0.72, now + 1.4);
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(1800, now);
      flt.frequency.exponentialRampToValueAtTime(220, now + 1.5);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.11 * intensity, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.65);
      o.connect(flt);
      flt.connect(g);
      g.connect(this.sfxGain);
      o.start(now);
      o.stop(now + 1.7);
    });
  }

  playFootstep(vol = 0.14) {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(125 + Math.random() * 45, now);
    o.frequency.exponentialRampToValueAtTime(42, now + 0.08);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    o.connect(g);
    g.connect(this.sfxGain);
    o.start(now);
    o.stop(now + 0.10);
  }

  playStumble() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(190, now);
    o.frequency.exponentialRampToValueAtTime(38, now + 0.22);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    o.connect(g);
    g.connect(this.sfxGain);
    o.start(now);
    o.stop(now + 0.26);
  }

  /**
   * Dramatic supernatural roar + crisp jaw-snap blackout sting (horror-movie style, non-graphic).
   */
  playThunder() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const buf = this._createNoiseBuffer(3.2);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(190, now);
    flt.frequency.exponentialRampToValueAtTime(52, now + 2.8);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.42, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.18, now + 0.9);
    g.gain.exponentialRampToValueAtTime(0.001, now + 3.0);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
  }

  playOwlHoot() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const notes = [
      { t: 0, f: 410, d: 0.34 },
      { t: 0.48, f: 345, d: 0.58 },
    ];
    for (const n of notes) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(n.f, now + n.t);
      o.frequency.exponentialRampToValueAtTime(n.f * 0.88, now + n.t + n.d);
      g.gain.setValueAtTime(0.001, now + n.t);
      g.gain.linearRampToValueAtTime(0.055, now + n.t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
      o.connect(g);
      g.connect(this.ambGain);
      o.start(now + n.t);
      o.stop(now + n.t + n.d + 0.05);
    }
  }

  playCricketChirp() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.075;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = 3900 + Math.random() * 450;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.014, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      o.connect(g);
      g.connect(this.ambGain);
      o.start(t);
      o.stop(t + 0.06);
    }
  }

  playEerieChuckle() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      const t = now + i * 0.16;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(165 - i * 16, t);
      o.frequency.exponentialRampToValueAtTime(88 - i * 8, t + 0.12);
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = 420;
      flt.Q.value = 2.2;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.065, t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      o.connect(flt);
      flt.connect(g);
      g.connect(this.sfxGain);
      o.start(t);
      o.stop(t + 0.15);
    }
  }

  playMouthSnap() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    // Deep monstrous inhale/roar
    [92, 98, 185].forEach((f) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f * 1.4, now);
      o.frequency.exponentialRampToValueAtTime(f * 0.42, now + 0.62);
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(980, now);
      flt.frequency.exponentialRampToValueAtTime(160, now + 0.65);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.18, now + 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
      o.connect(flt);
      flt.connect(g);
      g.connect(this.sfxGain);
      o.start(now);
      o.stop(now + 0.72);
    });
    // Crisp SNAP impact at +0.52s
    const snapTime = now + 0.52;
    const snap = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    snap.type = 'square';
    snap.frequency.setValueAtTime(280, snapTime);
    snap.frequency.exponentialRampToValueAtTime(28, snapTime + 0.12);
    sg.gain.setValueAtTime(0.32, snapTime);
    sg.gain.exponentialRampToValueAtTime(0.001, snapTime + 0.15);
    snap.connect(sg);
    sg.connect(this.sfxGain);
    snap.start(snapTime);
    snap.stop(snapTime + 0.18);
  }

  playChoiceClick() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(520, now);
    o.frequency.exponentialRampToValueAtTime(280, now + 0.05);
    g.gain.setValueAtTime(0.07, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    o.connect(g);
    g.connect(this.sfxGain);
    o.start(now);
    o.stop(now + 0.07);
  }

  speakDriver(englishText, creepy = false) {
    if (!this.voiceEnabled || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(englishText);
      const voices = window.speechSynthesis.getVoices();
      const indian = voices.find((v) => /en-IN/i.test(v.lang)) || voices.find((v) => /male|david|ravi|prabhat/i.test(v.name));
      if (indian) utter.voice = indian;
      utter.rate = creepy ? 0.72 : 0.96;
      utter.pitch = creepy ? 0.48 : 0.88;
      utter.volume = Math.min(1, this.masterVolume * 0.68);
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore synth failures
    }
  }

  stopSpeech() {
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }
}
