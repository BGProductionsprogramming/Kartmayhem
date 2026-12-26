// The translator. It takes one stretch of sound at a time from ears.js, which keeps listening
// meanwhile. The engine is whisper.cpp, chosen because it needs little memory: the model is copied
// straight from the phone's storage into place and exists in memory only once.
import { People, pickLanguage, pitch, clean, finished, RATE } from './logic.js';

const FROM = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/';
const MODELS = {
  best: { file: 'ggml-small-q5_1.bin', size: 190085487 },
  fast: { file: 'ggml-base-q5_1.bin', size: 59707625 }
};

let engine, pace = 0, threads = 1, room = 0, roomFor = 0, printAt = 0;
let ears, people = new People(), options = {};

onmessage = ({ data, ports }) => {
  if (data.type === 'load') {
    ears = ports[0];
    ears.onmessage = ({ data: job }) => work(job);
    load(data).catch(e => postMessage({ type: 'error', text: say(e) }));
  }
  if (data.type === 'options') Object.assign(options, data.options);
  if (data.type === 'reset') people = new People();
};

const say = e => String(e?.message || e);

// ---- Getting the model
async function load({ quality, options: o }) {
  options = o;
  const model = MODELS[quality];
  const file = await stored(model);

  const several = self.crossOriginIsolated && typeof SharedArrayBuffer !== 'undefined';
  const cores = several ? Math.max(2, Math.min(4, navigator.hardwareConcurrency || 2)) : 1;
  const create = (await import(several ? './engine/sus.js' : './engine/one.js')).default;
  let at = 0;
  const piece = new Uint8Array(1 << 20);
  engine = await create({
    threads: cores,
    readModel(out, size) {
      let got = 0;
      while (got < size) {
        const part = piece.subarray(0, Math.min(piece.length, size - got));
        const n = file.read(part, { at });
        if (!n) break;
        engine.HEAPU8.set(part.subarray(0, n), out + got);
        got += n;
        at += n;
      }
      return got;
    }
  });
  const bad = engine._sus_open();
  file.close();
  if (bad) { await forget(model); throw new Error('The saved model was damaged, so it was removed. Tap Start listening to download it again.'); }

  // More cores isn't always faster on a phone, so time the choices on five seconds of quiet.
  const quiet = put(new Float32Array(RATE * 5));
  engine._sus_listen(quiet, RATE * 5, cores);
  let best = Infinity;
  for (let n = cores; n >= Math.min(2, cores); n--) {
    const t = performance.now();
    engine._sus_listen(quiet, RATE * 5, n);
    const took = performance.now() - t;
    if (took < best * 0.95) { best = took; threads = n; }
  }

  pace = best;

  try {
    const data = new Uint8Array(await (await fetch('./engine/voice.bin')).arrayBuffer());
    const p = engine._malloc(data.length);
    engine.HEAPU8.set(data, p);
    engine._sus_voice_open(p);
    engine._free(p);
    printAt = engine._malloc(256 * 4);
  } catch (e) { postMessage({ type: 'novoices', text: say(e) }); }

  postMessage({ type: 'ready', quality, threads, several, listen: Math.round(best),
    memory: Math.round(engine.HEAPU8.length / 1e6) });
}

/** Opens the model in the phone's storage, downloading it first if it isn't all there. */
async function stored(model) {
  let handle;
  try {
    const dir = await navigator.storage.getDirectory();
    handle = await (await dir.getFileHandle(model.file, { create: true })).createSyncAccessHandle();
  } catch {
    handle = inMemory();                // private browsing has no storage
  }
  const have = handle.getSize();
  if (have >= 1e6 && await complete(model, have)) return handle;

  handle.truncate(0);
  let answer;
  try { answer = await fetch(FROM + model.file); }
  catch { throw new Error('This translation model isn’t on your phone yet. Connect to the internet once to download it.'); }
  if (!answer.ok) throw new Error('The model didn’t download. Check your connection and try again.');
  const total = +answer.headers.get('content-length') || model.size;
  const reader = answer.body.getReader();
  let at = 0, told = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    handle.write(value, { at });
    at += value.length;
    if (at - told > 5e5) { told = at; postMessage({ type: 'progress', loaded: at, total }); }
  }
  handle.flush();
  if (at < total) throw new Error('The download stopped partway. Tap Start listening to try again.');
  await mark(model, at);
  return handle;
}

