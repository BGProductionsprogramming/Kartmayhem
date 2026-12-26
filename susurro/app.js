import { rankVoices, Cast } from './logic.js';

const $ = id => document.getElementById(id);
const COLORS = ['#ff90a5', '#79d5df', '#fbcd6c', '#c0adff', '#9fe194', '#ffac6c', '#f3a6e8', '#a9c4ff'];

// ---- Saved settings
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('susurro.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('susurro.' + k, JSON.stringify(v)); } catch { /* private browsing */ } }
};
const set = {
  pause: store.get('pause', 0.6), quality: store.get('model2', 'best'), bias: store.get('bias', 0),
  through: store.get('through', null), volume: store.get('volume', 1), mic: store.get('mic', ''), speed: store.get('speed', 1.1)
};
const save = (k, v) => { set[k] = v; store.set(k === 'quality' ? 'model2' : k, v); };

// `busy` is set while loading or listening and cleared on every normal way out. If it's still set
// when the page opens, Safari shut the page down, so step to the lighter model and say so.
let note = '';
const busy = v => store.set('busy', v);
if (store.get('busy', false)) {
  busy(false);
  if (set.quality === 'best') {
    save('quality', 'fast');
    note = 'Safari closed Susurro last time, so it switched to the lighter translation model. You can switch back in Settings.';
  } else note = 'Safari closed Susurro last time, even with the lighter model. Closing other tabs and apps can help.';
}
try { localStorage.removeItem('susurro.loading'); caches?.delete('transformers-cache'); } catch { /* nothing left over */ }   // the old, heavy version

let worker, ears, session = 0, ready = false, on = false, starting = false;
let audio, stream, source, gain, capture, lock;
let hearing = 'other', speaking = 0, hearingTimer;
const about = { engine: 'not started', mic: 'not started', seen: [] };
let cast = new Cast(), voices = [], pitchOf = {}, casting = 0;

// ---- On screen
function status(text) { $('status').textContent = text; }
function tell(text) { $('note').textContent = text; $('note').hidden = !text; }
function show() {
  $('dot').className = !on ? '' : hearing === 'es' ? 'es' : 'on';
  $('go').textContent = on ? 'Pause' : starting ? 'Getting ready' : 'Start listening';
  $('go').classList.toggle('go', !on);
  $('go').disabled = starting;
  if (on) status(hearing === 'es' ? 'Spanish, translating' : hearing === 'en' ? 'English, ignoring' : 'Listening');
}
function hear(language) {
  hearing = language;
  clearTimeout(hearingTimer);
  hearingTimer = setTimeout(() => { hearing = 'other'; show(); mix(); }, 4000);
  show(); mix();
}
function line(text, person, spanish) {
  $('intro').hidden = true;
  const box = document.createElement('article'), who = document.createElement('button'), say = document.createElement('p');
  box.style.setProperty('--who', COLORS[person % COLORS.length]);
  who.textContent = `Person ${person + 1}`;
  who.setAttribute('aria-label', `Person ${person + 1}, change voice`);
  who.onclick = () => openCasting(person);
  say.textContent = text;
  const heard = document.createElement('small');
  heard.lang = 'es';
  heard.textContent = spanish;
  box.append(who, say, heard);
  $('lines').append(box);
  while ($('lines').children.length > 150) $('lines').firstChild.remove();
  $('main').scrollTop = $('main').scrollHeight;
}

