// Runs on the audio thread: turns the microphone into 16 kHz frames of 512 samples.
class Capture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.step = sampleRate / 16000;
    this.out = new Float32Array(512);
    this.n = 0;        // samples in `out`
    this.sum = 0;      // running average since the last output sample
    this.weight = 0;
  }
  process([input]) {
    const x = input[0];
    if (!x) return true;
    for (let i = 0; i < x.length; i++) {
      // Average over each output sample's span; fractional edges are shared between neighbors.
      let left = 1;
      while (this.weight + left >= this.step) {
        const part = this.step - this.weight;
        this.out[this.n++] = (this.sum + x[i] * part) / this.step;
        left -= part;
        this.sum = this.weight = 0;
        if (this.n === 512) {
          this.port.postMessage(this.out, [this.out.buffer]);
          this.out = new Float32Array(512);
          this.n = 0;
        }
      }
      this.sum += x[i] * left;
      this.weight += left;
    }
    return true;
  }
}
registerProcessor('capture', Capture);
