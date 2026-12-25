/**
 * Tabiat ovozi: shamol, barg shitirlashi va qushlar. Audio fayl yo'q, hammasi Web Audio'da yasaladi.
 * Brauzer ovozga faqat foydalanuvchi bosgandan keyin ruxsat beradi, shuning uchun toggle() bosishda chaqiriladi.
 */
export class Sound {
  on = false;
  #ctx; #master; #wind; #rustle; #tone; #time = 0; #nextBird = 2; #burst = 0;

  #build() {
    const ctx = this.#ctx = new AudioContext();
    this.#master = new GainNode(ctx, { gain: 0 });
    this.#master.connect(ctx.destination);

    const noise = ctx.createBuffer(1, ctx.sampleRate * 5, ctx.sampleRate), data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const layer = (rate, ...nodes) => {
      const src = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true, playbackRate: rate });
      const gain = new GainNode(ctx, { gain: 0 });
      [src, ...nodes, gain, this.#master].reduce((a, b) => a.connect(b));
      src.start(0, Math.random() * 4);
      return gain;
    };
    this.#tone = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 350, Q: 0.6 });
    this.#wind = layer(0.7, this.#tone);
    this.#rustle = layer(1, new BiquadFilterNode(ctx, { type: 'highpass', frequency: 1800 }), new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 6500 }));
  }

  async toggle() {
    if (!this.#ctx) this.#build();
    this.on = !this.on;
    this.#master.gain.setTargetAtTime(this.on ? 0.8 : 0, this.#ctx.currentTime, 0.25);
    if (this.on) await this.#ctx.resume();
  }

  /** Sahifa yashirilganda ovoz ham to'xtaydi */
  visible(shown) { if (this.#ctx) shown && this.on ? this.#ctx.resume() : this.#ctx.suspend(); }

  /** Buta o'sayotganda barglar qattiqroq shitirlaydi */
  grow() { this.#burst = 1; }

  /** @param {number} wind butaning shamol kuchi */
  update(delta, wind) {
    if (!this.on || this.#ctx.state !== 'running') return;
    const t = this.#time += delta, now = this.#ctx.currentTime;
    const gust = 0.6 + 0.28 * Math.sin(t * 0.45) + 0.12 * Math.sin(t * 1.3 + 2);
    const w = Math.min(wind, 3) / 3;
    this.#burst *= Math.exp(-delta / 1.4);
    this.#wind.gain.setTargetAtTime(0.03 + Math.sqrt(w) * gust * 0.5, now, 0.3);
    this.#tone.frequency.setTargetAtTime(220 + w * gust * 700, now, 0.4);
    this.#rustle.gain.setTargetAtTime(w * gust * (0.12 + 0.14 * Math.random()) + this.#burst * (0.04 + 0.07 * Math.random()), now, 0.05);
    if (t > this.#nextBird) { this.#bird(now + 0.05); this.#nextBird = t + 3 + Math.random() * 7; }
  }

  #bird(at) {
    const ctx = this.#ctx, base = 2600 + Math.random() * 1700, notes = 2 + Math.floor(Math.random() * 4), step = 0.11 + Math.random() * 0.08;
    const osc = new OscillatorNode(ctx, { frequency: base }), gain = new GainNode(ctx, { gain: 0 }), pan = new StereoPannerNode(ctx, { pan: Math.random() * 1.6 - 0.8 });
    osc.connect(gain).connect(pan).connect(this.#master);
    const loud = 0.02 + Math.random() * 0.035;
    for (let i = 0; i < notes; i++) {
      const s = at + i * step, f = base * (0.9 + Math.random() * 0.25);
      osc.frequency.setValueAtTime(f, s);
      osc.frequency.exponentialRampToValueAtTime(f * (Math.random() < 0.5 ? 1.25 : 0.8), s + step * 0.6);
      gain.gain.setValueAtTime(0, s);
      gain.gain.linearRampToValueAtTime(loud, s + 0.015);
      gain.gain.linearRampToValueAtTime(0, s + step * 0.75);
    }
    osc.onended = () => pan.disconnect();
    osc.start(at); osc.stop(at + notes * step + 0.05);
  }
}
