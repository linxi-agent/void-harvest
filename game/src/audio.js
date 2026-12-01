// All sound is synthesized with WebAudio: short oscillator/noise effects and a
// small bass sequencer. No audio files, no network. Audio only starts after a
// user gesture, as browsers require; every call is safe before that.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicTimer = 0;
    this.step = 0;
    this.nextNoteAt = 0;
  }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    this.nextNoteAt = this.ctx.currentTime + 0.1;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, dur, type = 'square', vol = 0.18, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  noise(dur, vol = 0.25, lowpass = 1200, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = lowpass;
    const gain = this.ctx.createGain(); gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t);
  }

  shoot() { this.tone(880 + Math.random() * 120, 0.07, 'square', 0.06, 220); }
  enemyShoot() { this.tone(300, 0.12, 'sawtooth', 0.05, 140); }
  explosion(big = false) { this.noise(big ? 0.55 : 0.25, big ? 0.4 : 0.22, big ? 700 : 1400); this.tone(big ? 90 : 140, big ? 0.4 : 0.2, 'triangle', 0.25, 40); }
  pickup(step = 0) { const base = 660 * Math.pow(1.059, Math.min(step, 12)); this.tone(base, 0.09, 'sine', 0.16); this.tone(base * 1.5, 0.12, 'sine', 0.12, null, 0.05); }
  hurt() { this.tone(160, 0.25, 'sawtooth', 0.25, 60); this.noise(0.2, 0.2, 900); }
  dash() { this.noise(0.18, 0.16, 2600); }
  shieldUp() { this.tone(440, 0.2, 'sine', 0.14, 880); }
  power() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.12, 'triangle', 0.14, null, i * 0.06)); }
  waveHorn() { this.tone(196, 0.35, 'sawtooth', 0.16); this.tone(294, 0.35, 'sawtooth', 0.12, null, 0.08); }
  bossAlarm() { for (let i = 0; i < 3; i++) this.tone(392, 0.16, 'square', 0.14, 311, i * 0.2); }
  gameOver() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.18, null, i * 0.18)); }

  // Driving minor-key bass line, scheduled a little ahead of the clock.
  updateMusic(intense) {
    if (!this.ctx || this.muted) return;
    const bassLine = [55, 55, 65.4, 55, 49, 49, 73.4, 82.4];
    const stepDur = intense ? 0.21 : 0.26;
    while (this.nextNoteAt < this.ctx.currentTime + 0.25) {
      const delay = Math.max(0, this.nextNoteAt - this.ctx.currentTime);
      const note = bassLine[this.step % bassLine.length];
      this.tone(note, stepDur * 0.9, 'triangle', 0.22, null, delay);
      if (this.step % 2 === 0) this.noise(0.03, 0.03, 6000, delay);
      if (intense && this.step % 8 === 4) this.tone(note * 4, 0.12, 'square', 0.05, null, delay);
      this.step++;
      this.nextNoteAt += stepDur;
    }
  }
}
