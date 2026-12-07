// Synthesized sounds only (WebAudio, no audio files, no network): a kick
// thump, a referee whistle, a crowd cheer made of filtered noise, and a soft
// click. Everything is guarded: if audio is unavailable the game stays silent.
export function createAudio() {
  let ctx = null;
  let master = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function resume() {
    const c = ensure();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
  }

  function kick(power) {
    const c = ensure();
    if (!c) return;
    resume();
    const t = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160 + 90 * power, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.12);
    gain.gain.setValueAtTime(0.7, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  function whistle(blasts) {
    const c = ensure();
    if (!c) return;
    resume();
    const t0 = c.currentTime;
    for (let i = 0; i < blasts; i += 1) {
      const t = t0 + i * 0.45;
      const osc = c.createOscillator();
      const gain = c.createGain();
      const lfo = c.createOscillator();
      const lfoGain = c.createGain();
      osc.type = 'square';
      osc.frequency.value = 2350;
      lfo.frequency.value = 28;
      lfoGain.gain.value = 120;
      lfo.connect(lfoGain).connect(osc.frequency);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.16, t + 0.03);
      gain.gain.setValueAtTime(0.16, t + 0.3);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      osc.connect(gain).connect(master);
      osc.start(t);
      osc.stop(t + 0.4);
      lfo.start(t);
      lfo.stop(t + 0.4);
    }
  }

  function cheer(seconds) {
    const c = ensure();
    if (!c) return;
    resume();
    const t = c.currentTime;
    const length = Math.floor(c.sampleRate * seconds);
    const buffer = c.createBuffer(1, length, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      const fade = Math.min(1, i / (c.sampleRate * 0.15)) * (1 - i / length);
      data[i] = (Math.random() * 2 - 1) * 0.5 * fade;
    }
    const source = c.createBufferSource();
    source.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.6;
    const gain = c.createGain();
    gain.gain.value = 0.9;
    source.connect(filter).connect(gain).connect(master);
    source.start(t);
  }

  function click() {
    const c = ensure();
    if (!c) return;
    resume();
    const t = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'triangle';
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  return { kick, whistle, cheer, click, resume };
}