// ---- The models, in the background
function load() {
  return new Promise((resolve, reject) => {
    if (ready) return resolve();
    worker?.terminate(); ears?.terminate();
    busy(true);
    $('bar').hidden = false;
    status('Getting ready');
    // Two workers, two processor cores: one listens the whole time while the other translates.
    worker = new Worker('translate.js', { type: 'module' });
    ears = new Worker('ears.js', { type: 'module' });
    const waiting = new Set([worker, ears]);
    const loaded = who => {
      waiting.delete(who);
      if (waiting.size) return;
      ready = true;
      busy(false);
      $('bar').hidden = true;
      navigator.storage?.persist?.();
      resolve();
    };
    const fail = text => {
      busy(false); $('bar').hidden = true;
      worker?.terminate(); ears?.terminate(); worker = ears = null;
      reject(new Error(text));
    };
    ears.onmessage = ({ data: d }) => {
      if (d.type === 'ready') loaded(ears);
      if (d.type === 'error') fail(d.text);
      if (d.type === 'behind') tell('Falling behind, so a sentence was skipped. Try Faster in Settings.');
      if (d.type === 'problem') console.warn(d.text);
    };
    ears.onerror = worker.onerror = e => ready ? tell(e.message || 'Something went wrong in the background.') : fail(e.message || 'The translator couldn’t load. Check your connection and try again.');
    worker.onmessage = ({ data: d }) => {
      if (d.type === 'progress') {
        $('bar').firstElementChild.style.width = 100 * d.loaded / d.total + '%';
        status(d.loaded < d.total - 1e6 ? `Downloading, ${Math.round(d.loaded / 1e6)} of ${Math.round(d.total / 1e6)} MB` : 'Almost ready');
      }
      if (d.type === 'ready') {
        console.info('translator', JSON.stringify(d));
        if (d.listen > 2800 && set.quality === 'best' && navigator.onLine) {
          // It would fall further and further behind, so change before anyone notices.
          save('quality', 'fast');
          $('quality').value = 'fast';
          tell('The better model is too slow on this phone, so Susurro is using the faster one.');
          worker.terminate(); ears.terminate(); worker = ears = null;
          return load().then(resolve, reject);
        }
        about.engine = `${d.quality === 'best' ? 'Better' : 'Faster'} model, ${d.threads} cores, ${(d.listen / 1000).toFixed(1)} s to hear 5 s, ${d.memory} MB`;
        loaded(worker);
      }
      if (d.type === 'error') fail(d.text);
      if (d.type === 'novoices') tell('Couldn’t load the part that tells people apart, so everyone shares one voice for now.');
      if (d.type === 'problem') console.warn(d.text);
      if (!on || d.session !== session) return;
      if (d.type === 'hearing') hear(d.language);
      if (d.type === 'line') {
        hear('es');
        if (d.hz) pitchOf[d.person] ??= d.hz;
        line(d.text, d.person, d.spanish);
        say(d.text, d.person);
      }
    };
    const link = new MessageChannel();     // sound goes straight from one to the other
    worker.postMessage({ type: 'load', quality: set.quality, options: { bias: set.bias } }, [link.port1]);
    ears.postMessage({ type: 'load', pause: set.pause }, [link.port2]);
  });
}

// ---- Voices
const speech = window.speechSynthesis;
const live = new Set();                    // Safari drops utterances that nothing refers to
function findVoices() {
  voices = rankVoices(speech?.getVoices() ?? []);
  $('voiceCount').textContent = `${voices.length} English voices found on this phone.`;
}
speech?.addEventListener?.('voiceschanged', findVoices);

function say(text, person) {
  if (!speech) return;
  if (!voices.length) findVoices();
  const v = cast.voice(person, voices, pitchOf[person]);
  const u = new SpeechSynthesisUtterance(text);
  if (v.voice) u.voice = v.voice;
  u.lang = v.lang || 'en-US';
  u.pitch = v.pitch;
  u.rate = Math.min(1.6, set.speed * (1 + 0.08 * Math.min(live.size, 4)));   // hurry a little when lines pile up
  let over = false;
  const done = () => { if (over) return; over = true; clearTimeout(guard); live.delete(u); speaking = live.size; mix(); };
  const guard = setTimeout(done, 5000 * (live.size + 1) + text.length * 150);   // in case the phone never says it finished
  u.onend = u.onerror = done;
  live.add(u);
  speaking = live.size;
  mix();
  speech.speak(u);
}

// ---- Sound in and out
function mix() {
  if (!gain) return;
  const open = on && set.through && hearing !== 'es' && !speaking;
  gain.gain.setTargetAtTime(open ? set.volume : 0, audio.currentTime, 0.04);
}

const HEADSET = /airpod|headphone|headset|beats|buds|hands-?free|bluetooth|earpods/i;

