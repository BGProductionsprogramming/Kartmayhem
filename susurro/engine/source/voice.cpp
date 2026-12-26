// Voice prints for telling people apart: the Resemblyzer speaker encoder (Apache 2.0),
// a three-layer LSTM over 40 mel bands, rewritten without any framework.
#include <algorithm>
#include <cmath>
#include <cstring>
#include <vector>

namespace {
const int MEL = 40, BINS = 201, FFT = 400, HOP = 160, H = 256, WINDOW = 160;
struct Matrix { int rows, cols; std::vector<float> w; };
struct Layer { Matrix in, back; std::vector<float> bias; };
std::vector<float> mel, hann, cosine, sine;
Layer layers[3];
Matrix out;
std::vector<float> out_bias;

const char * at;
void floats(std::vector<float> & v, int n) { v.resize(n); memcpy(v.data(), at, n * 4); at += n * 4; }
void matrix(Matrix & m, int rows, int cols) {
    std::vector<float> scale;
    floats(scale, rows);
    m = { rows, cols, std::vector<float>(rows * cols) };
    for (int i = 0; i < rows * cols; i++) m.w[i] = scale[i / cols] * (signed char) at[i];
    at += rows * cols;
}
inline float dot(const float * a, const float * b, int n) {
    float s[8] = {0};
    for (int i = 0; i < n; i += 8) for (int k = 0; k < 8; k++) s[k] += a[i + k] * b[i + k];
    return s[0] + s[1] + s[2] + s[3] + s[4] + s[5] + s[6] + s[7];
}
void print_of(const float * frames, int n, float * sum) {      // frames: n x MEL
    std::vector<float> seq(frames, frames + n * MEL);
    int width = MEL;
    for (auto & l : layers) {
        std::vector<float> next(n * H), h(H, 0.f), c(H, 0.f);
        for (int t = 0; t < n; t++) {
            float g[4 * H];
            for (int r = 0; r < 4 * H; r++)
                g[r] = l.bias[r] + dot(&l.in.w[r * width], &seq[t * width], width) + dot(&l.back.w[r * H], h.data(), H);
            for (int i = 0; i < H; i++) {
                auto sig = [](float x) { return 1 / (1 + std::exp(-x)); };
                c[i] = sig(g[H + i]) * c[i] + sig(g[i]) * std::tanh(g[2 * H + i]);
                h[i] = sig(g[3 * H + i]) * std::tanh(c[i]);
            }
            std::copy(h.begin(), h.end(), next.begin() + t * H);
        }
        seq.swap(next);
        width = H;
    }
    float e[H], norm = 1e-9f;
    for (int i = 0; i < H; i++) {
        e[i] = std::max(0.f, out_bias[i] + dot(&out.w[i * H], &seq[(n - 1) * H], H));
        norm += e[i] * e[i];
    }
    for (int i = 0; i < H; i++) sum[i] += e[i] / std::sqrt(norm);
}
}

void voice_open(const char * data) {
    at = data;
    floats(mel, MEL * BINS);
    for (int i = 0; i < 3; i++) {
        matrix(layers[i].in, 4 * H, i ? H : MEL);
        matrix(layers[i].back, 4 * H, H);
        floats(layers[i].bias, 4 * H);
    }
    matrix(out, H, H);
    floats(out_bias, H);
    for (int i = 0; i < FFT; i++) {
        double a = 2 * M_PI * i / FFT;
        hann.push_back(0.5 - 0.5 * std::cos(a));
        cosine.push_back(std::cos(a));
        sine.push_back(std::sin(a));
    }
}

// Writes 256 numbers that are alike for the same person. Returns seconds of voice used, 0 if too few.
float voice_print(const float * pcm, int n, float * result) {
    if (mel.empty() || n < FFT) return 0;
    double power = 0;
    for (int i = 0; i < n; i++) power += pcm[i] * pcm[i];
    float gain = std::max(1.0, std::pow(10, -30 / 20.0) / std::sqrt(power / n + 1e-12));

    int count = n / HOP + 1;
    std::vector<float> frames(count * MEL), loud(count);
    float top = 0;
    for (int t = 0; t < count; t++) {
        float x[FFT], p[BINS];
        for (int i = 0; i < FFT; i++) {
            int k = t * HOP - FFT / 2 + i;
            x[i] = k < 0 || k >= n ? 0 : pcm[k] * gain * hann[i];
            loud[t] += x[i] * x[i];
        }
        top = std::max(top, loud[t]);
        for (int b = 0; b < BINS; b++) {
            float re = 0, im = 0;
            for (int i = 0, a = 0; i < FFT; i++) { re += x[i] * cosine[a]; im += x[i] * sine[a]; a += b; if (a >= FFT) a -= FFT; }
            p[b] = re * re + im * im;
        }
        for (int m = 0; m < MEL; m++) for (int b = 0; b < BINS; b++) frames[t * MEL + m] += mel[m * BINS + b] * p[b];
    }
    // Leave out the gaps between words.
    int kept = 0;
    for (int t = 0; t < count; t++) {
        bool voice = false;
        for (int k = std::max(0, t - 6); k <= std::min(count - 1, t + 6); k++) voice |= loud[k] > top * 0.002f;
        if (voice) { std::memmove(&frames[kept * MEL], &frames[t * MEL], MEL * 4); kept++; }
    }
    if (kept < 40) return 0;
    std::fill(result, result + H, 0.f);
    if (kept <= WINDOW) print_of(frames.data(), kept, result);
    else for (int s = 0, last = std::min(kept, 640) - WINDOW; ; s = std::min(s + WINDOW / 2, last)) {
        print_of(&frames[s * MEL], WINDOW, result);
        if (s == last) break;
    }
    float norm = 1e-9f;
    for (int i = 0; i < H; i++) norm += result[i] * result[i];
    for (int i = 0; i < H; i++) result[i] /= std::sqrt(norm);
    return kept * HOP / 16000.f;
}
