// Everything that listens and thinks. Audio stays on the phone: only the models are downloaded.
import { AutoModel, AutoProcessor, AutoTokenizer, WhisperForConditionalGeneration, Tensor, env }
  from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
import { Segmenter, People, pickLanguage, pitch, clean, RATE, FRAME } from './logic.js';

env.localModelPath = new URL('./models/', import.meta.url).href;
env.allowLocalModels = true;

const MODELS = { best: 'onnx-community/whisper-small', fast: 'onnx-community/whisper-base' };
const VOICES = 'onnx-community/wespeaker-voxceleb-resnet34-LM';

let detector, whisper, processor, tokenizer, voices, voiceProcessor;
let state, context, segmenter, people, options = {};
let chain = Promise.resolve(), queue = [], working = false, checkedEarly = false;

onmessage = ({ data }) => {
  if (data.type === 'load') load(data).catch(e => postMessage({ type: 'error', text: String(e?.message || e) }));
  if (data.type === 'options') { Object.assign(options, data.options); if (segmenter) segmenter.pause = options.pause; }
  if (data.type === 'reset') reset();
  if (data.type === 'audio') chain = chain.then(() => hear(data.frame)).catch(report);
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

  detector = await AutoModel.from_pretrained('silero-vad', {
    config: { model_type: 'custom' }, dtype: 'fp32', device: 'wasm', local_files_only: true });

  const gpu = !!(await navigator.gpu?.requestAdapter().catch(() => null));
  const name = MODELS[gpu ? quality : 'fast'];        // without the graphics chip, only the small one keeps up
  [processor, tokenizer] = await Promise.all([AutoProcessor.from_pretrained(name), AutoTokenizer.from_pretrained(name)]);
  whisper = await WhisperForConditionalGeneration.from_pretrained(name, {
    device: gpu ? 'webgpu' : 'wasm', progress_callback: progress,
    dtype: gpu ? { encoder_model: 'q4', decoder_model_merged: 'q4' } : 'q8' });
  await understand(new Float32Array(RATE));            // compiles the model now, not on the first sentence

  reset();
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

function reset() {
  state = new Tensor('float32', new Float32Array(2 * 128), [2, 1, 128]);
  context = new Float32Array(64);
  segmenter = new Segmenter({ pause: options.pause });
  people = new People();
  queue = [];
  checkedEarly = false;
}

async function hear(frame) {
  // The detector wants the last 64 samples of the previous frame in front of the new one.
  const input = new Float32Array(64 + FRAME);
  input.set(context);
  input.set(frame, 64);
  context = frame.slice(-64);
  const out = await detector({
    input: new Tensor('float32', input, [1, input.length]),
    sr: new Tensor('int64', [BigInt(RATE)], []), state });
  state = out.stateN;

  const phrase = segmenter.add(frame, out.output.data[0]);
  if (phrase) {
    checkedEarly = false;
    queue.push({ audio: phrase, at: Date.now() });
    if (queue.length > 6) { queue.shift(); postMessage({ type: 'behind' }); }
    work();
  } else if (!segmenter.frames) {
    checkedEarly = false;
  } else if (!checkedEarly && segmenter.seconds > 1.3 && !working) {
    checkedEarly = true;                               // name the language before the sentence ends
    const soFar = segmenter.soFar();
    working = true;
    understand(soFar).then(u => postMessage({ type: 'hearing', language: u.language })).catch(report)
      .finally(() => { working = false; work(); });
  }
}

async function work() {
  if (working || !queue.length) return;
  working = true;
  const { audio, at } = queue.shift();
  try { await interpret(audio, at); } catch (e) { report(e); }
  working = false;
  work();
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

async function interpret(audio, at) {
  const { input_features, language, chances } = await understand(audio);
  const seconds = audio.length / RATE;
  postMessage({ type: 'hearing', language });
  if (language !== 'es') return postMessage({ type: 'ignored', language, chances });

  const [ids, person] = await Promise.all([
    whisper.generate({ inputs: input_features, language: 'es', task: 'translate',
      max_new_tokens: Math.min(200, 20 + Math.round(seconds * 9)) }),
    identify(audio, seconds)]);
  const text = clean(tokenizer.batch_decode(ids, { skip_special_tokens: true })[0]);
  if (text) postMessage({ type: 'line', text, person, hz: pitch(audio), wait: Date.now() - at, chances });
}

async function identify(audio, seconds) {
  if (!voices) return people.last;
  try {
    const out = await voices(await voiceProcessor(audio));
    const print = (out.last_hidden_state ?? out.logits ?? Object.values(out)[0]).data;
    return people.who(print, seconds);
  } catch (e) { report(e); return people.last; }
}