async function openMic() {
  // This must come first. Until the page is in "play and record" mode, Safari neither lists the
  // AirPods nor sends sound to them once the microphone is on.
  const session = navigator.audioSession;
  if (session) session.type = 'play-and-record';
  await audio.resume();

  // Plain sound: the phone's voice filters would remove everyone but the person holding it.
  const plain = { echoCancellation: false, noiseSuppression: false, autoGainControl: true };
  const open = id => navigator.mediaDevices.getUserMedia({ audio: id ? { ...plain, deviceId: { exact: id } } : plain });
  const list = async () => (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.deviceId);
  try {
    stream = await open(set.mic);
  } catch (e) {
    if (!set.mic || e.name === 'NotAllowedError') throw e;
    save('mic', '');                      // that microphone is gone
    stream = await open();
  }
  let devices = await list();
  const label = () => stream.getAudioTracks()[0].label;
  const headset = devices.find(d => HEADSET.test(d.label));
  if (!set.mic && headset && !HEADSET.test(label())) {
    // Choosing the AirPods' microphone is what makes the iPhone send the voice to them too.
    try {
      const better = await open(headset.deviceId);
      stream.getTracks().forEach(t => t.stop());
      stream = better;
    } catch { /* stay with the one that works */ }
  }
  if (session) { session.type = 'auto'; session.type = 'play-and-record'; }      // nudges iOS to pick the route again
  await audio.resume();

  source = audio.createMediaStreamSource(stream);
  gain = audio.createGain();
  gain.gain.value = 0;
  source.connect(gain).connect(audio.destination);
  capture = new AudioWorkletNode(audio, 'capture', { numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' });
  capture.port.onmessage = ({ data }) => { if (on) ears?.postMessage({ type: 'audio', frame: data }, [data.buffer]); };
  source.connect(capture);
  stream.getAudioTracks()[0].onended = () => { if (on) recover(); };

  devices = await list();
  about.mic = label() || 'Microphone';
  about.seen = devices.map(d => d.label || 'Microphone');
  $('mic').replaceChildren(new Option('Automatic', ''), ...devices.map(d => new Option(d.label || 'Microphone', d.deviceId)));
  $('mic').value = set.mic;
  if (set.through === null && about.seen.some(l => HEADSET.test(l))) save('through', true);
  showSound();
}
function showSound() {
  $('using').textContent = `Listening with: ${about.mic}`;
  $('found').textContent = !about.seen.length ? '' : about.seen.some(l => HEADSET.test(l)) ? 'AirPods found.'
    : 'Safari can’t see your AirPods. Put them in your ears, choose them in Control Center, then tap Find my AirPods.';
  $('details').textContent = `Translator: ${about.engine}. Microphones: ${about.seen.join(', ') || 'none yet'}.`;
}
function closeMic() {
  stream?.getTracks().forEach(t => { t.onended = null; t.stop(); });
  source?.disconnect(); gain?.disconnect(); capture?.disconnect();
  stream = source = gain = capture = null;
}
let recovering = false;
async function recover() {
  if (recovering) return;
  recovering = true;
  try { closeMic(); await openMic(); mix(); }
  catch (e) { stop(); tell(explain(e)); }
  finally { recovering = false; }
}

async function start() {
  if (on || starting) return;
  starting = true; tell(''); show();
  // Safari only allows sound that starts with a tap, so all of this has to begin right here.
  if (navigator.audioSession) navigator.audioSession.type = 'play-and-record';
  audio ??= new AudioContext({ latencyHint: 'interactive' });
  audio.resume();
  if (speech) { speech.cancel(); const hush = new SpeechSynthesisUtterance(' '); hush.volume = 0; speech.speak(hush); }
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser can’t use the microphone. Open Susurro in Safari.');
    // Ask for the microphone while the tap still counts, let go of it, then load.
    if (!ready) (await navigator.mediaDevices.getUserMedia({ audio: true })).getTracks().forEach(t => t.stop());
    if (!audio.susurro) { await audio.audioWorklet.addModule('capture.js'); audio.susurro = true; }
    await load();
    session++;
    worker.postMessage({ type: 'reset' });
    ears.postMessage({ type: 'reset', session });
    cast = new Cast(); pitchOf = {};
    findVoices();
    await openMic();
    on = true; hearing = 'other';
    busy(true);
    keepAwake();
  } catch (e) {
    closeMic();
    status('Stopped');
    tell(explain(e));
  }
  starting = false; show(); mix();
}
function stop() {
  on = false;
  busy(false);
  closeMic();
  speech?.cancel(); live.clear(); speaking = 0;
  lock?.release().catch(() => {}); lock = null;
  if (navigator.audioSession) navigator.audioSession.type = 'auto';
  show(); status('Paused');
}
const explain = e => e.name === 'NotAllowedError'
  ? 'Susurro needs the microphone. Close and reopen it, then tap Allow. If it doesn’t ask, check Safari’s microphone setting for this site.'
  : e.message || 'Something went wrong. Try again.';

async function keepAwake() { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* the screen may dim */ } }
addEventListener('pagehide', () => busy(false));
document.addEventListener('visibilitychange', async () => {
  if (on || starting) busy(!document.hidden);          // being closed in the background is normal
  if (document.hidden || !on) return;
  keepAwake();
  await audio.resume().catch(() => {});
  const track = stream?.getAudioTracks()[0];
  if (!track || track.readyState === 'ended' || track.muted) recover();
});

