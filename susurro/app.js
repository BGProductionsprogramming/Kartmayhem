import { rankVoices, Cast } from './logic.js';
import { Gemini, checkKey } from './gemini.js';

const $ = id => document.getElementById(id);
const COLORS = ['#ff90a5', '#79d5df', '#fbcd6c', '#c0adff', '#9fe194', '#ffac6c', '#f3a6e8', '#a9c4ff'];

// ---- Saved settings
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('susurro.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('susurro.' + k, JSON.stringify(v)); } catch { /* private browsing */ } }
};
const set = {
  pause: store.get('pause', 0.6), quality: store.get('model2', 'best'), bias: store.get('bias', 0),
  through: store.get('through', false), volume: store.get('volume', 1), route: store.get('route', ''), key: store.get('gkey', ''), mode: store.get('mode', 'phone'), speed: store.get('speed', 1.1)
};
const save = (k, v) => { set[k] = v; store.set(k === 'quality' ? 'model2' : k === 'key' ? 'gkey' : k, v); };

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

let online, who;
let worker, ears, english, session = 0, ready = false, on = false, starting = false;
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
    worker?.terminate(); ears?.terminate(); english?.terminate();
    busy(true);
    $('bar').hidden = false;
    status('Getting ready');
    // Three workers, side by side: one always listens, one writes down the next sentence in Spanish,
    // and one turns the sentence before it into English.
    worker = new Worker('translate.js', { type: 'module' });
    ears = new Worker('ears.js', { type: 'module' });
    english = new Worker('english.js', { type: 'module' });
    const waiting = new Set([worker, ears, english]);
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
      worker?.terminate(); ears?.terminate(); english?.terminate(); worker = ears = english = null;
      reject(new Error(text));
    };
    ears.onmessage = ({ data: d }) => {
      if (d.type === 'ready') loaded(ears);
      if (d.type === 'error') fail(d.text);
      if (d.type === 'behind') tell('Falling behind, so a sentence was skipped. Try Faster in Settings.');
      if (d.type === 'problem') console.warn(d.text);
    };
    english.onmessage = ({ data: d }) => {
      if (d.type === 'ready') loaded(english);
      if (d.type === 'error') fail(d.text);
      if (d.type === 'problem') console.warn(d.text);
      if (!on || d.session !== session) return;
      if (d.type === 'line') {
        hear('es');
        if (d.hz) pitchOf[d.person] ??= d.hz;
        line(d.text, d.person, d.spanish);
        say(d.text, d.person);
      }
    };
    ears.onerror = worker.onerror = english.onerror = e => ready ? tell(e.message || 'Something went wrong in the background.') : fail(e.message || 'The translator couldn’t load. Check your connection and try again.');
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
          worker.terminate(); ears.terminate(); english.terminate(); worker = ears = english = null;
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
    };
    const link = new MessageChannel(), next = new MessageChannel();     // each hands its work straight to the next
    worker.postMessage({ type: 'load', quality: set.quality, options: { bias: set.bias } }, [link.port1, next.port1]);
    english.postMessage({ type: 'load' }, [next.port2]);
    ears.postMessage({ type: 'load', pause: set.pause }, [link.port2]);
  });
}

// ---- Google's free Gemini models, over the internet
async function goOnline() {
  status('Connecting');
  who?.terminate();
  who = new Worker('who.js', { type: 'module' });
  await new Promise((ok, no) => {
    who.onmessage = ({ data: d }) => {
      if (d.type === 'ready') ok();
      if (d.type === 'error') no(new Error(d.text));
      if (d.type === 'chunk' && on && !checking) online?.add(d);
    };
    who.onerror = () => no(new Error('Susurro couldn’t load. Check your connection and try again.'));
    who.postMessage({ type: 'load' });
  });
  const mine = online = new Gemini({ key: set.key, on: {
    line: d => { if (!on || online !== mine) return; tell(''); hear('es'); if (d.hz) pitchOf[d.person] ??= d.hz; about.took = d.took; line(d.text, d.person, d.spanish); say(d.text, d.person); },
    hearing: l => { if (on && online === mine) hear(l); },
    problem: t => { if (on) tell(t); },
    stopped: t => { if (online === mine) { stop(); tell(t); } },
    used: count
  } });
}
/** Counts today's free requests. Google's day starts at midnight Pacific time. */
function count() {
  const day = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' }), u = store.get('used', {});
  const n = u.day === day ? u.n + 1 : 1;
  store.set('used', { day, n });
  about.used = n;
}
function goOffline() { online?.stop(); online = null; who?.terminate(); who = null; }

