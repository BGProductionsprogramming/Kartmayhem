// Runs on the audio thread: turns the microphone into 16 kHz frames of 512 samples. A proper
// low-pass filter first removes what 16 kHz can't hold; otherwise it folds back as hiss on every s and t.
class Capture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.step = sampleRate / 16000;
    this.half = Math.ceil(16 * Math.max(1, this.step));      // filter reach on each side, in input samples
    this.cut = Math.min(1, 1 / this.step) * 0.95;
    this.fine = 64;                                           // filter positions between two input samples
    this.taps = new Float32Array((2 * this.half + 1) * this.fine + 1);
    for (let i = 0; i < this.taps.length; i++) {
      const x = i / this.fine - this.half, a = Math.PI * x * this.cut, r = x / this.half;
      this.taps[i] = Math.abs(r) >= 1 ? 0 : this.cut * (a ? Math.sin(a) / a : 1) * (0.42 + 0.5 * Math.cos(Math.PI * r) + 0.08 * Math.cos(2 * Math.PI * r));
    }
    this.past = new Float32Array(8192);
    this.have = 0;                                            // samples in `past`
    this.at = this.half;                                      // where the next output sample falls in `past`
    this.out = new Float32Array(512);
    this.n = 0;
  }
  process([input]) {
    const x = input[0];
    if (!x) return true;
    if (this.have + x.length > this.past.length) {
      const drop = Math.max(0, Math.floor(this.at) - this.half);
      this.past.copyWithin(0, drop, this.have);
      this.have -= drop;
      this.at -= drop;
    }
    this.past.set(x, this.have);
    this.have += x.length;
    while (this.at + this.half + 1 < this.have) {
      const first = Math.ceil(this.at - this.half), last = Math.floor(this.at + this.half);
      let sum = 0, t = Math.round((first - this.at + this.half) * this.fine);
      for (let i = first; i <= last; i++, t += this.fine) sum += this.past[i] * this.taps[t];
      this.out[this.n++] = sum;
      this.at += this.step;
      if (this.n === 512) {
        this.port.postMessage(this.out, [this.out.buffer]);
        this.out = new Float32Array(512);
        this.n = 0;
      }
    }
    return true;
  }
}
registerProcessor('capture', Capture);
