/* Small procedural foley bank: filtered air for swings, tuned metal partials,
   damped low-frequency impacts and a layered, modulated roar. Generated locally. */
let audio = null, masterBus = null, windLoop = null, noiseBuffer = null;
function audioReady() {
  if (!audio) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio)return false;
    audio = new Audio();
    masterBus = audio.createGain();
    masterBus.gain.value = .7;
    masterBus.connect(audio.destination);
    noiseBuffer = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
    const samples = noiseBuffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < samples.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + .07 * white) / 1.035;
      samples[i] = white * .42 + last * 2.6;
    }
  }
  if (audio.state === 'suspended')audio.resume().catch (() => {});
  return true;
}
function ambient() {
  if (!audio)return;
  const active = guild.sound && !g.panel && !document.hidden;
  if (active && !windLoop) {
    const src = audio.createBufferSource(), filter = audio.createBiquadFilter(), gain = audio.createGain();
    src.buffer = noiseBuffer;
    src.loop = true;
    filter.type = 'lowpass';
    filter.frequency.value = 380;
    gain.gain.value = .038;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(masterBus);
    src.start();
    windLoop = {src, filter, gain};
  } else if (!active && windLoop) {
    const {src, filter, gain} = windLoop;
    src.stop();
    src.disconnect();
    filter.disconnect();
    gain.disconnect();
    windLoop = null;
  }
  masterBus.gain.setTargetAtTime(guild.sound && !document.hidden ? .7 : 0, audio.currentTime, .025);
}
function sound(kind) {
  if (!guild.sound || document.hidden)return;
  try {
    if (!audioReady())return;
    ambient();
    const now = audio.currentTime;
    function voice(type, f0, f1, life, volume, delay = 0, cutoff = 2400, filterType = 'lowpass') {
      const t = now + delay, src = type === 'noise' ? audio.createBufferSource() : audio.createOscillator(), filter = audio.createBiquadFilter(), gain = audio.createGain();
      filter.type = filterType;
      filter.Q.value = type === 'noise' ? .9 : .63;
      if (type === 'noise') {
        src.buffer = noiseBuffer;
        filter.frequency.setValueAtTime(f0, t);
        filter.frequency.exponentialRampToValueAtTime(f1, t + life);
      } else {
        src.type = type;
        src.frequency.setValueAtTime(f0, t);
        src.frequency.exponentialRampToValueAtTime(f1, t + life);
        filter.frequency.value = cutoff;
      }
      gain.gain.setValueAtTime(.0001, t);
      gain.gain.exponentialRampToValueAtTime(volume, t + Math.min(.024, life * .18));
      gain.gain.exponentialRampToValueAtTime(.0001, t + life);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(masterBus);
      src.start(t);
      src.stop(t + life + .01);
      src.onended = () => {
        src.disconnect();
        gain.disconnect();
        filter.disconnect();
      };
      return src;
    }
    switch (kind) {
      case 'cut' : voice('noise', 560, 3100, .23, .38, 0, 0, 'bandpass'); voice('sine', 225, 78, .14, .07); break;
      case 'hit' : voice('sine', 129, 33, .24, .43); voice('noise', 1700, 240, .135, .58); voice('triangle', 397, 141, .081, .11); break;
      case 'roar' : {
        let throat = voice('sawtooth', 85, 37, .98, .27, 0, 510), lfo = audio.createOscillator(), depth = audio.createGain();
        lfo.frequency.value = 24;
        depth.gain.value = 7;
        lfo.connect(depth);
        depth.connect(throat.frequency);
        lfo.start(now);
        lfo.stop(now + 1);
        lfo.onended = () => {
          lfo.disconnect();
          depth.disconnect();
        };
        voice('noise', 1300, 280, .93, .58, .04);
        voice('triangle', 47, 32, 1.05, .18);
        break;
      }
      case 'break' : voice('noise', 3400, 460, .28, .68); voice('sine', 113, 32, .33, .38); break;
      case 'forge' : voice('sine', 742, 728, .42, .28); voice('triangle', 1660, 1520, .18, .09); voice('noise', 3200, 370, .055, .31); break;
      case 'item' : voice('sine', 458, 472, .22, .15); voice('sine', 687, 701, .25, .1, .12); break;
      case 'evade' : voice('noise', 1300, 340, .26, .31, 0, 0, 'bandpass'); break;
      case 'step' : voice('noise', 810, 180, .063, .16); voice('sine', 74, 39, .065, .065); break;
    }
  } catch {
  /* Muted or unavailable audio must never interrupt the simulation. */
  }
}