// ---- Voices
const speech = window.speechSynthesis;
const live = new Set();                    // Safari drops utterances that nothing refers to
function findVoices() {
  voices = rankVoices(speech?.getVoices() ?? []);
  $('voiceCount').textContent = `${voices.length} English voices found on this phone.`;
}
speech?.addEventListener?.('voiceschanged', findVoices);

// With the "taking turns" setup the microphone rests while the voice plays.
let turn = null;
const toSay = [];
function say(text, person) {
  if (!on || !route().turns) return void speakNow(text, person);
  toSay.push([text, person]);
  turn ??= takeTurn().finally(() => { turn = null; });
}
async function takeTurn() {
  closeMic();
  setSession('playback');
  await wait(200);
  while (toSay.length && on) await speakNow(...toSay.shift());
  toSay.length = 0;
  if (!on || checking) return;
  try { await openMic(); mix(); } catch (e) { stop(); tell(explain(e)); }
}

/** Speaks, and settles when the line is over. */
function speakNow(text, person) {
  if (!speech) return Promise.resolve();
  if (!voices.length) findVoices();
  const v = cast.voice(person, voices, pitchOf[person]);
  const u = new SpeechSynthesisUtterance(text);
  if (v.voice) u.voice = v.voice;
  u.lang = v.lang || 'en-US';
  u.pitch = v.pitch;
  u.rate = Math.min(1.6, set.speed * (1 + 0.08 * Math.min(live.size, 4)));   // hurry a little when lines pile up
  let over = false, finish;
  const ended = new Promise(r => { finish = r; });
  const done = () => { if (over) return; over = true; clearTimeout(guard); live.delete(u); speaking = live.size; mix(); finish(); };
  const guard = setTimeout(done, 5000 * (live.size + 1) + text.length * 150);   // in case the phone never says it finished
  u.onend = u.onerror = done;
  live.add(u);
  speaking = live.size;
  mix();
  speech.speak(u);
  return ended;
}

// ---- Sound in and out
function mix() {
  if (!gain) return;
  const open = on && !checking && /^(iphone|auto|kick)$/.test(set.route) && set.through && hearing !== 'es' && !speaking;
  gain.gain.setTargetAtTime(open ? set.volume : 0, audio.currentTime, 0.04);
}

