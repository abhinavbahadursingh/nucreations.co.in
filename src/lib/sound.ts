/** Two tiny synthesised sounds, so there are no audio files to load. Off until the visitor asks. */
class Sound {
  on = false;
  private c: AudioContext | null = null;
  private water: GainNode | null = null;
  private noise: AudioBuffer | null = null;

  toggle() {
    this.on = !this.on;
    if (this.on) { this.start(); this.c!.resume(); this.pop(0.5); } else this.c?.suspend();
    return this.on;
  }
  hide(h: boolean) { if (this.on) { if (h) this.c?.suspend(); else this.c?.resume(); } }
  private start() {
    if (this.c) return;
    const c = (this.c = new AudioContext());
    const b = (this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate)), d = b.getChannelData(0);
    let l = 0; for (let i = 0; i < d.length; i++) { l = (l + 0.03 * (Math.random() * 2 - 1)) / 1.03; d[i] = l * 6; }
    const s = c.createBufferSource(); s.buffer = b; s.loop = true;
    const f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 420; f.Q.value = 0.7;
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.17; lg.gain.value = 190; lfo.connect(lg).connect(f.frequency);
    this.water = c.createGain(); this.water.gain.value = 0;
    s.connect(f).connect(this.water).connect(c.destination); s.start(); lfo.start();
  }
  /** Water is loudest at the surface and fades as the heat arrives. */
  level(t: number) { if (this.on && this.water) this.water.gain.setTargetAtTime(t < 1 ? 0.16 : t < 2 ? 0.16 * (2.05 - t) : 0, this.c!.currentTime, 0.3); }
  pop(v = 1) {
    if (!this.on || !this.c) return;
    const c = this.c, n = c.currentTime;
    const o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(190, n); o.frequency.exponentialRampToValueAtTime(680, n + 0.045); o.frequency.exponentialRampToValueAtTime(130, n + 0.16);
    g.gain.setValueAtTime(0.0001, n); g.gain.exponentialRampToValueAtTime(0.5 * v, n + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, n + 0.2);
    o.connect(g).connect(c.destination); o.start(n); o.stop(n + 0.22);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), h = c.createGain();
    s.buffer = this.noise; f.type = "highpass"; f.frequency.value = 1400; h.gain.setValueAtTime(1.5 * v, n); h.gain.exponentialRampToValueAtTime(0.0001, n + 0.09);
    s.connect(f).connect(h).connect(c.destination); s.start(n, Math.random() * 2, 0.12);
  }
  tick() { this.pop(0.16); }
}
export const sound = new Sound();
