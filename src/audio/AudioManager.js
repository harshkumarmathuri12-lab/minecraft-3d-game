// Procedural Web Audio API sound effects engine — zero external assets

export class AudioManager {
  constructor() {
    this.ctx = null;
    this.masterVolume = 0.7;
    this.sfxVolume = 0.85;
    this.noiseBuffer = null;
    this.ambientTimer = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this._createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setVolumes(master, sfx) {
    this.masterVolume = Math.max(0, Math.min(1, master));
    this.sfxVolume = Math.max(0, Math.min(1, sfx));
  }

  _vol(mult = 1) {
    return this.masterVolume * this.sfxVolume * mult;
  }

  _createNoiseBuffer() {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 0.5;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  _playNoise(freq, Q, duration, gainVal, type = 'bandpass') {
    if (!this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const v = this._vol(gainVal);
    if (v < 0.004) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, now);
    filter.Q.value = Q;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(v, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now, Math.random() * 0.25, duration);
  }

  _playTone(freqStart, freqEnd, duration, gainVal, wave = 'triangle') {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const v = this._vol(gainVal);
    if (v < 0.004) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(v, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playDig(soundType = 'stone') {
    const jitter = 0.85 + Math.random() * 0.3;
    if (soundType === 'grass' || soundType === 'sand') {
      this._playNoise(700 * jitter, 1.2, 0.07, 0.14);
    } else if (soundType === 'wood') {
      this._playTone(190 * jitter, 110, 0.06, 0.12, 'triangle');
      this._playNoise(480 * jitter, 2.0, 0.05, 0.08);
    } else if (soundType === 'glass') {
      this._playTone(1800 * jitter, 1200, 0.05, 0.06, 'sine');
    } else {
      this._playNoise(1100 * jitter, 1.8, 0.06, 0.12);
    }
  }

  playBreak(soundType = 'stone') {
    const jitter = 0.85 + Math.random() * 0.3;
    if (soundType === 'grass') {
      this._playNoise(650 * jitter, 0.9, 0.14, 0.28);
    } else if (soundType === 'sand') {
      this._playNoise(1100 * jitter, 0.8, 0.14, 0.22);
    } else if (soundType === 'wood') {
      this._playTone(230 * jitter, 85, 0.12, 0.24, 'triangle');
      this._playNoise(460 * jitter, 1.4, 0.11, 0.18);
    } else if (soundType === 'glass') {
      this._playTone(2200 * jitter, 900, 0.16, 0.14, 'square');
      this._playNoise(3400, 2.0, 0.15, 0.2);
    } else {
      this._playTone(140 * jitter, 65, 0.11, 0.2, 'sawtooth');
      this._playNoise(900 * jitter, 1.2, 0.14, 0.25);
    }
  }

  playPlace(soundType = 'stone') {
    const jitter = 0.9 + Math.random() * 0.2;
    if (soundType === 'grass' || soundType === 'sand') {
      this._playNoise(550 * jitter, 1.1, 0.09, 0.2);
    } else if (soundType === 'wood') {
      this._playTone(260 * jitter, 130, 0.09, 0.22, 'triangle');
    } else {
      this._playTone(170 * jitter, 95, 0.08, 0.18, 'square');
      this._playNoise(750 * jitter, 1.5, 0.07, 0.12);
    }
  }

  playStep(soundType = 'grass') {
    const jitter = 0.85 + Math.random() * 0.3;
    if (soundType === 'water') {
      this._playNoise(520 * jitter, 0.8, 0.11, 0.1);
    } else if (soundType === 'stone') {
      this._playNoise(950 * jitter, 1.6, 0.06, 0.08);
    } else if (soundType === 'wood') {
      this._playTone(145 * jitter, 80, 0.05, 0.08, 'triangle');
    } else {
      this._playNoise(480 * jitter, 1.0, 0.06, 0.08);
    }
  }

  playJump() {
    this._playTone(150, 280, 0.12, 0.08, 'sine');
  }

  playPickup() {
    this._playTone(540, 880, 0.09, 0.12, 'sine');
  }

  playCraft() {
    this._playTone(420, 630, 0.09, 0.14, 'triangle');
    setTimeout(() => this._playTone(630, 940, 0.12, 0.12, 'triangle'), 65);
  }

  playEat() {
    this._playNoise(900, 1.5, 0.07, 0.16);
    setTimeout(() => this._playNoise(750, 1.4, 0.07, 0.14), 100);
  }

  playHurt() {
    this._playTone(190, 75, 0.16, 0.28, 'sawtooth');
    this._playNoise(500, 0.8, 0.1, 0.14);
  }

  playMobHit() {
    this._playTone(260, 110, 0.09, 0.2, 'square');
    this._playNoise(650, 1.4, 0.06, 0.14);
  }

  playUI() {
    this._playTone(620, 720, 0.05, 0.07, 'sine');
  }

  playDoorToggle(isOpen) {
    if (isOpen) {
      this._playTone(180, 290, 0.14, 0.16, 'triangle');
      this._playNoise(420, 1.5, 0.1, 0.1);
    } else {
      this._playTone(270, 140, 0.13, 0.18, 'triangle');
      this._playNoise(360, 1.8, 0.09, 0.12);
    }
  }

  playChestToggle(isOpen) {
    if (isOpen) {
      this._playTone(210, 320, 0.14, 0.14, 'triangle');
    } else {
      this._playTone(290, 175, 0.12, 0.15, 'triangle');
    }
  }

  playSleep() {
    this._playTone(392, 523, 0.28, 0.12, 'sine');
    setTimeout(() => this._playTone(523, 659, 0.36, 0.11, 'sine'), 180);
  }

  updateAmbient(dt, isNight) {
    this.ambientTimer -= dt;
    if (this.ambientTimer > 0) return;
    this.ambientTimer = 6 + Math.random() * 10;
    if (isNight) {
      // Soft cricket-like chirp
      this._playTone(2800, 2600, 0.06, 0.015, 'sine');
      setTimeout(() => this._playTone(2800, 2600, 0.06, 0.012, 'sine'), 90);
    } else {
      // Gentle breeze whisper
      this._playNoise(360, 0.4, 1.4, 0.025, 'lowpass');
    }
  }
}
