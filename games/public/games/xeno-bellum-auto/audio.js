(() => {
  'use strict';

  // Clip families share a voice budget so larger armies stay intelligible.
  const cue = (family, minInterval, samples, gain, rate = 1) =>
    ({family, minInterval, layers: [{samples, gain, rate}]});
  const layer = (samples, gain, rate = 1, delay = 0) => ({samples, gain, rate, delay});
  const cues = {
    melee: cue('combat', 95, ['attack_01', 'attack_03', 'attack_05'], .28),
    spine: cue('combat', 130, ['shoot_01', 'shoot_02'], .20, .94),
    wing: cue('combat', 130, ['bug_05', 'bug_12'], .23, 1.08),
    psychic: cue('combat', 240, ['teleport_01'], .22, .80),
    acid: cue('combat', 185, ['slime_03', 'slime_06'], .30),
    death: cue('death', 130, ['die_01', 'die_02', 'die_03'], .31, .96),
    'heavy-death': {family:'accent', minInterval:440, layers:[
      layer(['roar_05'], .46, .77), layer(['slime_08'], .29, .74, .08)
    ]},
    'power-acid': {family:'accent', minInterval:500, layers:[
      layer(['explosion_02'], .47, .83), layer(['slime_08'], .55, .74, .06),
      layer(['slime_03'], .25, .92, .29)
    ]},
    'power-psi': {family:'accent', minInterval:500, layers:[
      layer(['teleport_02'], .44, .94), layer(['alien_07'], .17, .72, .10)
    ]},
    'power-frenzy': {family:'accent', minInterval:500, layers:[
      layer(['roar_06'], .48, 1.04), layer(['bug_12'], .28, .91, .12)
    ]},
    hatch: {family:'menu', minInterval:110, layers:[
      layer(['slime_06'], .33, 1.28), layer(['bug_05'], .25, 1.20, .13)
    ]},
    research: {family:'menu', minInterval:120, layers:[
      layer(['terminal_07'], .25, 1.06), layer(['beep_03'], .19, 1.34, .15)
    ]},
    deploy: {family:'accent', minInterval:500, layers:[
      layer(['terminal_04'], .23, .83), layer(['roar_06'], .38, .82, .12)
    ]},
    defeat: {family:'accent', minInterval:700, layers:[
      layer(['roar_05'], .25, .70), layer(['beep_03'], .21, .90, .12),
      layer(['beep_03'], .20, .67, .40)
    ]},
    victory: {family:'accent', minInterval:700, layers:[
      layer(['terminal_07'], .25, .92), layer(['beep_03'], .23, 1.13, .14),
      layer(['beep_03'], .22, 1.42, .35)
    ]},
    ui: cue('menu', 65, ['terminal_04'], .13, 1.32)
  };
  const budgets = {combat: 5, death: 2, accent: 7, menu: 4};
  const active = new Map(Object.keys(budgets).map(family => [family, new Set()]));
  const fileRoot = new URL('assets/audio/', document.currentScript?.src || document.baseURI);
  const files = [...new Set(Object.values(cues).flatMap(c => c.layers.flatMap(l => l.samples)))];
  const samples = new Map();
  const lastCue = new Map();
  const lastTake = new WeakMap();
  let enabled = true;
  let audio, master, generation = 0;

  function load(name) {
    if (samples.has(name)) return samples.get(name);
    const result = fetch(new URL(name + '.ogg', fileRoot))
      .then(response => {
        if (!response.ok) throw new Error('Sound unavailable');
        return response.arrayBuffer();
      })
      .then(bytes => audio.decodeAudioData(bytes))
      .catch(() => {
        samples.delete(name);
        return null;
      });
    samples.set(name, result);
    return result;
  }

  function unlock() {
    if (!enabled) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    if (!audio) {
      try {
        audio = new Audio({latencyHint:'interactive'});
        master = audio.createGain();
        master.gain.value = .65;
        const limiter = audio.createDynamicsCompressor();
        limiter.threshold.value = -13;
        limiter.knee.value = 16;
        limiter.ratio.value = 7;
        limiter.attack.value = .006;
        limiter.release.value = .17;
        master.connect(limiter);
        limiter.connect(audio.destination);
        files.forEach(load);
      } catch {
        audio = null;
        return;
      }
    }
    if (audio.state === 'suspended' || audio.state === 'interrupted') {
      audio.resume().catch(() => {});
    }
  }

  function select(samples) {
    if (samples.length === 1) return samples[0];
    const previous = lastTake.get(samples);
    const choices = samples.filter(name => name !== previous);
    const next = choices[Math.floor(Math.random() * choices.length)];
    lastTake.set(samples, next);
    return next;
  }

  function voice(buffer, entry, family, pan) {
    const voices = active.get(family);
    if (voices.size >= budgets[family]) {
      if (family === 'combat' || family === 'death') return;
      const oldest = voices.values().next().value;
      oldest.stop();
      voices.delete(oldest);
    }
    const source = audio.createBufferSource();
    const gain = audio.createGain();
    const panner = audio.createStereoPanner?.();
    const variation = family === 'combat' || family === 'death' ? .055 : .017;
    const rate = entry.rate * (1 + (Math.random() * 2 - 1) * variation);
    const when = audio.currentTime + (entry.delay || 0);
    const end = when + buffer.duration / rate;
    source.buffer = buffer;
    source.playbackRate.value = rate;
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(entry.gain, Math.min(when + .004, end));
    gain.gain.setValueAtTime(entry.gain, Math.max(when + .004, end - .026));
    gain.gain.linearRampToValueAtTime(0, end);
    source.connect(gain);
    if (panner) {
      panner.pan.value = pan;
      gain.connect(panner);
      panner.connect(master);
    } else {
      gain.connect(master);
    }
    voices.add(source);
    source.onended = () => {
      voices.delete(source);
      source.disconnect();
      gain.disconnect();
      panner?.disconnect();
    };
    source.start(when);
  }

  function play(name, {x = .5, heavy = false} = {}) {
    if (!enabled || !audio || document.hidden) return;
    if (name === 'death' && heavy) name = 'heavy-death';
    const definition = cues[name];
    if (!definition) return;
    const now = performance.now();
    if (now - (lastCue.get(name) ?? -Infinity) < definition.minInterval) return;
    lastCue.set(name, now);
    const epoch = generation;
    const pan = Number.isFinite(x) ? Math.max(-1, Math.min(1, x * 2 - 1)) * .64 : 0;
    const maxDelay = definition.family === 'combat' || definition.family === 'death' ? 170 : 1500;
    for (const entry of definition.layers) {
      load(select(entry.samples)).then(buffer => {
        if (buffer && enabled && epoch === generation && !document.hidden &&
            audio.state === 'running' && performance.now() - now < maxDelay) {
          voice(buffer, entry, definition.family, pan);
        }
      });
    }
  }

  function stopVoices() {
    generation++;
    for (const voices of active.values()) {
      for (const source of voices) source.stop();
      voices.clear();
    }
    lastCue.clear();
  }

  function setEnabled(on) {
    enabled = Boolean(on);
    if (!enabled) stopVoices();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopVoices();
  });
  window.XenoAudio = Object.freeze({play, unlock, setEnabled});
})();
