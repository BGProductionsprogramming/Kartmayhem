// Used with the online translator. Cuts the sound into chunks and recognizes whose voice each one is.
// Small enough to cost the phone almost nothing.
import create from './engine/one.js';
import { Chunker, People, pitch, FRAME } from './logic.js';

// A chunk can hold a bit of two voices, so only a clearly different one counts as someone new.
const LOOSE = { same: 0.68 };
let engine, sound, print, people = new People(LOOSE), chunks = new Chunker();

onmessage = async ({ data }) => {
  if (data.type === 'load') {
    try { await load(); postMessage({ type: 'ready' }); } catch (e) { postMessage({ type: 'error', text: String(e?.message || e) }); }
  }
  if (data.type === 'audio' && engine) {
    engine.HEAPF32.set(data.frame, sound >> 2);
    const chunk = chunks.add(data.frame, engine._sus_vad(sound, FRAME));
    if (chunk) postMessage({ type: 'chunk', ...chunk, ...whose(chunk.audio) }, [chunk.audio.buffer]);
  }
};

function whose(audio) {
  const p = engine._malloc(audio.length * 4), hz = pitch(audio);
  engine.HEAPF32.set(audio, p >> 2);
  const seconds = engine._sus_voice(p, audio.length, print);
  engine._free(p);
  return { hz, person: seconds ? people.who(engine.HEAPF32.slice(print >> 2, (print >> 2) + 256), seconds, hz) : people.last };
}

async function load() {
  const get = async f => new Uint8Array(await (await fetch(f)).arrayBuffer());
  const model = await get('./engine/vad.bin');
  let at = 0;
  engine = await create({ readModel(out, size) { const b = model.subarray(at, at + size); engine.HEAPU8.set(b, out); at += b.length; return b.length; } });
  if (engine._sus_vad_open()) throw new Error('The speech detector couldn’t start.');
  const voice = await get('./engine/voice.bin'), p = engine._malloc(voice.length);
  engine.HEAPU8.set(voice, p);
  engine._sus_voice_open(p);
  engine._free(p);
  sound = engine._malloc(FRAME * 4);
  print = engine._malloc(1024);
}
