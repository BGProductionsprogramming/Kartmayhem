// The translator. It takes one stretch of sound at a time from ears.js, which keeps listening meanwhile.
// Audio stays on the phone: only the models are downloaded.
import { AutoModel, AutoProcessor, AutoTokenizer, WhisperForConditionalGeneration, Tensor, env }
  from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
import { People, pickLanguage, pitch, clean, finished, RATE } from './logic.js?v=2';

env.allowLocalModels = false;

const MODELS = { best: 'onnx-community/whisper-small', fast: 'onnx-community/whisper-base' };
const VOICES = 'onnx-community/wespeaker-voxceleb-resnet34-LM';

let whisper, processor, tokenizer, voices, voiceProcessor;
let ears, people = new People(), options = {};

onmessage = ({ data, ports }) => {
  if (data.type === 'load') {
    ears = ports[0];
    ears.onmessage = ({ data: job }) => work(job);
    load(data).catch(e => postMessage({ type: 'error', text: String(e?.message || e) }));
  }
  if (data.type === 'options') Object.assign(options, data.options);
  if (data.type === 'reset') people = new People();
};

const report = e => postMessage({ type: 'problem', text: String(e?.message || e) });

async function load({ quality, options: o }) {
  options = o;
  const files = {};
  const progress = p => {
    if (p.status !== 'progress' || !p.total) return;
    files[p.name + p.file] = [p.loaded, p.total];
    const all = Object.values(files);
    postMessage({ type: 'progress', loaded: all.reduce((s, f) => s + f[0], 0), total: all.reduce((s, f) => s + f[1], 0) });
  };

  const gpu = !!(await navigator.gpu?.requestAdapter().catch(() => null));
  const name = MODELS[gpu ? quality : 'fast'];        // without the graphics chip, only the small one keeps up
  [processor, tokenizer] = await Promise.all([AutoProcessor.from_pretrained(name), AutoTokenizer.from_pretrained(name)]);
  whisper = await WhisperForConditionalGeneration.from_pretrained(name, {
    device: gpu ? 'webgpu' : 'wasm', progress_callback: progress,
    dtype: gpu ? { encoder_model: 'q4', decoder_model_merged: 'q4' } : 'q8' });
  await understand(new Float32Array(RATE));            // compiles the model now, not on the first sentence

  postMessage({ type: 'ready', gpu, name });

  // Telling people apart is a bonus: translation works without it.
  try {
    voiceProcessor = await AutoProcessor.from_pretrained(VOICES);
    voices = await AutoModel.from_pretrained(VOICES, { device: 'wasm', dtype: 'fp32' });
    postMessage({ type: 'voices' });
  } catch (e) {
    voices = null;
    postMessage({ type: 'novoices', text: String(e?.message || e) });
  }
}

/** Always answers, even after an error, so the ears can send the next stretch. */
async function work({ kind, audio, session, at }) {
  let used = 0;
  try { used = await interpret(kind, audio, session, at); } catch (e) { report(e); }
  ears.postMessage({ session, used });
}

/** Runs the listening half of Whisper once and reads off which language it thinks it heard. */
async function understand(audio) {
  const { input_features } = await processor(audio);
  const start = new Tensor('int64', [BigInt(whisper.generation_config.decoder_start_token_id)], [1, 1]);
  const out = await whisper({ input_features, decoder_input_ids: start });
  const scores = out.logits.data, ids = whisper.generation_config.lang_to_id;
  const all = Object.values(ids).map(id => Number(scores[id]));
  const top = Math.max(...all), sum = all.reduce((s, x) => s + Math.exp(x - top), 0);
  const chance = code => Math.exp(Number(scores[ids[`<|${code}|>`]]) - top) / sum;
  const chances = { es: chance('es'), en: chance('en') };
  return { input_features, chances, language: pickLanguage(chances, options.bias) };
}

/** Translates what it can and returns how many seconds of the sound are dealt with. */
async function interpret(kind, audio, session, at) {
  const { input_features, language, chances } = await understand(audio);
  const seconds = audio.length / RATE;
  if (language !== 'other' || kind === 'final') postMessage({ type: 'hearing', language, session });
  if (kind === 'peek') return 0;
  if (language !== 'es') {
    if (kind === 'final') postMessage({ type: 'ignored', language, chances, session });
    // Let go of English, but keep the end in case someone is just starting in Spanish.
    return language === 'en' ? Math.max(0, seconds - 1.5) : 0;
  }

  const draft = kind === 'draft';
  const ids = await whisper.generate({ inputs: input_features, language: 'es', task: 'translate',
    return_timestamps: draft, max_new_tokens: Math.min(200, 24 + Math.round(seconds * 9)) });
  let text, used = seconds;
  if (draft) {
    const { no_timestamps_token_id: none, eos_token_id: end } = whisper.generation_config;
    const spoken = Array.from(ids.data, Number).filter(id => id < end || id > none);
    ({ text, used } = finished(spoken, none + 1, x => tokenizer.decode(x, { skip_special_tokens: true }), seconds));
    if (!used) return 0;                               // no whole sentence yet, so keep listening
  } else {
    text = tokenizer.batch_decode(ids, { skip_special_tokens: true })[0];
  }
  text = clean(text);
  if (text) {
    const own = audio.subarray(0, Math.round(used * RATE));
    const person = await identify(own, used);
    postMessage({ type: 'line', kind, text, person, hz: pitch(own), used, wait: Date.now() - at, chances, session });
  }
  return used;
}

async function identify(audio, seconds) {
  if (!voices) return people.last;
  try {
    const out = await voices(await voiceProcessor(audio));
    const print = (out.last_hidden_state ?? out.logits ?? Object.values(out)[0]).data;
    return people.who(print, seconds);
  } catch (e) { report(e); return people.last; }
}
