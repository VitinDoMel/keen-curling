/** Every sound is made here, from noise and a few sine waves: granite, brushes, wind and people. */
export class RinkSound {
  constructor(settings) {
    this.settings = settings;
    this.audio = null;
  }

  /** Browsers allow sound only after a key or a click. */
  wake() {
    if (this.audio) { if (this.audio.state === 'suspended') this.audio.resume(); return; }
    const audio = new AudioContext();
    this.audio = audio;
    this.master = audio.createGain();
    this.master.connect(audio.destination);
    this.noise = noiseBuffer(audio);
    this.rumble = this.loop('lowpass', 150, 1.2);
    this.hiss = this.loop('bandpass', 900, 0.7);
    this.brush = this.loop('bandpass', 3100, 1.1);
    this.wind = this.loop('bandpass', 420, 0.8);
    this.murmur = this.loop('bandpass', 520, 2.2);
    this.applyVolume();
  }

  applyVolume() {
    if (this.audio) this.master.gain.setTargetAtTime(this.settings.muted ? 0 : this.settings.volume, this.audio.currentTime, 0.03);
  }

  loop(type, frequency, q) {
    const source = this.audio.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    source.start(0, Math.random() * 1.5);
    const filter = new BiquadFilterNode(this.audio, { type, frequency, Q: q });
    const gain = new GainNode(this.audio, { gain: 0 });
    source.connect(filter).connect(gain).connect(this.master);
    return { filter, gain: gain.gain };
  }

  /** Keeps the running sounds in step with the ice: called every frame. */
  follow({ speed, sweeping, stroke, excitement, time, paused }) {
    if (!this.audio) return;
    const now = this.audio.currentTime;
    const live = paused ? 0 : 1;
    const run = Math.min(1, speed / 2.6);
    this.rumble.gain.setTargetAtTime(live * run * 0.55, now, 0.06);
    this.rumble.filter.frequency.setTargetAtTime(90 + run * 170, now, 0.08);
    this.hiss.gain.setTargetAtTime(live * run * 0.05, now, 0.06);
    this.brush.gain.setTargetAtTime(live * sweeping * (0.1 + 0.16 * Math.abs(Math.sin(stroke))), now, 0.012);
    this.wind.gain.setTargetAtTime(live * (0.028 + 0.02 * Math.sin(time * 0.37) * Math.sin(time * 0.21)), now, 0.4);
    this.wind.filter.frequency.setTargetAtTime(380 + 170 * Math.sin(time * 0.29), now, 0.4);
    this.murmur.gain.setTargetAtTime(live * (0.012 + 0.16 * Math.min(1, excitement)), now, 0.12);
  }

  /** Granite on granite: a hard knock with a short ring. */
  knock(speed) {
    if (!this.audio) return;
    const force = Math.min(1, speed / 2.4);
    for (const [frequency, level, length] of [[310, 0.5, 0.11], [742, 0.34, 0.07], [1490, 0.18, 0.045]]) {
      this.tone(frequency * (0.97 + Math.random() * 0.06), length + force * 0.05, level * (0.15 + force), 'triangle');
    }
    this.burst(2300, 0.03, 0.55 * force);
  }

  letGo(clean) {
    this.burst(700, 0.16, 0.12);
    if (clean) { this.tone(660, 0.16, 0.1, 'sine'); this.tone(990, 0.3, 0.09, 'sine', 0.08); }
  }

  tick() { this.tone(520, 0.04, 0.1, 'square'); }

  /** The club bell, once for every point. */
  bell(times) {
    for (let i = 0; i < times; i++) {
      this.tone(784, 1.1, 0.16, 'sine', i * 0.34);
      this.tone(1976, 0.5, 0.05, 'sine', i * 0.34);
    }
  }

  /** Mittens clapping: soft, many, uneven. */
  applause(amount) {
    if (!this.audio) return;
    for (let i = 0; i < 26 * amount; i++) this.burst(700 + Math.random() * 700, 0.035, 0.07, Math.random() * 1.4);
  }

  tone(frequency, length, level, type, delay = 0) {
    if (!this.audio) return;
    const start = this.audio.currentTime + delay;
    const voice = new OscillatorNode(this.audio, { type, frequency });
    const gain = new GainNode(this.audio, { gain: 0 });
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0008, start + length);
    voice.connect(gain).connect(this.master);
    voice.start(start);
    voice.stop(start + length + 0.02);
  }

  burst(frequency, length, level, delay = 0) {
    if (!this.audio) return;
    const start = this.audio.currentTime + delay;
    const source = new AudioBufferSourceNode(this.audio, { buffer: this.noise });
    const filter = new BiquadFilterNode(this.audio, { type: 'bandpass', frequency, Q: 0.9 });
    const gain = new GainNode(this.audio, { gain: level });
    gain.gain.setValueAtTime(level, start);
    gain.gain.exponentialRampToValueAtTime(0.0008, start + length);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(start, Math.random(), length + 0.02);
  }
}

function noiseBuffer(audio) {
  const buffer = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return buffer;
}
