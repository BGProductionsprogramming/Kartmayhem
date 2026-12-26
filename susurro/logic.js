// Decisions that need no browser features, kept apart so they can be tested on their own.

export const RATE = 16000;
export const FRAME = 512;            // 32 ms, the size the speech detector expects

/**
 * Holds what has been heard until it is translated. Listening never waits: while one stretch is
 * being translated, new sound keeps arriving here.
 *
 * A pause ends a stretch. If nobody pauses, the stretch so far is offered as a "draft": the
 * translator speaks the sentences that are already complete and says how much sound they used.
 */
export class Listener {
  constructor({ pause = 0.6, draft = 3.5, again = 1.2, limit = 10, backlog = 45 } = {}) {
    Object.assign(this, { pause, draft, again, limit, backlog });
    this.before = [];        // the last few quiet frames, so first syllables aren't clipped
    this.parts = [];         // stretches waiting, oldest first; only the last can still be growing
    this.job = null;
    this.dropped = 0;
  }

  /** Slower phones get longer stretches, so translating keeps up with talking. */
  suit(pace) {
    this.draft = Math.max(3.5, 1.5 + pace * 2);
    this.again = Math.max(1.2, pace);
    this.limit = Math.max(10, this.draft + 5);
  }

  get growing() { const p = this.parts.at(-1); return p && !p.ended ? p : null; }

  add(sound, speech) {
    const frame = { sound, speech };
    let p = this.growing;
    if (!p) {
      this.before.push(frame);
      if (this.before.length > 10) this.before.shift();
      if (speech < 0.5) return;
      this.parts.push(p = { frames: this.before, quiet: 0, ended: false, tried: 0, peeked: false });
      this.before = [];
    } else {
      p.frames.push(frame);
      p.quiet = speech < 0.35 ? p.quiet + 1 : 0;
      if (secs(p.quiet) >= this.pause) p.ended = true;
    }
    this.tidy();
  }

  tidy() {
    // Stretches with almost no voice in them are coughs and clatter.
    this.parts = this.parts.filter(p => !p.ended || p === this.job?.part || voiced(p.frames) >= 0.25);
    while (this.parts.length > 1 && secs(this.parts.reduce((n, p) => n + p.frames.length, 0)) > this.backlog) {
      this.parts.splice(this.parts[0] === this.job?.part ? 1 : 0, 1);
      this.dropped++;
    }
  }

  /** The next thing worth translating, or null. One job is out at a time. */
  next() {
    const part = this.parts[0];
    if (this.job || !part) return null;
    const length = secs(part.frames.length);
    let kind = null, count = part.frames.length;
    if (part.ended) kind = part.cut ? 'cut' : 'final';
    else if (length >= this.draft && length >= part.tried + this.again) kind = 'draft';
    else if (!part.peeked && length >= 1.3) kind = 'peek';    // just names the language, early
    if (!kind) return null;
    if (kind !== 'peek' && length > 24) { count = Math.floor(24 * RATE / FRAME); kind = 'draft'; }
    part.peeked = true;
    if (kind === 'draft') part.tried = length;
    this.job = { part, kind, count };
    return { kind, audio: join(part.frames.slice(0, count).map(f => f.sound)) };
  }

  /** The translator is finished with its job and used up this many seconds of it. */
  done(used = 0) {
    const { part, kind, count } = this.job;
    this.job = null;
    if (kind === 'final' || kind === 'cut') {
      this.parts = this.parts.filter(p => p !== part);
    } else if (kind === 'draft') {
      const n = Math.min(count, Math.round(used * RATE / FRAME));
      if (n > 0) {
        part.frames.splice(0, n);
        part.tried = 0;
      } else if (secs(part.frames.length) >= this.limit) {
        this.split(part);
      }
    }
    this.tidy();
  }

  /** No sentence end for a long time: cut at the quietest moment, usually a breath between words. */
  split(part) {
    const f = part.frames, last = Math.min(f.length, Math.floor(24 * RATE / FRAME)) - 1;
    let cut = last, best = Infinity;
    for (let i = f.length >> 1; i <= last; i++) {
      const quiet = f[i].speech + Math.min(1, loudness(f[i].sound) * 10);
      if (quiet < best) { best = quiet; cut = i; }
    }
    const rest = f.slice(cut + 1);
    this.parts.splice(this.parts.indexOf(part), 1,
      { ...part, frames: f.slice(0, cut + 1), ended: true, cut: true }, { ...part, frames: rest, tried: 0 });
  }
}

const secs = frames => frames * FRAME / RATE;
const voiced = frames => secs(frames.filter(f => f.speech >= 0.5).length);
const loudness = x => { let s = 0; for (const v of x) s += v * v; return Math.sqrt(s / x.length); };

/**
 * Keeps the sentences that are certainly over: they end in punctuation, and there is more sound
 * after them. Takes timed pieces and returns their text and where they end.
 */