// A small second file records the size once a download has finished.
async function complete(model, size) {
  try {
    const dir = await navigator.storage.getDirectory();
    const h = await (await dir.getFileHandle(model.file + '.done')).createSyncAccessHandle();
    const b = new Float64Array(1);
    h.read(b, { at: 0 });
    h.close();
    return b[0] === size;
  } catch { return false; }
}
async function mark(model, size) {
  try {
    const dir = await navigator.storage.getDirectory();
    const h = await (await dir.getFileHandle(model.file + '.done', { create: true })).createSyncAccessHandle();
    h.write(new Float64Array([size]), { at: 0 });
    h.close();
  } catch { /* it will download again next time */ }
}
async function forget(model) {
  try { await (await navigator.storage.getDirectory()).removeEntry(model.file + '.done'); } catch { /* nothing saved */ }
}
function inMemory() {
  let parts = [], size = 0;
  return {
    getSize: () => size,
    truncate() { parts = []; size = 0; },
    flush() {},
    close() { parts = []; },
    write(b) { parts.push({ at: size, b: b.slice() }); size += b.length; },
    read(out, { at }) {
      while (parts.length && parts[0].at + parts[0].b.length <= at) parts.shift();   // already copied
      const p = parts[0];
      if (!p) return 0;
      const b = p.b.subarray(at - p.at, at - p.at + out.length);
      out.set(b);
      return b.length;
    }
  };
}

// ---- Translating
/** Copies sound into the engine's memory. */
function put(audio) {
  if (audio.length > roomFor) {
    if (room) engine._free(room);
    roomFor = Math.max(audio.length, RATE * 26);
    room = engine._malloc(roomFor * 4);
  }
  engine.HEAPF32.set(audio, room >> 2);
  return room;
}

/** Always answers, even after an error, so the ears can send the next stretch. */
function work({ kind, audio, session, at }) {
  let used = 0;
  try { used = interpret(kind, audio, session, at); } catch (e) { postMessage({ type: 'problem', text: say(e) }); }
  ears.postMessage({ session, used });
}

/** Translates what it can and returns how many seconds of the sound are dealt with. */
function interpret(kind, audio, session, at) {
  if (kind === 'peek' && pace > 1000) return 0;        // on a slower phone, save the effort for translating
  const seconds = audio.length / RATE, began = performance.now();
  const window = engine._sus_listen(put(audio), audio.length, threads);
  if (window < 0) throw new Error('listening failed ' + window);
  const chances = { es: engine._sus_es(), en: engine._sus_en() };
  const language = pickLanguage(chances, options.bias);
  if (language !== 'other' || kind === 'final') postMessage({ type: 'hearing', language, session });
  if (kind === 'peek') return 0;
  if (language !== 'es') {
    if (kind === 'final') postMessage({ type: 'ignored', language, chances, session });
    // Let go of English, but keep the end in case someone is just starting in Spanish.
    return language === 'en' ? Math.max(0, seconds - 1.5) : 0;
  }

  const lines = engine.UTF8ToString(engine._sus_translate(window, Math.min(200, 24 + Math.round(seconds * 9)), threads))
    .split('\n').filter(Boolean).map(l => { const i = l.indexOf('\t'); return { end: +l.slice(0, i), text: l.slice(i + 1) }; });
  let text, used = seconds;
  if (kind === 'draft') {
    ({ text, used } = finished(lines, seconds));
    if (!used) return 0;                               // no whole sentence yet, so keep listening
  } else {
    text = lines.map(l => l.text).join('');
  }
  text = clean(text);
  if (text) {
    const own = audio.subarray(0, Math.round(used * RATE));
    postMessage({ type: 'line', kind, text, person: identify(own), hz: pitch(own), used, session, chances,
      wait: Date.now() - at, took: Math.round(performance.now() - began) });
  }
  return used;
}

function identify(audio) {
  if (!printAt) return people.last;
  const seconds = engine._sus_voice(put(audio), audio.length, printAt);
  if (!seconds) return people.last;
  return people.who(engine.HEAPF32.slice(printAt >> 2, (printAt >> 2) + 256), seconds);
}
