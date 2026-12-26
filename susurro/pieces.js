// Splits Spanish into the word pieces the translator knows, and joins its English pieces back up.
// Reads a SentencePiece "unigram" vocabulary.
export class Pieces {
  constructor(bytes) {
    this.list = [];
    this.index = new Map();
    this.longest = 0;
    const text = new TextDecoder(), view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
    let at = 0;
    const number = () => { let v = 0, m = 1, b; do { b = bytes[at++]; v += (b & 127) * m; m *= 128; } while (b & 128); return v; };
    while (at < bytes.length) {
      const tag = number();
      if (tag >> 3 !== 1 || (tag & 7) !== 2) {          // not a word piece: step over it
        if ((tag & 7) === 0) number(); else if ((tag & 7) === 5) at += 4; else if ((tag & 7) === 1) at += 8; else at += number();
        continue;
      }
      let end = number();
      end += at;
      const piece = { text: '', score: 0, kind: 1 };
      while (at < end) {
        const field = number() >> 3;
        if (field === 1) { const n = number(); piece.text = text.decode(bytes.subarray(at, at + n)); at += n; }
        else if (field === 2) { piece.score = view.getFloat32(at, true); at += 4; }
        else piece.kind = number();
      }
      if (piece.kind === 1 || piece.kind === 4) {
        this.index.set(piece.text, this.list.length);
        this.longest = Math.max(this.longest, piece.text.length);
      }
      this.list.push(piece);
    }
    this.worst = Math.min(...this.list.map(p => p.score)) - 10;
  }

  /** The likeliest way to build the text out of known pieces. */
  encode(sentence) {
    const t = '▁' + sentence.normalize('NFKC').trim().replace(/\s+/g, '▁');
    const best = new Array(t.length + 1).fill(null);
    best[0] = { score: 0, from: 0, id: -1 };
    for (let i = 0; i < t.length; i++) {
      if (!best[i]) continue;
      const try_ = (end, id, score) => { if (!best[end] || best[i].score + score > best[end].score) best[end] = { score: best[i].score + score, from: i, id }; };
      for (let n = 1; n <= this.longest && i + n <= t.length; n++) {
        const id = this.index.get(t.slice(i, i + n));
        if (id !== undefined) try_(i + n, id, this.list[id].score);
      }
      try_(i + (t.codePointAt(i) > 65535 ? 2 : 1), 1, this.worst);     // unknown sign
    }
    const ids = [];
    for (let i = t.length; i > 0; i = best[i].from) if (!(best[i].id === 1 && ids.at(-1) === 1)) ids.push(best[i].id);
    return ids.reverse();
  }

  decode(ids) {
    return ids.map(i => this.list[i].kind === 1 || this.list[i].kind === 4 ? this.list[i].text : '').join('').replace(/▁/g, ' ').trim();
  }
}