// AirPods put in or taken out while listening
navigator.mediaDevices?.addEventListener?.('devicechange', async () => {
  if (!on || recovering) return;
  const now = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.deviceId).map(d => d.label || 'Microphone');
  if (now.join() !== about.seen.join()) recover();
});

// ---- Buttons and settings
$('find').onclick = async () => {
  if (!on) return void ($('found').textContent = 'Tap Done, then Start listening, and try again.');
  save('mic', '');
  $('found').textContent = 'Looking…';
  await recover();
  say('Can you hear me in your AirPods?', 0);
};
$('go').onclick = () => on ? stop() : start();
$('open').onclick = () => { findVoices(); showSound(); $('through').checked = !!set.through; $('volumeRow').hidden = !set.through; $('settings').showModal(); };
for (const id of ['pause', 'quality', 'bias', 'volume', 'speed']) $(id).value = set[id];
$('pause').onchange = e => { save('pause', +e.target.value); ears?.postMessage({ type: 'pause', pause: set.pause }); };
$('bias').onchange = e => { save('bias', +e.target.value); worker?.postMessage({ type: 'options', options: { bias: set.bias } }); };
$('speed').onchange = e => save('speed', +e.target.value);
$('volume').oninput = e => { save('volume', +e.target.value); mix(); };
$('through').onchange = e => { save('through', e.target.checked); $('volumeRow').hidden = !e.target.checked; mix(); };
$('mic').onchange = e => { save('mic', e.target.value); if (on) recover().then(() => say('Can you hear me in your AirPods?', 0)); };
$('quality').onchange = e => { save('quality', e.target.value); busy(false); location.reload(); };
$('test').onclick = () => { speech?.cancel(); live.clear(); findVoices(); const c = cast; cast = new Cast(); [0, 1, 2].forEach(p => say(`This is person ${p + 1}.`, p)); cast = c; };

function openCasting(person) {
  casting = person;
  $('castTitle').textContent = `Voice for person ${person + 1}`;
  $('castVoice').replaceChildren(...voices.map(v => new Option(`${v.name} (${v.lang})`, v.id)));
  $('castVoice').value = cast.picked[person] ?? '';
  $('casting').showModal();
}
$('castVoice').onchange = e => { cast.choose(casting, e.target.value); say('This is how I’ll sound.', casting); };

findVoices();
if (note) tell(note);

// ---- Permission to use several processor cores (see sw.js). Needs one quick reload, once.
if (!self.crossOriginIsolated && navigator.serviceWorker) {
  let tried = true;
  try { tried = !!sessionStorage.getItem('cores'); sessionStorage.setItem('cores', '1'); } catch { /* go on with one core */ }
  if (!tried) {
    starting = true; show();
    const giveUp = setTimeout(() => { starting = false; show(); }, 5000);
    navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready)
      .then(() => { if (note) store.set('note', note); location.reload(); })
      .catch(() => { clearTimeout(giveUp); starting = false; show(); });
  }
}
const kept = store.get('note', '');
if (kept) { tell(kept); store.set('note', ''); }
