// Sound. Effects are made on the spot from simple tones and noise, so there are no sound files.
// Music is yours: drop a file into assets/music/ under one of the names in MUSIC_SLOTS and it plays.
export const MUSIC_SLOTS = {
  cave: 'cave.ogg',        // looping, while exploring dungeon 1
  boss: 'boss.ogg',        // looping, from when the boss wakes
  report: 'report.ogg',    // once, on the report card
};

let ctx = null, master = null, noiseBuf = null, muted = false, music = null, musicSlot = null, have = null;
const base = new URL('../assets/music/', import.meta.url).href;

function ready() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(type, f0, f1, dur, vol, delay = 0) {
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol, f0, f1, q = 1, delay = 0, kind = 'bandpass') {
  const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true; f.type = kind; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master); s.start(t, Math.random()); s.stop(t + dur + 0.02);
}
const notes = (list, type, len, vol, gap) => list.forEach((f, i) => tone(type, f, f, len, vol, i * gap));

const SOUNDS = {
  step: () => noise(0.05, 0.05, 900, 400, 1.5),
  swing: () => noise(0.14, 0.16, 1800, 500, 1.2),
  hit: () => { tone('triangle', 190, 70, 0.11, 0.35); noise(0.07, 0.2, 1400, 500, 1); },
  weak: () => { tone('triangle', 220, 80, 0.11, 0.35); noise(0.08, 0.22, 2400, 900, 1); tone('square', 1320, 1760, 0.09, 0.07, 0.02); },
  crit: () => { tone('sawtooth', 300, 60, 0.18, 0.3); noise(0.12, 0.28, 3000, 600, 0.8); tone('square', 1760, 2640, 0.12, 0.08, 0.03); },
  hurt: () => { tone('square', 330, 140, 0.16, 0.16); noise(0.06, 0.14, 700, 300, 1); },
  squish: () => tone('sine', 420, 110, 0.2, 0.3),
  pop: () => { tone('sine', 520, 180, 0.12, 0.28); noise(0.05, 0.12, 1800, 700, 2); },
  squeak: () => { tone('sine', 3400, 4600, 0.06, 0.1); tone('sine', 4200, 3000, 0.08, 0.09, 0.07); },
  hiss: () => noise(0.25, 0.14, 5200, 2600, 3, 0, 'highpass'),
  web: () => noise(0.18, 0.2, 3000, 800, 4),
  roar: () => { tone('sawtooth', 110, 48, 0.8, 0.3); noise(0.7, 0.2, 300, 90, 0.7); },
  windup: () => tone('sine', 90, 190, 0.5, 0.2),
  slam: () => { tone('sine', 120, 32, 0.45, 0.6); noise(0.3, 0.4, 500, 60, 0.6, 0, 'lowpass'); },
  land: () => { tone('sine', 150, 55, 0.14, 0.3); noise(0.08, 0.14, 500, 150, 0.8); },
  coin: () => notes([1568, 2093], 'square', 0.07, 0.07, 0.06),
  // a purse emptied into the pot: a scatter of small bright rings, a few for a little, a long spill for a lot
  jingle: () => { for (let i = 0; i < 7; i++) { const f = 2300 + Math.random() * 2100; tone('triangle', f, f * 0.985, 0.09 + Math.random() * 0.06, 0.11, i * 0.06 + Math.random() * 0.03); tone('square', f * 1.5, f * 1.5, 0.03, 0.025, i * 0.06); } noise(0.45, 0.035, 7000, 4000, 3, 0, 'highpass'); },
  jinglebig: () => { for (let i = 0; i < 16; i++) { const f = 2100 + Math.random() * 2500; tone('triangle', f, f * 0.985, 0.09 + Math.random() * 0.07, 0.11, i * 0.055 + Math.random() * 0.03); tone('square', f * 1.5, f * 1.5, 0.03, 0.025, i * 0.055); } noise(0.95, 0.04, 7000, 3500, 3, 0, 'highpass'); notes([1047, 1319, 1568], 'triangle', 0.25, 0.07, 0.09); },
  chest: () => { noise(0.12, 0.2, 500, 250, 1); notes([523, 659, 784, 1047, 1319], 'triangle', 0.22, 0.16, 0.08); },
  heal: () => notes([784, 988, 1175, 1568], 'sine', 0.3, 0.12, 0.09),
  levelup: () => { notes([523, 659, 784, 1047, 1319, 1568], 'square', 0.16, 0.08, 0.1); notes([262, 330, 392, 523], 'triangle', 0.5, 0.12, 0.2); },
  bang: () => { noise(0.35, 0.22, 2600, 300, 0.6); tone('sine', 180, 60, 0.2, 0.2); },
  whistle: () => tone('sine', 700, 2200, 0.4, 0.05),
  crumble: () => { noise(0.7, 0.4, 700, 80, 0.5, 0, 'lowpass'); tone('sine', 90, 40, 0.5, 0.3); },
  thud: () => { tone('sine', 130, 60, 0.1, 0.25); noise(0.05, 0.1, 500, 200, 1); },
  chime: () => notes([1319, 1760, 2093, 2637], 'sine', 0.35, 0.09, 0.07),
  talk: () => tone('triangle', 520 + Math.random() * 160, 430, 0.045, 0.05),
  stamp: () => { tone('sine', 160, 50, 0.12, 0.4); noise(0.05, 0.2, 900, 300, 1); },
  bigstamp: () => { tone('sine', 110, 36, 0.3, 0.6); noise(0.12, 0.35, 700, 120, 0.7); notes([523, 784, 1047], 'triangle', 0.3, 0.12, 0.07); },
  click: () => tone('square', 880, 660, 0.04, 0.06),
  warn: () => notes([440, 370], 'square', 0.16, 0.08, 0.17),
  retreat: () => notes([523, 440, 349], 'triangle', 0.2, 0.12, 0.13),
};

export function sfx(name) {
  if (muted || !SOUNDS[name]) return;
  try { ready(); SOUNDS[name](); } catch { /* sound is never worth stopping the game for */ }
}
export function setMuted(v) { muted = v; if (music) music.muted = v; }
export function isMuted() { return muted; }

// Play one of your music files if it exists; silently does nothing if it does not.
export async function playMusic(slot) {
  if (slot === musicSlot) return;
  musicSlot = slot;
  if (music) { music.pause(); music = null; }
  if (!slot || !MUSIC_SLOTS[slot]) return;
  try {
    have ??= window.desk && window.desk.music ? await window.desk.music() : [];      // which music files exist
    if (!have.includes(MUSIC_SLOTS[slot]) || musicSlot !== slot) return;
    music = new Audio(base + MUSIC_SLOTS[slot]); music.loop = slot !== 'report'; music.volume = 0.6; music.muted = muted;
    await music.play();
  } catch { /* no file for this slot yet */ }
}
