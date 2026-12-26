// The free online translator. Each chunk of sound goes to one of Google's Gemini models, which hears
// it, translates the sentences that are finished, and hands back the unfinished end. That end is
// carried into the next chunk, so nobody has to pause and no sentence is translated in halves.
const API = 'https://generativelanguage.googleapis.com/v1beta/models';
// Free allowances are counted per model, so the second is there for when the first runs out.
const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];

const RULES = `You are a live interpreter for an English speaker. You hear a continuous recording of people nearby speaking Spanish, mostly Mexican Spanish: fast, informal, without pauses, sometimes several people. It reaches you in short chunks, so a chunk can begin or end in the middle of a sentence.

For each chunk:
1. Listen and work out the Spanish that was really said, using the conversation so far to settle unclear words.
2. Put CARRIED OVER (words from the end of the last chunk that were not translated yet) in front of it. If the chunk repeats some of those words, use them once.
3. Give every finished sentence or thought as a line: the Spanish, and what a native American English speaker would naturally say to mean the same thing. Rebuild the sentence. Never follow Spanish word order. Translate idioms and slang by meaning. Keep the tone, including swearing.
4. If the end is not a finished sentence, do not translate it. Return those Spanish words in "rest". If PAUSED is yes, the speaker stopped, so finish everything and leave "rest" empty.

Fast speakers join sentences together: split them wherever a new thought starts. Do not hold back a finished thought.
Leave out anything said in English, and leave out noise, music and words too unclear to be sure of. Never guess, never invent, never repeat lines already translated, never answer what is said. If there is nothing to translate, return no lines.`;

const SHAPE = { type: 'OBJECT', required: ['lines', 'rest'], propertyOrdering: ['lines', 'rest'], properties: {
  lines: { type: 'ARRAY', items: { type: 'OBJECT', required: ['spanish', 'english'], propertyOrdering: ['spanish', 'english'],
    properties: { spanish: { type: 'STRING' }, english: { type: 'STRING' } } } },
  rest: { type: 'STRING' } } };

export class Gemini {
  /** `on` holds the callbacks: line, hearing, problem (can go on), stopped (can't), used. */
  constructor({ key, on }) {
    Object.assign(this, { key, on, model: 0, rest: '', said: [], waiting: null, busy: false, live: true, times: [], failed: 0 });
  }

  /** One chunk: 16 kHz sound, whose voice it mostly is, and whether they paused after it. */
  add(chunk) {
    this.waiting = together(this.waiting, { ...chunk, at: Date.now() });
    this.go();
  }

  async go() {
    if (this.busy || !this.waiting || !this.live) return;
    this.busy = true;
    // The free allowance is about ten a minute. Going over loses time, so space them out when it's close.
    this.times = this.times.filter(t => Date.now() - t < 60000);
    if (this.times.length >= 10) await wait(Math.max(0, 60100 - (Date.now() - this.times[0])));
    const chunk = this.waiting;
    this.waiting = null;
    if (chunk && this.live) {
      try { await this.translate(chunk); this.failed = 0; }
      catch (e) { await this.trouble(e, chunk); }
    }
    this.busy = false;
    if (this.waiting) this.go();
  }

