// The ears: this worker does nothing but listen, on its own processor core, so translating never
// makes it miss a word. It hands stretches of sound to worker.js as fast as that one can take them.
import { AutoModel, Tensor, env }
  from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
import { Listener, RATE, FRAME } from './logic.js?v=2';

env.localModelPath = new URL('./models/', import.meta.url).href;
env.allowLocalModels = true;

let detector, translator, listener, state, context, dropped = 0, session = 0, pause = 0.6;
let chain = Promise.resolve();

onmessage = ({ data, ports }) => {
  if (data.type === 'load') {
    pause = data.pause;
    translator = ports[0];
    translator.onmessage = ({ data: d }) => {
      if (d.session !== session || !listener?.job) return;   // an answer from before a restart
      listener.done(d.used);
      offer();
    };
    AutoModel.from_pretrained('silero-vad', {
      config: { model_type: 'custom' }, dtype: 'fp32', device: 'wasm', local_files_only: true })
      .then(m => { detector = m; postMessage({ type: 'ready' }); })
      .catch(e => postMessage({ type: 'error', text: String(e?.message || e) }));
  }
  if (data.type === 'pause') { pause = data.pause; if (listener) listener.pause = pause; }
  if (data.type === 'reset') chain = chain.then(() => {
    session = data.session;
    state = new Tensor('float32', new Float32Array(2 * 128), [2, 1, 128]);
    context = new Float32Array(64);
    listener = new Listener({ pause });
    dropped = 0;
  });
  if (data.type === 'audio') chain = chain.then(() => hear(data.frame))
    .catch(e => postMessage({ type: 'problem', text: String(e?.message || e) }));
};

async function hear(frame) {
  if (!listener) return;
  // The detector wants the last 64 samples of the previous frame in front of the new one.
  const input = new Float32Array(64 + FRAME);
  input.set(context);
  input.set(frame, 64);
  context = frame.slice(-64);
  const out = await detector({
    input: new Tensor('float32', input, [1, input.length]),
    sr: new Tensor('int64', [BigInt(RATE)], []), state });
  state = out.stateN;
  listener.add(frame, out.output.data[0]);
  if (listener.dropped > dropped) { dropped = listener.dropped; postMessage({ type: 'behind' }); }
  offer();
}

function offer() {
  const job = listener.next();
  if (job) translator.postMessage({ ...job, session, at: Date.now() }, [job.audio.buffer]);
}
