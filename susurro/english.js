// The translator. Turns finished Spanish sentences into English with Mozilla's translation model, the
// one inside Firefox, while translate.js is already writing down the next sentence.
import create from './engine/one.js';
import { plain } from './logic.js';
import { Pieces } from './pieces.js';

let engine, pieces, ids;

onmessage = ({ data, ports }) => {
  if (data.type !== 'load') return;
  ports[0].onmessage = ({ data: d }) => {
    const began = performance.now();
    try {
      const text = d.spanish.map(english).filter(Boolean).join(' ');
      if (text) postMessage({ ...d, type: 'line', text, spanish: d.spanish.join(' '), english: Math.round(performance.now() - began) });
    } catch (e) { postMessage({ type: 'problem', text: String(e?.message || e) }); }
  };
  load().then(() => postMessage({ type: 'ready' })).catch(e => postMessage({ type: 'error', text: String(e?.message || e) }));
};

/** The model comes with the app, in parts that go straight into place. */
async function load() {
  engine = await create({});
  const get = async f => {
    const answer = await fetch('./engine/mt/' + f);
    if (!answer.ok) throw new Error('Part of the translator didn’t download. Check your connection and try again.');
    return new Uint8Array(await answer.arrayBuffer());
  };
  const size = 31561787, p = engine._malloc(size + 16);
  let at = 0;
  for (const n of [1, 2, 3, 4]) {
    const part = await get('model.' + n);
    engine.HEAPU8.set(part, p + at);
    at += part.length;
  }
  if (at !== size || engine._sus_mt_open(p, size)) throw new Error('The English model is damaged. Reload the page to get it again.');
  pieces = new Pieces(await get('vocab.spm'));
  ids = engine._malloc(4096);
  english('Hola.');
}

function english(spanish) {
  const words = pieces.encode(plain(spanish)).slice(0, 400);
  engine.HEAP32.set(words, ids >> 2);
  const n = engine._sus_mt(ids, words.length, ids, 1000, 4);
  return pieces.decode(Array.from(engine.HEAP32.subarray(ids >> 2, (ids >> 2) + n)));
}
