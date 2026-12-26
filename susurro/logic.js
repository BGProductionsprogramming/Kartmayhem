// Decisions that need no browser features, kept apart so they can be tested on their own.

export const RATE = 16000;
export const FRAME = 512;            // 32 ms, the size the speech detector expects

/** Cuts a stream of frames into phrases at pauses, or at the quietest moment of a very long one. */
export class Segmenter {
  constructor({ pause = 0.6, maxSeconds = 10 } = {}) {
    this.pause = pause;
    this.maxSeconds = maxSeconds;
    this.before = [];                // the last few quiet frames, so first syllables aren't clipped
    this.frames = null;
  }

  get seconds() { return this.frames ? this.frames.length * FRAME / RATE : 0; }

  /** Returns a finished phrase as samples, or null. */
  add(frame, speech) {
    if (!this.frames) {
      this.before.push(frame);
      if (this.before.length > 10) this.before.shift();
      if (speech < 0.5) return null;
      this.frames = this.before.map(f => ({ f, speech: 0 }));
      this.before = [];
      this.frames.at(-1).speech = speech;
      this.quiet = 0;
      this.voiced = 1;
      return null;
    }
    this.frames.push({ f: frame, speech });
    if (speech >= 0.5) this.voiced++;
    this.quiet = speech < 0.35 ? this.quiet + 1 : 0;

    if (this.quiet * FRAME / RATE >= this.pause) return this.finish(this.frames.length);
    if (this.seconds >= this.maxSeconds) {
      let cut = this.frames.length - 1;
      for (let i = this.frames.length >> 1; i < this.frames.length; i++) {
        if (this.frames[i].speech <= this.frames[cut].speech) cut = i;
      }
      return this.finish(cut + 1);
    }
    return null;
  }

  finish(count) {
    const done = this.frames.slice(0, count), rest = this.frames.slice(count);
    const enough = this.voiced * FRAME / RATE >= 0.25;
    const stillTalking = rest.some(x => x.speech >= 0.5);
    this.frames = stillTalking ? rest : null;
    this.voiced = rest.filter(x => x.speech >= 0.5).length;
    this.quiet = 0;
    if (!stillTalking) this.before = rest.map(x => x.f).slice(-10);
    return enough ? join(done.map(x => x.f)) : null;
  }

  soFar() { return this.frames ? join(this.frames.map(x => x.f)) : null; }
}

export function join(parts) {
  const all = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { all.set(p, at); at += p.length; }
  return all;
}

/** Spanish needs to beat English and be a believable answer among all languages. */
export function pickLanguage({ es, en }, bias = 0) {
  const share = es / (es + en || 1);
  // Unclear speech makes Whisper invent things, so an unsure guess is skipped, not translated.
  if (es > 0.35 - bias / 2 && share > 0.5 - bias) return 'es';
  if (en > 0.2 && share <= 0.5 - bias) return 'en';
  return 'other';
}

/** Groups voice prints by similarity. The first voice is person 0, the next new one person 1... */
export class People {
  constructor({ same = 0.45, most = 8 } = {}) {
    this.same = same;
    this.most = most;
    this.known = [];
    this.last = 0;
  }

  who(print, seconds) {
    const v = unit(print);
    let best = -1, score = -1;
    this.known.forEach((p, i) => {
      const s = dot(v, unit(p.sum));
      if (s > score) { score = s; best = i; }
    });
    // A short clip makes a poor voice print, so it never introduces a new person.
    const isNew = !this.known.length || (score < this.same && seconds >= 1.2 && this.known.length < this.most);
    if (isNew) {
      this.known.push({ sum: Float32Array.from(v) });
      best = this.known.length - 1;
    } else if (score >= this.same) {
      const sum = this.known[best].sum;
      for (let i = 0; i < sum.length; i++) sum[i] += v[i];
    }
    return this.last = best;
  }
}

const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
const unit = a => { const n = Math.sqrt(dot(a, a)) || 1; return Float32Array.from(a, x => x / n); };