// Safari gives a page no way to choose AirPods for output. Where the voice comes out follows from how
// the microphone was opened, and that differs between iPhones and iOS versions. So the sound check
// tries these in turn, best listening first, and keeps the first one the person hears in their AirPods.
const HEADSET = /airpod|headphone|headset|beats|buds|hands-?free|bluetooth|earpods/i;
const PLAIN = { echoCancellation: false, noiseSuppression: false, autoGainControl: true };   // voice filters would remove everyone but the wearer
const ROUTES = {
  iphone: { name: 'iPhone microphone', type: 'play-and-record', mic: PLAIN, pick: d => /iphone|ipad|built-?in/i.test(d.label) },
  auto: { name: 'iPhone decides', type: 'auto', mic: PLAIN },
  kick: { name: 'iPhone decides, switched late', type: 'auto', mic: PLAIN, after: 'play-and-record' },
  airpods: { name: 'AirPods microphone', type: 'play-and-record', mic: PLAIN, pick: d => HEADSET.test(d.label) },
  call: { name: 'Like a video call', type: 'auto', mic: { echoCancellation: true } },
  turns: { name: 'Taking turns', type: 'play-and-record', mic: PLAIN, turns: true }
};
const route = () => ROUTES[set.route] || ROUTES.iphone;
const setSession = type => { if (navigator.audioSession) navigator.audioSession.type = type; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const inputs = async () => (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.deviceId);

async function openMic(r = route()) {
  setSession(r.type);
  await audio.resume();
  let choice = r.pick && (await inputs()).find(r.pick);
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: choice ? { ...r.mic, deviceId: { exact: choice.deviceId } } : r.mic });
  } catch (e) {
    if (!choice || e.name === 'NotAllowedError') throw e;
    stream = await navigator.mediaDevices.getUserMedia({ audio: r.mic });
  }
  if (r.after) setSession(r.after);
  await audio.resume();

  source = audio.createMediaStreamSource(stream);
  gain = audio.createGain();
  gain.gain.value = 0;
  source.connect(gain).connect(audio.destination);
  capture = new AudioWorkletNode(audio, 'capture', { numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' });
  capture.port.onmessage = ({ data }) => { if (on && !checking) (online ? who : ears)?.postMessage({ type: 'audio', frame: data }, [data.buffer]); };
  source.connect(capture);
  stream.getAudioTracks()[0].onended = () => { if (on) recover(); };

  about.mic = stream.getAudioTracks()[0].label || 'Microphone';
  about.seen = (await inputs()).map(d => d.label || 'Microphone');
  showSound();
}
function showSound() {
  $('using').textContent = set.route ? `Sound setup: ${route().name}. Listening with: ${about.mic}.` : 'Not checked yet.';
  $('details').textContent = `Translator: ${set.mode === 'online' ? `online, Google took ${about.took ? (about.took / 1000).toFixed(1) + ' s on the last chunk' : 'no time yet'}, ${about.used || 0} free requests used today` : about.engine}. Microphones: ${about.seen.join(', ') || 'none yet'}. Sound setup: ${set.route || 'none'}.`;
}

// ---- Sound check
let checking = false, answer;
async function soundCheck() {
  if (!on || checking) return;
  checking = true;
  $('settings').close();
  const before = set.route;
  let found = '';
  $('check').showModal();
  try {
    const all = Object.keys(ROUTES).filter(k => k !== 'airpods' || about.seen.some(l => HEADSET.test(l)));
    for (const [i, k] of all.entries()) {
      const r = ROUTES[k];
      $('checkStep').textContent = `Try ${i + 1} of ${all.length}`;
      const reply = new Promise(ok => { answer = ok; });
      closeMic();
      await wait(250);
      if (r.turns) setSession('playback'); else await openMic(r);
      await wait(500);
      speakNow('Can you hear me in your AirPods?', 0);
      let said = await reply;
      while (said === 'again') { const next = new Promise(ok => { answer = ok; }); speech.cancel(); live.clear(); speakNow('Can you hear me in your AirPods?', 0); said = await next; }
      speech.cancel(); live.clear(); speaking = 0;
      if (said === 'yes') { found = k; break; }
      if (said === 'stop') break;
    }
  } catch (e) { console.warn(e); }
  if ($('check').open) $('check').close();
  save('route', found || before);
  checking = false;
  await recover();
  if (found === 'turns') tell('Your iPhone only plays to AirPods while the microphone is off, so Susurro will stop listening for a moment each time it speaks.');
  else if (found) tell('');
  else tell('The voice didn’t reach your AirPods. Check that they’re picked in Control Center, then run the sound check in Settings again.');
  showSound();
}
for (const [id, a] of [['checkYes', 'yes'], ['checkNo', 'no'], ['checkAgain', 'again'], ['checkStop', 'stop']]) $(id).onclick = () => answer?.(a);
$('check').addEventListener('cancel', e => { e.preventDefault(); answer?.('stop'); });

function closeMic() {
  stream?.getTracks().forEach(t => { t.onended = null; t.stop(); });
  source?.disconnect(); gain?.disconnect(); capture?.disconnect();
  stream = source = gain = capture = null;
}
let recovering = false;
async function recover() {
  if (recovering || checking || turn) return;
  recovering = true;
  try { closeMic(); await openMic(); mix(); }
  catch (e) { stop(); tell(explain(e)); }
  finally { recovering = false; }
}

async function start() {
  if (on || starting) return;
  starting = true; tell(''); show();
  // Safari only allows sound that starts with a tap, so all of this has to begin right here.
  setSession('play-and-record');
  audio ??= new AudioContext({ latencyHint: 'interactive' });
  audio.resume();
  if (speech) { speech.cancel(); const hush = new SpeechSynthesisUtterance(' '); hush.volume = 0; speech.speak(hush); }
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser can’t use the microphone. Open Susurro in Safari.');
    // Ask for the microphone while the tap still counts, let go of it, then load.
    const net = set.mode === 'online';
    if (net && !set.key) throw new Error('Add your free Google key in Settings first.');
    if (net || !ready) (await navigator.mediaDevices.getUserMedia({ audio: true })).getTracks().forEach(t => t.stop());
    if (!audio.susurro) { await audio.audioWorklet.addModule('capture.js'); audio.susurro = true; }
    if (net) await goOnline();
    else {
      await load();
      session++;
      worker.postMessage({ type: 'reset' });
      ears.postMessage({ type: 'reset', session });
    }
    cast = new Cast(); pitchOf = {};
    findVoices();
    await openMic();
    on = true; hearing = 'other';
    busy(!net);
    keepAwake();
  } catch (e) {
    closeMic(); goOffline();
    status('Stopped');
    tell(explain(e));
  }
  starting = false; show(); mix();
  if (on && !set.route) soundCheck();                  // once, the first time
}
function stop() {
  on = false;
  busy(false);
  goOffline();
  closeMic();
  speech?.cancel(); live.clear(); speaking = 0;
  lock?.release().catch(() => {}); lock = null;
  toSay.length = 0;
  setSession('auto');
  show(); status('Paused');
}
const explain = e => e.name === 'NotAllowedError'
  ? 'Susurro needs the microphone. Close and reopen it, then tap Allow. If it doesn’t ask, check Safari’s microphone setting for this site.'
  : e.message || 'Something went wrong. Try again.';