export function finished(pieces, length) {
  let text = '', result = { text: '', used: 0 };
  for (const p of pieces) {
    text += p.text;
    if (/[.?!…]["”’)]*\s*$/.test(text) && p.end > 0.4 && p.end <= length - 0.5) result = { text, used: p.end };
  }
  return result;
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
  constructor({ same = 0.75, most = 8 } = {}) {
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
  let t = text.replace(/\[[^\]]*\]|\([^)]*\)|\*[^*]*\*|♪/g, ' ').replace(/\s+/g, ' ').trim();
  t = t.replace(/((?<!\p{L}).{2,60}?[\s,.!?¡¿]+)\1{2,}/giu, '$1').trim();
  if (!/\p{L}/u.test(t)) return '';
  if (/^[¡¿\s]*(gracias por ver|subt[ií]tulos|subtitulado|suscr[ií]b|no olvides suscrib|dale (a )?like|amara\.org|más información www|nos vemos en el (próximo|siguiente) v[ií]deo)/i.test(t)) return '';
  return t;
}

/**
 * Collects Spanish until it makes whole sentences, because half a sentence can't become good
 * English. Pieces cut off mid-sentence wait here for the rest.
 */
export class Sentences {
  constructor() { this.held = ''; }

  /** `open` means the speaker was cut off in the middle, so a full stop there means nothing. */
  add(text, open) {
    if (open) text = text.replace(/[.…]+\s*$/, '');
    if (this.held) text = text.replace(/^[¿¡]?\p{Lu}(?=\p{Ll}* )/u, c => /^\p{Lu}/u.test(c) && !/[.?!]$/.test(this.held) ? c.toLowerCase() : c);
    const all = (this.held + ' ' + text).trim(), ready = [];
    let from = 0;
    for (const m of all.matchAll(/(?:[?!]+|\.(?!\d)|…)["”»]?(?=\s|$)/g)) {
      const end = m.index + m[0].length;
      if (m[0][0] === '…' || /\.\.$/.test(all.slice(0, end - 1)) || /(?:^|\s)(?:Sr|Sra|Srta|Dr|Dra|Ud|Uds|Lic|Ing|etc)\.$/i.test(all.slice(from, end))) continue;
      ready.push(all.slice(from, end).trim());
      from = end;
    }
    this.held = all.slice(from).trim();
    // Nobody waits forever for a full stop.
    if (this.held.split(' ').length > 45) ready.push(this.flush());
    return ready;
  }

  flush() { const t = this.held; this.held = ''; return t; }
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

/**
 * Everyday Mexican expressions in plainer Spanish. The translator learned from formal text and
 * takes these word for word ("no manches" came out as "don't stain").
 */
const SAYINGS = [
  [/\bahorita (vengo|vuelvo|regreso)\b/, 'enseguida vuelvo'],
  [/\bahorita\b/, 'en un momento'],
  [/\bno (manches|mames|inventes|friegues)\b/, 'no puede ser'],
  [/\bsiempre no\b/, 'al final no'],
  [/\bsiempre sí\b/, 'al final sí'],
  [/¿(la )?neta\b/, '¿en serio'],
  [/\bla neta\b/, 'la verdad'],
  [/\bla mera verdad\b/, 'la verdad'],
  [/\bqué onda con\b/, 'qué pasa con'],
  [/\bqué onda\b/, 'qué tal'],
  [/\b(güey|wey|guey|we)\b/, 'amigo'],
  [/\bporfa(s|vor)?\b/, 'por favor'],
  [/\b(un )?tantito\b/, 'un poco'],
  [/\bde la (fregada|chingada)\b/, 'terrible'],
  [/¿mande\?/, '¿perdón?'],
  [/\b(órale pues|órale|ándale pues)\b/, 'está bien'],
  [/\bándale\b/, 'vamos'],
  [/\bahí nos vemos\b/, 'nos vemos luego'],
  [/\b(está|están) (bien |muy )?(padre|chido|chida|padrísimo)\b/, '$1 genial'],
  [/\bqué (padre|chido|chida)\b/, 'qué genial'],
  [/¿a poco\b/, '¿de verdad'],
  [/\b(traigo|tengo) lana\b/, 'tengo dinero'],
  [/\b(trae|tiene) lana\b/, 'tiene dinero'],
  [/\bno hay bronca\b/, 'no hay problema'],
  [/\b(échame|dame) (la|una) mano\b/, 'ayúdame'],
  [/¡?qué (hueva|flojera)(?= \p{L}*[aei]r)/, 'no tengo ganas de'],
  [/\bqué (hueva|flojera)\b/, 'qué pereza'],
  [/\bya mero\b/, 'ya casi'],
  [/\bse me hizo (bien |muy )?tarde\b/, 'se me hizo muy tarde'],
  [/\bhíjole\b/, 'caramba'],
  [/\buna chela\b/, 'una cerveza'],
  [/\b(unas )?chelas\b/, 'cervezas'],
  [/\bla chamba\b/, 'el trabajo'],
  [/\bchamba\b/, 'trabajo']
].map(([from, to]) => [
  // JavaScript's \b doesn't count accented letters as part of a word, so mark word edges by hand.
  new RegExp(from.source.replace(/^\\b/, '(?<![\\p{L}])').replace(/\\b$/, '(?![\\p{L}])').replace(/\\b(?=\))/g, '(?![\\p{L}])'), 'giu'), to]);

export function plain(spanish) {
  let t = spanish;
  for (const [from, to] of SAYINGS) {
    t = t.replace(from, (...m) => {
      const s = to.replace(/\$(\d)/g, (_, n) => m[n] ?? '');
      return /^[¿¡]?\p{Lu}/u.test(m[0]) ? s.replace(/\p{L}/u, c => c.toUpperCase()) : s;
    });
  }
  return t;
}