/** Typical voice pitch in Hz, or 0 if there is no clear one. Used to match a high or low voice. */
export function pitch(samples) {
  const size = 1024, found = [];
  for (let at = 0; at + size * 2 <= samples.length; at += size) {
    let energy = 0;
    for (let i = 0; i < size; i++) energy += samples[at + i] ** 2;
    if (energy / size < 1e-5) continue;
    const scores = [];
    let top = 0;
    for (let lag = 40; lag <= 230; lag++) {             // 400 Hz down to 70 Hz
      let s = 0, e = 0;
      for (let i = 0; i < size; i++) { s += samples[at + i] * samples[at + i + lag]; e += samples[at + i + lag] ** 2; }
      scores[lag] = s / Math.sqrt(energy * e || 1);
      if (scores[lag] > top) top = scores[lag];
    }
    if (top < 0.6) continue;
    // The shortest lag that is nearly the best avoids answering an octave too low.
    for (let lag = 41; lag < 230; lag++) {
      if (scores[lag] > top * 0.9 && scores[lag] >= scores[lag - 1] && scores[lag] >= scores[lag + 1]) {
        found.push(RATE / lag);
        break;
      }
    }
  }
  found.sort((a, b) => a - b);
  return found.length ? found[found.length >> 1] : 0;
}

/** Removes the lines Whisper invents for noise or silence, and stuck repetition. */
export function clean(text) {
  let t = text.replace(/\[[^\]]*\]|\([^)]*\)|♪/g, ' ').replace(/\s+/g, ' ').trim();
  t = t.replace(/(\b.{2,60}?[\s,.!?]+)\1{2,}/gi, '$1').trim();
  if (!/[a-z0-9]/i.test(t)) return '';
  if (/^(thanks? (you )?(so much )?for watching.*|subtitles? by.*|subtitled by.*|amara\.org.*|see you in the next video.*|(please )?subscribe.*)$/i.test(t)) return '';
  return t;
}

const NOVELTY = /^(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|deranged|hysterical|pipe organ|princess|junior|ralph|fred|kathy|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|eloquence)\b/i;
const LOW = /\b(aaron|alex|arthur|daniel|evan|gordon|lee|nathan|oliver|rishi|tom|james|jamie|aman|male|guy|david|mark|ryan)\b/i;

/** English voices, best first. */
export function rankVoices(voices) {
  const seen = new Set();
  return voices
    .filter(v => /^en\b/i.test(v.lang) && !NOVELTY.test(v.name) && !/eloquence/i.test(v.voiceURI || ''))
    .map(v => {
      const tag = v.name + ' ' + (v.voiceURI || '');
      return { voice: v, id: v.voiceURI || v.name, name: v.name, lang: v.lang, low: LOW.test(v.name),
        grade: /premium/i.test(tag) ? 3 : /enhanced/i.test(tag) ? 2 : 1 };
    })
    .filter(v => !seen.has(v.id) && seen.add(v.id))
    .sort((a, b) => b.grade - a.grade || /US/.test(b.lang) - /US/.test(a.lang));
}

/** Gives each person their own voice, matching high or low when it can. */
export class Cast {
  constructor() { this.picked = {}; }
  choose(person, id) { this.picked[person] = id; }
  voice(person, voices, hz) {
    if (!voices.length) return { voice: null, pitch: SHIFTS[person % SHIFTS.length] };
    let v = voices.find(x => x.id === this.picked[person]);
    if (!v) {
      const taken = new Set(Object.values(this.picked));
      const free = voices.filter(x => !taken.has(x.id));
      const pool = free.length ? free : voices;
      const low = hz ? hz < 165 : person % 2 === 1;
      v = pool.find(x => x.low === low) || pool[person % pool.length];
      this.picked[person] = v.id;
    }
    // Only once voices run out does a pitch shift tell two people apart.
    const sharing = Object.entries(this.picked).filter(([p, id]) => +p < person && id === v.id).length;
    return { ...v, pitch: SHIFTS[sharing % SHIFTS.length] };
  }
}
const SHIFTS = [1, 0.8, 1.25, 0.65, 1.45];
