// The small surface that translate.js calls. Built from whisper.cpp (MIT).
#include "whisper.h"
#include <emscripten.h>
#include <algorithm>
#include <cmath>
#include <string>
#include <vector>

int susurro_encode(struct whisper_context * ctx, int audio_ctx, int n_threads);
void susurro_loudness(struct whisper_context * ctx, const float * pcm, int n);

// The model is read straight from the phone's storage in small pieces, never held twice in memory.
EM_JS(int, read_model, (void * out, int size), { return Module.readModel(out, size); });

static whisper_context * ctx = nullptr;
static float chance_es, chance_en;
static std::string text;

void voice_open(const char * data);
float voice_print(const float * pcm, int n, float * result);

int mt_open(const char * data, int size);
int mt_translate(const int * ids, int n, int * out, int room, int width);

static whisper_vad_context * vad = nullptr;

static whisper_model_loader loader_for(bool & eof) {
    whisper_model_loader loader = {};
    loader.context = &eof;
    loader.read = [](void * c, void * out, size_t size) -> size_t {
        size_t n = (size_t) read_model(out, (int) size);
        if (n < size) *(bool *) c = true;
        return n;
    };
    loader.eof = [](void * c) { return *(bool *) c; };
    loader.close = [](void *) {};
    whisper_log_set([](ggml_log_level, const char *, void *) {}, nullptr);
    return loader;
}

extern "C" {

// For the ears: how likely it is that 512 samples hold speech.
EMSCRIPTEN_KEEPALIVE int sus_vad_open() {
    bool eof = false;
    whisper_model_loader loader = loader_for(eof);
    whisper_vad_context_params p = whisper_vad_default_context_params();
    p.n_threads = 1;
    p.use_gpu = false;
    vad = whisper_vad_init_with_params(&loader, p);
    return vad ? 0 : -1;
}
EMSCRIPTEN_KEEPALIVE float sus_vad(const float * pcm, int n) {
    if (!whisper_vad_detect_speech_no_reset(vad, pcm, n)) return 0;
    int count = whisper_vad_n_probs(vad);
    return count ? whisper_vad_probs(vad)[count - 1] : 0;
}
EMSCRIPTEN_KEEPALIVE void sus_vad_reset() { whisper_vad_reset_state(vad); }

EMSCRIPTEN_KEEPALIVE int sus_mt_open(const char * data, int size) { return mt_open(data, size); }
EMSCRIPTEN_KEEPALIVE int sus_mt(const int * ids, int n, int * out, int room, int width) { return mt_translate(ids, n, out, room, width); }

EMSCRIPTEN_KEEPALIVE void sus_voice_open(const char * data) { voice_open(data); }
EMSCRIPTEN_KEEPALIVE float sus_voice(const float * pcm, int n, float * out) { return voice_print(pcm, n, out); }

EMSCRIPTEN_KEEPALIVE int sus_open() {
    bool eof = false;
    whisper_model_loader loader = loader_for(eof);
    whisper_context_params p = whisper_context_default_params();
    p.use_gpu = false;
    p.flash_attn = false;
    ctx = whisper_init_with_params(&loader, p);
    return ctx ? 0 : -1;
}

// Hears the sound once and says how likely Spanish and English are.
EMSCRIPTEN_KEEPALIVE int sus_listen(const float * pcm, int n, int threads) {
    if (whisper_pcm_to_mel(ctx, pcm, n, threads)) return -1;
    susurro_loudness(ctx, pcm, n);
    int need = (int) std::ceil(n / 320.0) + 64;
    int audio_ctx = std::min(1500, std::max(256, (need + 63) / 64 * 64));
    if (susurro_encode(ctx, audio_ctx, threads)) return -2;
    whisper_token start = whisper_token_sot(ctx);
    if (whisper_decode(ctx, &start, 1, 0, threads)) return -3;
    const float * logits = whisper_get_logits(ctx);
    double sum = 0, top = -1e9;
    for (int i = 0; i <= whisper_lang_max_id(); i++) top = std::max(top, (double) logits[whisper_token_lang(ctx, i)]);
    for (int i = 0; i <= whisper_lang_max_id(); i++) sum += std::exp(logits[whisper_token_lang(ctx, i)] - top);
    chance_es = std::exp(logits[whisper_token_lang(ctx, whisper_lang_id("es"))] - top) / sum;
    chance_en = std::exp(logits[whisper_token_lang(ctx, whisper_lang_id("en"))] - top) / sum;
    return audio_ctx;
}
EMSCRIPTEN_KEEPALIVE float sus_es() { return chance_es; }
EMSCRIPTEN_KEEPALIVE float sus_en() { return chance_en; }

// Writes down what sus_listen heard, in Spanish. One line per word: when it ends in seconds, a tab,
// how sure it is (0 to 1), a tab, the word with its spacing and punctuation.
EMSCRIPTEN_KEEPALIVE const char * sus_write(int audio_ctx, int max_tokens, int threads) {
    whisper_full_params p = whisper_full_default_params(WHISPER_SAMPLING_GREEDY);
    p.greedy.best_of = 1;
    p.temperature_inc = 0;          // no retries: a late answer is worse than a plain one
    p.n_threads = threads;
    p.translate = false;
    p.language = "es";
    p.no_context = true;
    p.single_segment = false;
    p.token_timestamps = true;
    // An example of the style wanted: full punctuation, which is how sentence ends are found.
    p.initial_prompt = "Hola, ¿cómo estás? Bien, gracias. ¿Y tú?";
    p.max_tokens = max_tokens;
    p.audio_ctx = audio_ctx;
    p.suppress_nst = false;
    p.print_progress = p.print_realtime = p.print_timestamps = p.print_special = false;
    text.clear();
    if (whisper_full(ctx, p, nullptr, 0) != 0) return text.c_str();
    std::string word;
    double end = 0, sum = 0;
    int n = 0;
    auto flush = [&]() {
        if (n) text += std::to_string(end) + "\t" + std::to_string(std::exp(sum / n)) + "\t" + word + "\n";
        word.clear();
        sum = n = 0;
    };
    for (int i = 0; i < whisper_full_n_segments(ctx); i++) {
        if (whisper_full_get_segment_no_speech_prob(ctx, i) > 0.8f) continue;
        for (int t = 0; t < whisper_full_n_tokens(ctx, i); t++) {
            whisper_token_data d = whisper_full_get_token_data(ctx, i, t);
            if (d.id >= whisper_token_eot(ctx)) continue;
            std::string piece = whisper_full_get_token_text(ctx, i, t);
            if (!piece.empty() && piece[0] == ' ') flush();
            word += piece;
            end = std::min(d.t1, whisper_full_get_segment_t1(ctx, i)) / 100.0;
            sum += std::log(d.p + 1e-6);
            n++;
        }
        flush();
    }
    return text.c_str();
}
}
