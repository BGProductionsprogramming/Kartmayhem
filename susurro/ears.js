// The ears: this worker does nothing but listen, on its own processor core, so translating never
// makes it miss a word. It hands stretches of sound to translate.js as fast as that one can take them.
import create from './engine/one.js';
import { Listener, FRAME } from './logic.js';

let engine, sound, translator, listener, dropped = 0, session = 0, pause = 0.6, pace = 0;

onmessage = ({ data, ports }) => {
  if (data.type === 'load') {
    pause = data.pause;
    translator = ports[0];
    translator.onmessage = ({ data: d }) => {
      if (d.pace) { pace = d.pace; return; }
      if (d.session !== session || !listener?.job) return;   // an answer from before a restart
      listener.done(d.used);
      offer();
    };
    load().then(() => postMessage({ type: 'ready' }))
      .catch(e => postMessage({ type: 'error', text: String(e?.message || e) }));
  }
  if (data.type === 'pause') { pause = data.pause; if (listener) listener.pause = pause; }
  if (data.type === 'reset') {
    session = data.session;
    engine._sus_vad_reset();
    listener = new Listener({ pause });
    listener.suit(pace);
    dropped = 0;
  }
  if (data.type === 'audio' && listener) hear(data.frame);
};

async function load() {
  const model = new Uint8Array(await (await fetch('./engine/vad.bin')).arrayBuffer());
  let at = 0;
  engine = await create({
    readModel(out, size) {
      const part = model.subarray(at, at + size);
      engine.HEAPU8.set(part, out);
      at += part.length;
      return part.length;
    }
  });
  if (engine._sus_vad_open()) throw new Error('The speech detector couldn’t start.');
  sound = engine._malloc(FRAME * 4);
}

function hear(frame) {
  engine.HEAPF32.set(frame, sound >> 2);
  const speech = engine._sus_vad(sound, FRAME);
  listener.add(frame, speech);
  if (listener.dropped > dropped) { dropped = listener.dropped; postMessage({ type: 'behind' }); }
  offer();
}

function offer() {
  const job = listener.next();
  if (job) translator.postMessage({ ...job, session, at: Date.now() }, [job.audio.buffer]);
}
