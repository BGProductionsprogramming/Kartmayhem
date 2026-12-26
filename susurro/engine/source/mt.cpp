// Spanish to English. Runs Mozilla's Firefox translation model (MPL 2.0; Marian transformer, 6 encoder
// layers, 4 SSRU decoder layers, 8-bit weights) directly, using little more memory than the model file.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <map>
#include <string>
#include <vector>
#ifdef __wasm_simd128__
#include <wasm_simd128.h>
#endif

namespace {
const int D = 384, HEADS = 8, HD = D / HEADS, FF = 1536, VOCAB = 32000, ENC = 6, DEC = 4;
typedef std::vector<float> Vec;
// Weights are stored one output per row, so each output is one dot product.
struct Weights { const int8_t * w; int in, out; float in_scale, scale; };
struct Attention { Weights q, k, v, o; const float * bq, * bk, * bv, * bo, * ls, * lb; };
struct Feed { Weights a, b; const float * ba, * bb, * ls, * lb; };
struct Rnn { Weights w, f; const float * bf, * ls, * lb; };

const char * file = nullptr;
struct Item { const char * data; int rows, cols; };
std::map<std::string, Item> items;
Attention self_[ENC], cross_[DEC];
Feed enc_ff[ENC], dec_ff[DEC];
Rnn rnn[DEC];
const int8_t * emb;
float emb_scale, out_scale;
const float * out_bias;

const float * floats(const std::string & k) { return (const float *) items.at(k).data; }
Weights weights(const std::string & k) {
    Item i = items.at(k);
    float qw = *(const float *) (i.data + i.rows * i.cols), qa = *floats(k + "_QuantMultA");
    return { (const int8_t *) i.data, i.rows, i.cols, qa, 1 / (qa * qw) };
}

int dot(const int8_t * a, const int8_t * b, int n) {           // n is a multiple of 16
#ifdef __wasm_simd128__
    v128_t s = wasm_i32x4_splat(0);
    for (int i = 0; i < n; i += 16) {
        v128_t x = wasm_v128_load(a + i), y = wasm_v128_load(b + i);
        s = wasm_i32x4_add(s, wasm_i32x4_add(
            wasm_i32x4_extadd_pairwise_i16x8(wasm_i16x8_extmul_low_i8x16(x, y)),
            wasm_i32x4_extadd_pairwise_i16x8(wasm_i16x8_extmul_high_i8x16(x, y))));
    }
    return wasm_i32x4_extract_lane(s, 0) + wasm_i32x4_extract_lane(s, 1) + wasm_i32x4_extract_lane(s, 2) + wasm_i32x4_extract_lane(s, 3);
#else
    int s = 0;
    for (int i = 0; i < n; i++) s += a[i] * b[i];
    return s;
#endif
}
void squeeze(const float * x, int n, float scale, int8_t * q) {
    for (int i = 0; i < n; i++) q[i] = (int8_t) std::max(-127.f, std::min(127.f, std::nearbyint(x[i] * scale)));
}
// y = x W + b, for n rows
Vec apply(const Weights & w, const float * b, const float * x, int n) {
    Vec y(n * w.out);
    std::vector<int8_t> q(w.in);
    for (int r = 0; r < n; r++) {
        squeeze(x + r * w.in, w.in, w.in_scale, q.data());
        for (int c = 0; c < w.out; c++) y[r * w.out + c] = dot(q.data(), w.w + c * w.in, w.in) * w.scale + (b ? b[c] : 0);
    }
    return y;
}
void add_norm(Vec & x, const Vec & y, const float * ls, const float * lb) {
    for (size_t r = 0; r < x.size(); r += D) {
        float mean = 0, var = 0;
        for (int i = 0; i < D; i++) mean += x[r + i] += y[r + i];
        mean /= D;
        for (int i = 0; i < D; i++) var += (x[r + i] - mean) * (x[r + i] - mean);
        float s = 1 / std::sqrt(var / D + 1e-6f);
        for (int i = 0; i < D; i++) x[r + i] = (x[r + i] - mean) * s * ls[i] + lb[i];
    }
}
void attend(const Attention & a, Vec & x, const Vec & K, const Vec & V) {
    int n = x.size() / D, m = K.size() / D;
    Vec Q = apply(a.q, a.bq, x.data(), n), z(n * D), p(m);
    for (int r = 0; r < n; r++) for (int h = 0; h < HEADS; h++) {
        const float * q = &Q[r * D + h * HD];
        float top = -1e9f, sum = 0;
        for (int j = 0; j < m; j++) {
            float s = 0;
            const float * k = &K[j * D + h * HD];
            for (int i = 0; i < HD; i++) s += q[i] * k[i];
            top = std::max(top, p[j] = s / std::sqrt((float) HD));
        }
        for (int j = 0; j < m; j++) sum += p[j] = std::exp(p[j] - top);
        for (int j = 0; j < m; j++) for (int i = 0; i < HD; i++) z[r * D + h * HD + i] += p[j] / sum * V[j * D + h * HD + i];
    }
    add_norm(x, apply(a.o, a.bo, z.data(), n), a.ls, a.lb);
}
void feed(const Feed & f, Vec & x) {
    int n = x.size() / D;
    Vec h = apply(f.a, f.ba, x.data(), n);
    for (float & v : h) v = std::max(0.f, v);
    add_norm(x, apply(f.b, f.bb, h.data(), n), f.ls, f.lb);
}
void embed(int id, int position, float * out) {
    for (int i = 0; i < D; i++) out[i] = id < 0 ? 0 : emb[id * D + i] * emb_scale * std::sqrt((float) D);
    for (int i = 0; i < D / 2; i++) {
        float a = position * std::exp(i * -std::log(10000.f) / (D / 2 - 1));
        out[i] += std::sin(a);
        out[i + D / 2] += std::cos(a);
    }
}
struct Beam { std::vector<int> words; double sum = 0; Vec memory[DEC]; double score() const { return sum / (words.size() + 1); } };
}