  async translate(chunk) {
    this.times.push(Date.now());
    const before = this.said.slice(-8).map(s => `${s.spanish} = ${s.english}`).join('\n') || '(just started)';
    const body = { systemInstruction: { parts: [{ text: RULES }] },
      contents: [{ role: 'user', parts: [
        { text: `ALREADY TRANSLATED:\n${before}\n\nCARRIED OVER: ${this.rest || '(nothing)'}\nPAUSED: ${chunk.paused ? 'yes' : 'no'}\nNEW CHUNK:` },
        { inlineData: { mimeType: 'audio/wav', data: wav(chunk.audio) } }] }],
      generationConfig: { responseMimeType: 'application/json', responseSchema: SHAPE, temperature: 0.2, maxOutputTokens: 1000, thinkingConfig: { thinkingLevel: 'minimal' } } };
    const late = new AbortController(), timer = setTimeout(() => late.abort(), 15000), began = Date.now();
    let answer;
    try {
      answer = await fetch(`${API}/${MODELS[this.model]}:generateContent`, { method: 'POST', signal: late.signal,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': this.key }, body: JSON.stringify(body) });
      if (!answer.ok) throw Object.assign(new Error('google'), { status: answer.status, detail: await answer.json().catch(() => ({})) });
      answer = await answer.json();
    } finally { clearTimeout(timer); }
    if (!this.live) return;
    this.on.used();

    const text = (answer.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
    let out;
    try { out = JSON.parse(text); } catch { out = { lines: [], rest: this.rest }; }
    const lines = (out.lines || []).filter(l => l.english?.trim() && l.spanish?.trim() && !this.repeats(l.spanish));
    // An end that keeps being carried without ever finishing is let go, so it can't pile up.
    const rest = chunk.paused ? '' : String(out.rest || '').trim();
    this.rest = rest.split(/\s+/).length > 40 ? '' : rest;
    this.on.hearing(lines.length || rest ? 'es' : 'other');
    for (const l of lines) {
      this.said.push(l);
      this.on.line({ text: l.english.trim(), spanish: l.spanish.trim(), person: chunk.person, hz: chunk.hz, took: Date.now() - began });
    }
    this.said = this.said.slice(-20);
  }

  /** True for a longer line that was just translated, which happens when a cut lands mid-word. */
  repeats(spanish) {
    const plain = t => t.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').trim();
    const s = plain(spanish);
    return s.split(' ').length > 3 && this.said.slice(-3).some(x => plain(x.spanish) === s);
  }

  async trouble(e, chunk) {
    if (!this.live) return;
    const again = () => { this.waiting = together(chunk, this.waiting); };      // nothing said is lost
    if (e.status === 429) {
      const all = JSON.stringify(e.detail);
      if (/PerDay/i.test(all)) {
        if (this.model < MODELS.length - 1) { this.model++; return again(); }
        return this.on.stopped('Today’s free Google allowance is used up. It starts over at midnight Pacific time. Until then, switch the translator to On this phone in Settings.');
      }
      this.on.problem('Going a bit fast for the free allowance, so the next lines may be late.');
      again();
      return wait(Math.min(20000, 1000 * (parseFloat(all.match(/"retryDelay":"([\d.]+)s/)?.[1]) || 6)));
    }
    if (e.status === 404 && this.model < MODELS.length - 1) { this.model++; return again(); }
    if (e.status === 400 || e.status === 401 || e.status === 403) {
      const why = e.detail?.error?.message || '';
      return this.on.stopped(/key/i.test(why) ? 'Google didn’t accept the key. Check it in Settings.' : 'Google refused the request. ' + why);
    }
    if (++this.failed > 4) return this.on.stopped(navigator.onLine ? 'Google isn’t answering. Try again in a minute.' : 'There’s no internet. Switch the translator to On this phone in Settings.');
    if (this.failed > 1) this.on.problem('The connection is weak, so lines may be late.');
    again();
    return wait(600 * this.failed);
  }

  stop() { this.live = false; this.waiting = null; }
}

/** Asks Google whether a key works, without using any of the allowance. Returns a problem, or nothing. */
export async function checkKey(key) {
  let r;
  try { r = await fetch(API + '?pageSize=1', { headers: { 'x-goog-api-key': key } }); }
  catch { return 'Couldn’t reach Google. Check your connection and try again.'; }
  if (!r.ok) return 'Google didn’t accept that key. Copy the whole key and try again.';
}

/** Joins two chunks when the first is still waiting. Very old sound is dropped. */
function together(a, b) {
  if (!a || !b) return a || b;
  const audio = new Float32Array(a.audio.length + b.audio.length), most = 16000 * 28;
  audio.set(a.audio);
  audio.set(b.audio, a.audio.length);
  return { ...b, audio: audio.length > most ? audio.slice(-most) : audio, at: a.at };
}

const wait = ms => new Promise(r => setTimeout(r, ms));

function wav(x) {
  const b = new DataView(new ArrayBuffer(44 + x.length * 2)), put = (at, s) => [...s].forEach((c, i) => b.setUint8(at + i, c.charCodeAt(0)));
  put(0, 'RIFF'); b.setUint32(4, 36 + x.length * 2, true); put(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
  b.setUint32(24, 16000, true); b.setUint32(28, 32000, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); put(36, 'data'); b.setUint32(40, x.length * 2, true);
  let top = 0.05;                                       // quiet, far-off voices are turned up
  for (const v of x) top = Math.max(top, Math.abs(v));
  const gain = Math.min(8, 0.9 / top);
  for (let i = 0; i < x.length; i++) b.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i] * gain)) * 32767, true);
  const all = new Uint8Array(b.buffer);
  let s = '';
  for (let i = 0; i < all.length; i += 8192) s += String.fromCharCode(...all.subarray(i, i + 8192));
  return btoa(s);
}