async function keepAwake() { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* the screen may dim */ } }
addEventListener('pagehide', () => busy(false));
document.addEventListener('visibilitychange', async () => {
  if ((on || starting) && set.mode !== 'online') busy(!document.hidden);          // being closed in the background is normal
  if (document.hidden || !on) return;
  keepAwake();
  await audio.resume().catch(() => {});
  const track = stream?.getAudioTracks()[0];
  if (turn || checking) return;
  if (!track || track.readyState === 'ended' || track.muted) recover();
});

// AirPods put in or taken out while listening
navigator.mediaDevices?.addEventListener?.('devicechange', async () => {
  if (!on || recovering || checking || turn) return;
  const now = (await inputs()).map(d => d.label || 'Microphone');
  if (now.join() !== about.seen.join()) recover();
});

// ---- Buttons and settings
$('find').onclick = async () => {
  if (!on) { $('settings').close(); save('route', ''); await start(); return; }      // starting without a setup runs the check
  soundCheck();
};
function showMode() {
  const net = $('mode').value === 'online';
  for (const e of document.querySelectorAll('[data-for]')) e.hidden = (e.dataset.for === 'online') !== net;
  $('keyState').textContent = set.key ? `A key ending in ${set.key.slice(-4)} is saved on this phone.` : 'No key saved yet.';
  $('forget').hidden = !set.key;
}
const restart = () => { if (on) { stop(); tell('Tap Start listening to use the new setting.'); } };
$('mode').value = set.mode;
$('mode').onchange = e => { save('mode', e.target.value); showMode(); restart(); };
$('saveKey').onclick = async () => {
  const key = $('key').value.trim();
  if (!key) return;
  $('keyState').textContent = 'Checking…';
  const bad = await checkKey(key);
  if (bad) { $('keyState').textContent = bad; return; }
  save('key', key);
  $('key').value = '';
  showMode();
  restart();
};
$('forget').onclick = () => { save('key', ''); showMode(); restart(); };
$('go').onclick = () => on ? stop() : start();
$('open').onclick = () => { findVoices(); showSound(); showMode(); $('through').checked = !!set.through; $('volumeRow').hidden = !set.through; $('settings').showModal(); };
for (const id of ['pause', 'quality', 'bias', 'volume', 'speed']) $(id).value = set[id];
$('pause').onchange = e => { save('pause', +e.target.value); ears?.postMessage({ type: 'pause', pause: set.pause }); };
$('bias').onchange = e => { save('bias', +e.target.value); worker?.postMessage({ type: 'options', options: { bias: set.bias } }); };
$('speed').onchange = e => save('speed', +e.target.value);
$('volume').oninput = e => { save('volume', +e.target.value); mix(); };
$('through').onchange = e => { save('through', e.target.checked); $('volumeRow').hidden = !e.target.checked; mix(); };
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