// Takes ownership of `data`, which must stay where it is.
int mt_open(const char * data, int size) {
    file = data;
    const uint64_t * head = (const uint64_t *) data;
    uint64_t n = head[1];
    const uint64_t * info = head + 2;
    const char * at = (const char *) (info + 4 * n);
    std::vector<std::string> names;
    for (uint64_t i = 0; i < n; i++) { names.push_back(std::string(at)); at += info[4 * i]; }
    std::vector<Item> found(n);
    for (uint64_t i = 0; i < n; i++) {
        int d[2] = { 1, 1 }, k = info[4 * i + 2];
        memcpy(d + 2 - std::min(k, 2), at, std::min(k, 2) * 4);
        found[i] = { nullptr, d[0], d[1] };
        at += 4 * k;
    }
    uint64_t pad;
    memcpy(&pad, at, 8);
    at += 8 + pad;
    for (uint64_t i = 0; i < n; i++) { found[i].data = at; items[names[i]] = found[i]; at += info[4 * i + 3]; }
    if (at > data + size || !items.count("Wemb")) return -1;

    auto attention = [](const std::string & k) -> Attention {
        return { weights(k + "_Wq"), weights(k + "_Wk"), weights(k + "_Wv"), weights(k + "_Wo"), floats(k + "_bq"), floats(k + "_bk"),
            floats(k + "_bv"), floats(k + "_bo"), floats(k + "_Wo_ln_scale"), floats(k + "_Wo_ln_bias") };
    };
    auto feeder = [](const std::string & k) -> Feed {
        return { weights(k + "_W1"), weights(k + "_W2"), floats(k + "_b1"), floats(k + "_b2"), floats(k + "_ffn_ln_scale"), floats(k + "_ffn_ln_bias") };
    };
    for (int l = 0; l < ENC; l++) {
        std::string k = "encoder_l" + std::to_string(l + 1);
        self_[l] = attention(k + "_self");
        enc_ff[l] = feeder(k + "_ffn");
    }
    for (int l = 0; l < DEC; l++) {
        std::string k = "decoder_l" + std::to_string(l + 1);
        cross_[l] = attention(k + "_context");
        dec_ff[l] = feeder(k + "_ffn");
        k += "_rnn";
        rnn[l] = { weights(k + "_W"), weights(k + "_Wf"), floats(k + "_bf"), floats(k + "_ffn_ln_scale"), floats(k + "_ffn_ln_bias") };
    }
    emb = (const int8_t *) items.at("Wemb").data;
    emb_scale = 1 / *(const float *) (emb + VOCAB * D);
    out_scale = *floats("none_QuantMultA");
    out_bias = floats("decoder_ff_logit_out_b");
    return 0;
}

// Tries `width` wordings side by side and keeps the likeliest. Returns how many word pieces it wrote.
int mt_translate(const int * ids, int n, int * out, int room, int width) {
    if (!file || n < 1) return 0;
    Vec x((n + 1) * D);
    for (int i = 0; i <= n; i++) embed(i < n ? ids[i] : 0, i, &x[i * D]);
    for (int l = 0; l < ENC; l++) {
        Vec K = apply(self_[l].k, self_[l].bk, x.data(), n + 1), V = apply(self_[l].v, self_[l].bv, x.data(), n + 1);
        attend(self_[l], x, K, V);
        feed(enc_ff[l], x);
    }
    Vec K[DEC], V[DEC];
    for (int l = 0; l < DEC; l++) {
        K[l] = apply(cross_[l].k, cross_[l].bk, x.data(), n + 1);
        V[l] = apply(cross_[l].v, cross_[l].bv, x.data(), n + 1);
    }

    std::vector<Beam> beams(1), done;
    for (auto & m : beams[0].memory) m.assign(D, 0);
    int limit = std::min(room, 2 * n + 10);
    for (int step = 0; step < limit && !beams.empty(); step++) {
        int b = beams.size();
        Vec h(b * D);
        for (int i = 0; i < b; i++) embed(step ? beams[i].words.back() : -1, step, &h[i * D]);
        for (int l = 0; l < DEC; l++) {
            Vec f = apply(rnn[l].f, rnn[l].bf, h.data(), b), w = apply(rnn[l].w, nullptr, h.data(), b);
            for (int i = 0; i < b * D; i++) {
                float & c = beams[i / D].memory[l][i % D], g = 1 / (1 + std::exp(-f[i]));
                c = g * c + (1 - g) * w[i];
                w[i] = std::max(0.f, c);
            }
            add_norm(h, w, rnn[l].ls, rnn[l].lb);
            attend(cross_[l], h, K[l], V[l]);
            feed(dec_ff[l], h);
        }
        struct Next { int from, word; double sum; };
        std::vector<Next> next;
        std::vector<int8_t> q(D);
        Vec logits(VOCAB);
        for (int i = 0; i < b; i++) {
            squeeze(&h[i * D], D, out_scale, q.data());
            float top = -1e9f;
            for (int w = 0; w < VOCAB; w++) top = std::max(top, logits[w] = dot(q.data(), emb + w * D, D) * emb_scale / out_scale + out_bias[w]);
            double total = 0;
            for (float v : logits) if (v > top - 20) total += std::exp(v - top);
            float floor = top - 12;
            for (int w = 0; w < VOCAB; w++) if (logits[w] > floor && w != 1) next.push_back({ i, w, beams[i].sum + logits[w] - top - std::log(total) });
        }
        int keep = std::min<int>(width, next.size());
        std::partial_sort(next.begin(), next.begin() + keep, next.end(), [](const Next & a, const Next & b) { return a.sum > b.sum; });
        std::vector<Beam> live;
        for (int i = 0; i < keep; i++) {
            Beam c = beams[next[i].from];
            c.sum = next[i].sum;
            if (next[i].word == 0) { done.push_back(c); continue; }
            c.words.push_back(next[i].word);
            live.push_back(c);
        }
        beams.swap(live);
        if ((int) done.size() >= width) break;
        double best = -1e9;
        for (auto & d : done) best = std::max(best, d.score());
        if (!done.empty() && !beams.empty() && beams[0].sum / (limit + 1) < best && beams[0].score() < best) break;
    }
    if (done.empty()) done = beams;
    if (done.empty()) return 0;
    const Beam & best = *std::max_element(done.begin(), done.end(), [](const Beam & a, const Beam & b) { return a.score() < b.score(); });
    std::copy(best.words.begin(), best.words.end(), out);
    return best.words.size();
}
