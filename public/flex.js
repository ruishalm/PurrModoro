/* ============================================================================
   PurrModoro — "Amassar Pãozinho" (Pausa de Cuidado Anti-LER)
   - 100% gratuito (aviso suave de apoio apenas para não-VIPs ao final)
   - Mãos (patas da frente) e Pés (patas de trás) — 4 faixas ou 2 faixas 3D
   - Sprites pixel art adaptáveis: Patinha de Gato ou Pegada de Dino/Galinha
   - Trilha matemática cozy inspirada no Dewfall (Pi, Euler, Beatty, Thue-Morse)
   - Timer Anti-LER paralelo (relógio real, sem interromper foco ativo)
   ============================================================================ */

(function () {
  const PHI = (1 + Math.sqrt(5)) / 2;
  const DIGIT_WALK = [-2, -1, 0, 0, 1, 1, 2, -1, 1, 0];
  const SCALES = {
    maj_pent: [0, 2, 4, 7, 9],
    lydian: [0, 2, 4, 6, 7, 9, 11],
    dorian: [0, 2, 3, 5, 7, 9, 10],
  };

  const INTENSITIES = {
    leve: { label: 'Leve', bpm: 84, noteDesc: 'Tranquilo e gostoso' },
    ritmo: { label: 'No Ritmo', bpm: 102, noteDesc: 'Pegada cozy' },
    turbo: { label: 'Turbo', bpm: 120, noteDesc: 'Desafio animado' },
  };

  const MODES = {
    both: { label: 'Mãos & Pés', lanes: 4, desc: 'Pãozinho completo (4 faixas)' },
    hands: { label: 'Só Mãos', lanes: 2, desc: 'Foco punhos & dedos' },
    feet: { label: 'Só Pés', lanes: 2, desc: 'Foco circulação' },
  };

  const ANTI_LER_REWARD_COINS = 20;
  const ANTI_LER_REWARD_COOLDOWN_MS = 60 * 60 * 1000;
  const ANTI_LER_IDLE_RESET_MS = 30 * 60 * 1000;
  const ANTI_LER_SNOOZE_MS = 30 * 60 * 1000;

  // Matrizes pixel art 12x12 ('.' transparente, 'o' contorno, 'f' preenchimento, 'p' almofadinha, 'h' brilho)
  const CAT_PAW_RELAXED = [
    '..oo...oo...',
    '.opfo.ofpo..',
    '.ofoo.oofo..',
    'o..o...o..o.',
    'opfo...ofpo.',
    'ofo..oo.ofo.',
    '.o..oppo..o.',
    '...oppppo...',
    '..oppphppo..',
    '..oppppppo..',
    '...oppppo...',
    '....oooo....',
  ];

  const CAT_PAW_FLEXED = [
    '............',
    '..oo...oo...',
    '.opfo.ofpo..',
    'o.ofooofo.o.',
    'opfooooofpo.',
    '.ofo.oo.ofo.',
    '..ooppppoo..',
    '..opphpppo..',
    '..oppppppo..',
    '..oppppppo..',
    '...oppppo...',
    '....oooo....',
  ];

  const DINO_FOOT_RELAXED = [
    '....oooo....',
    '...oohfho...',
    '..ooffffoo..',
    'oo.ooffoo.oo',
    'ohfo.oo.ofho',
    '.ofo.ff.ofo.',
    '..offffffff.',
    '..ooffffffo.',
    '..oppppppfo.',
    '...opppppoo.',
    '...ooffffo..',
    '....ooooo...',
  ];

  const DINO_FOOT_FLEXED = [
    '............',
    '...oo..oo...',
    '..ohfoofho..',
    '.oofoooooff.',
    'ohfofoffofho',
    '.offfffffo..',
    '..opphppfo..',
    '..oppppppo..',
    '..oppppppo..',
    '...oppppo...',
    '...ooffoo...',
    '....oooo....',
  ];

  // =========================================================================
  // GERADORES MATEMÁTICOS (inspirados no Dewfall)
  // =========================================================================

  function createPiGen() {
    let q = 1n, r = 0n, t = 1n, k = 1n, n = 3n, l = 3n;
    return () => {
      while (true) {
        if (4n * q + r - t < n * t) {
          const d = Number(n);
          const nr = 10n * (r - n * t);
          n = (10n * (3n * q + r)) / t - 10n * n;
          q *= 10n;
          r = nr;
          return d;
        }
        const nr = (2n * q + r) * l;
        const nn = (q * (7n * k) + 2n + r * l) / (t * l);
        q *= k;
        t *= l;
        l += 2n;
        k += 1n;
        n = nn;
        r = nr;
      }
    };
  }

  function createEulerGen() {
    let idx = 0;
    let digits = '';
    return () => {
      if (idx >= digits.length) {
        const prec = Math.ceil((idx + 192) / 192) * 192;
        const scale = 10n ** BigInt(prec + 20);
        let sum = scale;
        let term = scale;
        let k = 1n;
        while (term > 0n) {
          term /= k;
          sum += term;
          k += 1n;
        }
        digits = sum.toString().slice(0, prec + 1);
      }
      return digits.charCodeAt(idx++) - 48;
    };
  }

  const beattyPhi = (n) => Math.floor((n + 1) * PHI) - Math.floor(n * PHI);

  function thueMorse(n) {
    let x = n >>> 0;
    let p = 0;
    while (x !== 0) {
      x &= x - 1;
      p ^= 1;
    }
    return p;
  }

  const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function buildScaleMidi(intervals, baseMidi = 48) {
    const out = [];
    for (let oct = 0; oct < 4; oct += 1) {
      for (const s of intervals) out.push(baseMidi + oct * 12 + s);
    }
    out.push(baseMidi + 48);
    return out;
  }

  function getScaleKeyForTheme(theme) {
    if (theme === 'halloween' || theme === 'starlight') return 'dorian';
    if (theme === 'pastel' || theme === 'bamboo') return 'lydian';
    return 'maj_pent';
  }

  // =========================================================================
  // MOTOR DE ÁUDIO COZY (Lookahead scheduler no relógio do AudioContext)
  // =========================================================================

  class FlexAudioEngine {
    constructor() {
      this.ctx = null;
      this.masterLPF = null;
      this.masterGain = null;
      this.delaySend = null;
      this.noiseBuf = null;
      this.schedulerId = null;
      this.running = false;
      this.paused = false;
      this.muted = false;
      this.bpm = 102;
      this.scaleKey = 'maj_pent';
      this.startAudioTime = 0;
      this.pauseOffsetSec = 0;
      this.fallbackStartMs = 0;
      this.nextStepTime = 0;
      this.stepIndex = 0;
      this.introBeats = 12;
      this.totalBeats = 100;
      this.resetGenerators();
    }

    resetGenerators() {
      this.piNext = createPiGen();
      this.eNext = createEulerGen();
      this.maestroE = createEulerGen();
      this.chordRoot = 0;
      this.chordTones = [0, 2, 4];
      this.melodyIdx = 12;
      this.arpIdx = 7;
    }

    ensureGraph() {
      if (this.ctx) return true;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return false;
      }

      this.masterLPF = this.ctx.createBiquadFilter();
      this.masterLPF.type = 'lowpass';
      this.masterLPF.frequency.value = 4600;
      this.masterLPF.Q.value = 0.55;

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 18;
      comp.ratio.value = 3.2;
      comp.attack.value = 0.012;
      comp.release.value = 0.2;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0.0001 : 0.65;

      this.masterLPF.connect(comp);
      comp.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      // Delay estéreo suave com amortecimento (eco cozy estilo Dewfall)
      this.delaySend = this.ctx.createGain();
      this.delaySend.gain.value = 0.22;
      const dL = this.ctx.createDelay(1.5);
      const dR = this.ctx.createDelay(1.5);
      dL.delayTime.value = 0.28;
      dR.delayTime.value = 0.42;
      const fbL = this.ctx.createGain();
      const fbR = this.ctx.createGain();
      fbL.gain.value = 0.22;
      fbR.gain.value = 0.2;
      const dampL = this.ctx.createBiquadFilter();
      const dampR = this.ctx.createBiquadFilter();
      dampL.type = dampR.type = 'lowpass';
      dampL.frequency.value = 2000;
      dampR.frequency.value = 1750;
      const merger = this.ctx.createChannelMerger(2);
      const wet = this.ctx.createGain();
      wet.gain.value = 0.34;
      this.delaySend.connect(dL);
      this.delaySend.connect(dR);
      dL.connect(dampL);
      dampL.connect(fbR);
      fbR.connect(dR);
      dampL.connect(merger, 0, 0);
      dR.connect(dampR);
      dampR.connect(fbL);
      fbL.connect(dL);
      dampR.connect(merger, 0, 1);
      merger.connect(wet);
      wet.connect(this.masterLPF);

      // Buffer de ruído rosa leve para chimbal/rim cozy
      const len = Math.floor(this.ctx.sampleRate * 1.5);
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = this.noiseBuf.getChannelData(0);
      for (let i = 0, b0 = 0, b1 = 0, b2 = 0; i < len; i += 1) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.95 * b2 + w * 0.048;
        ch[i] = (b0 + b1 + b2 + w * 0.04) * 0.5;
      }
      return true;
    }

    setMuted(flag) {
      this.muted = Boolean(flag);
      if (this.ctx && this.masterGain) {
        const t = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(t);
        this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), t);
        this.masterGain.gain.linearRampToValueAtTime(this.muted ? 0.0001 : 0.65, t + 0.04);
      }
    }

    start({ bpm, scaleKey, introBeats, totalBeats, muted, startAtSec = 0 }) {
      this.stop();
      this.bpm = bpm;
      this.scaleKey = scaleKey || 'maj_pent';
      this.introBeats = introBeats;
      this.totalBeats = totalBeats;
      this.muted = Boolean(muted);
      this.resetGenerators();

      const hasCtx = this.ensureGraph();
      if (hasCtx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }

      this.running = true;
      this.paused = false;
      this.pauseOffsetSec = startAtSec;
      const eighthSec = 60 / this.bpm / 2;
      this.stepIndex = Math.max(0, Math.floor(startAtSec / eighthSec));

      if (hasCtx) {
        this.startAudioTime = this.ctx.currentTime - startAtSec;
        this.nextStepTime = this.ctx.currentTime + 0.04;
        this.masterLPF.frequency.value = this.scaleKey === 'dorian' ? 3700 : 4800;
        this.masterGain.gain.setValueAtTime(this.muted ? 0.0001 : 0.65, this.ctx.currentTime);
      }
      this.fallbackStartMs = performance.now() - startAtSec * 1000;

      this.schedulerId = setInterval(() => this.scheduler(), 25);
    }

    seekTo(sec) {
      if (!this.running) return;
      const eighthSec = 60 / this.bpm / 2;
      this.pauseOffsetSec = sec;
      this.stepIndex = Math.max(0, Math.floor(sec / eighthSec));
      if (this.ctx) {
        this.startAudioTime = this.ctx.currentTime - sec;
        this.nextStepTime = this.ctx.currentTime + 0.03;
      }
      this.fallbackStartMs = performance.now() - sec * 1000;
    }

    pause() {
      if (!this.running || this.paused) return;
      this.pauseOffsetSec = this.getElapsedSeconds();
      this.paused = true;
      clearInterval(this.schedulerId);
      this.schedulerId = null;
    }

    resume() {
      if (!this.running || !this.paused) return;
      this.paused = false;
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        this.startAudioTime = this.ctx.currentTime - this.pauseOffsetSec;
        this.nextStepTime = this.ctx.currentTime + 0.04;
      }
      this.fallbackStartMs = performance.now() - this.pauseOffsetSec * 1000;
      this.schedulerId = setInterval(() => this.scheduler(), 25);
    }

    stop() {
      this.running = false;
      this.paused = false;
      clearInterval(this.schedulerId);
      this.schedulerId = null;
      if (this.ctx && this.masterGain) {
        const t = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(t);
        this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), t);
        this.masterGain.gain.linearRampToValueAtTime(0.0001, t + 0.03);
      }
    }

    getElapsedSeconds() {
      if (!this.running) return this.pauseOffsetSec;
      if (this.paused) return this.pauseOffsetSec;
      if (this.ctx && this.ctx.state === 'running') {
        return Math.max(0, this.ctx.currentTime - this.startAudioTime);
      }
      return Math.max(0, (performance.now() - this.fallbackStartMs) / 1000);
    }

    scheduler() {
      if (!this.running || this.paused || !this.ctx || this.ctx.state !== 'running') return;
      const eighthSec = 60 / this.bpm / 2;
      const lookahead = 0.14;
      while (this.nextStepTime < this.ctx.currentTime + lookahead) {
        const beat = this.stepIndex * 0.5;
        if (beat >= this.totalBeats) break;
        this.scheduleStep(this.stepIndex, beat, this.nextStepTime, eighthSec);
        this.nextStepTime += eighthSec;
        this.stepIndex += 1;
      }
    }

    route(node, dryLvl = 0.8, wetLvl = 0.28, pan = 0) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.8, Math.min(0.8, pan));
      const dry = this.ctx.createGain();
      dry.gain.value = dryLvl;
      node.connect(panner);
      panner.connect(dry);
      dry.connect(this.masterLPF);
      if (wetLvl > 0 && this.delaySend) {
        const fx = this.ctx.createGain();
        fx.gain.value = wetLvl;
        panner.connect(fx);
        fx.connect(this.delaySend);
      }
    }

    playKick(t, accent = 1) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(128, t);
      osc.frequency.exponentialRampToValueAtTime(46, t + 0.11);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.24 * accent, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.masterLPF);
      osc.start(t);
      osc.stop(t + 0.24);
    }

    playRim(t, gainLvl = 0.1) {
      // Estalo de madeira suave + sopro curto
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(420, t);
      osc.frequency.exponentialRampToValueAtTime(190, t + 0.045);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gainLvl, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
      osc.connect(g);
      this.route(g, 0.85, 0.15, 0.1);
      osc.start(t);
      osc.stop(t + 0.09);

      if (this.noiseBuf) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const flt = this.ctx.createBiquadFilter();
        flt.type = 'bandpass';
        flt.frequency.value = 1850;
        flt.Q.value = 1.4;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.0001, t);
        ng.gain.linearRampToValueAtTime(gainLvl * 0.55, t + 0.005);
        ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
        src.connect(flt);
        flt.connect(ng);
        this.route(ng, 0.8, 0.18, -0.08);
        src.start(t, Math.random() * 0.5);
        src.stop(t + 0.1);
      }
    }

    playHat(t, gainLvl = 0.04) {
      if (!this.noiseBuf) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'highpass';
      flt.frequency.value = 5200;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gainLvl, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
      src.connect(flt);
      flt.connect(g);
      this.route(g, 0.7, 0.08, 0.18);
      src.start(t, Math.random() * 0.6);
      src.stop(t + 0.06);
    }

    playTone(t, { freq, type = 'triangle', atk = 0.012, rel = 0.28, gain = 0.09, lpf = 2400, pan = 0, wet = 0.3 }) {
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(gain, t + atk);
      env.gain.exponentialRampToValueAtTime(0.0001, t + atk + rel);

      let head = osc;
      if (lpf > 0) {
        const f = this.ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.setValueAtTime(lpf, t);
        f.frequency.exponentialRampToValueAtTime(Math.max(320, lpf * 0.45), t + atk + rel);
        osc.connect(f);
        head = f;
      }
      head.connect(env);
      this.route(env, 0.82, wet, pan);
      osc.start(t);
      osc.stop(t + atk + rel + 0.04);
    }

    stepPitch(currentIdx, digit, minI, maxI, scaleLen) {
      let idx = currentIdx + DIGIT_WALK[digit % 10];
      const deg = ((idx % scaleLen) + scaleLen) % scaleLen;
      if (!this.chordTones.includes(deg)) {
        const near = this.chordTones.reduce(
          (a, b) => (Math.abs(b - deg) < Math.abs(a - deg) ? b : a),
          this.chordTones[0]
        );
        idx += Math.sign(near - deg);
      }
      return Math.max(minI, Math.min(maxI, idx));
    }

    scheduleStep(step, beat, t, eighthSec) {
      const intervals = SCALES[this.scaleKey] || SCALES.maj_pent;
      const scaleLen = intervals.length;
      const scaleMidi = buildScaleMidi(intervals, 48);
      const isIntro = beat < this.introBeats;
      const isOnBeat = step % 2 === 0;
      const beatInBar = Math.floor(beat) % 4;
      const barIndex = Math.floor(beat / 4);

      // Progressão harmônica conduzida por Euler (e) a cada compasso
      if (step % 8 === 0) {
        const d = this.maestroE();
        const pool = scaleLen === 5 ? [0, 0, 2, 3, 4, 0, 3, 2] : [0, 0, 3, 4, 5, 1, 3, 4];
        this.chordRoot = pool[(d + barIndex) % pool.length];
        this.chordTones =
          scaleLen === 5
            ? [this.chordRoot, (this.chordRoot + 1) % 5, (this.chordRoot + 3) % 5]
            : [this.chordRoot, (this.chordRoot + 2) % 7, (this.chordRoot + 4) % 7];
      }

      // Contagem suave 3-2-1 tanto na abertura (beats 1..3) quanto antes do exercício (introBeats-3..introBeats-1)
      const beatsLeftInIntro = this.introBeats - beat;
      const inStartCount = isIntro && isOnBeat && beat >= 1 && beat <= 3;
      const inDropCount = isIntro && isOnBeat && beatsLeftInIntro <= 3 && beatsLeftInIntro >= 1;
      if (inStartCount || inDropCount) {
        const countNum = inDropCount ? beatsLeftInIntro : 4 - beat;
        const countFreq = countNum === 1 ? 880 : 660;
        this.playTone(t, { freq: countFreq, type: 'triangle', atk: 0.008, rel: 0.14, gain: 0.12, lpf: 3200, wet: 0.25 });
      }

      // Bateria cozy (intro mais suave, sessão principal mais envolvente)
      if (isOnBeat) {
        if (beatInBar === 0 || (!isIntro && beatInBar === 2)) {
          this.playKick(t, isIntro ? 0.65 : 1.0);
        }
        if (!isIntro && (beatInBar === 1 || beatInBar === 3)) {
          this.playRim(t, 0.095);
        }
      }
      if (!isIntro && (thueMorse(step) === 1 || !isOnBeat)) {
        this.playHat(t, isOnBeat ? 0.025 : 0.042);
      }

      // Baixo / acompanhamento usando dígitos de Euler (e)
      if (isOnBeat && (beatInBar === 0 || (!isIntro && beatInBar === 2))) {
        const rootMidi = scaleMidi[this.chordRoot] - 12;
        this.playTone(t, {
          freq: midiToFreq(rootMidi),
          type: 'triangle',
          atk: 0.015,
          rel: eighthSec * (isIntro ? 4.2 : 3.1),
          gain: isIntro ? 0.08 : 0.11,
          lpf: 640,
          pan: -0.05,
          wet: 0.12,
        });
      }

      // Arpejo suave guiado por Euler
      if (!isIntro && beattyPhi(step) === 2) {
        const eDigit = this.eNext();
        this.arpIdx = this.stepPitch(this.arpIdx, eDigit, scaleLen, scaleLen * 2 - 1, scaleLen);
        this.playTone(t, {
          freq: midiToFreq(scaleMidi[this.arpIdx]),
          type: 'sine',
          atk: 0.012,
          rel: eighthSec * 2.2,
          gain: 0.055,
          lpf: 2100,
          pan: -0.25 + (eDigit % 3) * 0.25,
          wet: 0.38,
        });
      }

      // Melodia principal guiada pelos dígitos de Pi
      const melTrigger = isIntro ? isOnBeat && beatInBar === 0 : (isOnBeat || (beattyPhi(step) === 1 && thueMorse(step) === 1));
      if (melTrigger && step % 5 !== 4) {
        const piDigit = this.piNext();
        this.melodyIdx = this.stepPitch(this.melodyIdx, piDigit, scaleLen + 2, scaleLen * 3 - 1, scaleLen);
        const rel = isIntro ? eighthSec * 4.5 : eighthSec * (thueMorse(step) ? 1.8 : 2.6);
        this.playTone(t, {
          freq: midiToFreq(scaleMidi[this.melodyIdx]),
          type: isIntro ? 'sine' : 'triangle',
          atk: 0.012,
          rel,
          gain: isIntro ? 0.055 : 0.075,
          lpf: isIntro ? 1800 : 2800,
          pan: 0.18,
          wet: 0.35,
        });
      }
    }
  }

  // =========================================================================
  // GERADOR DE FASES & NOTAS ("BATE / SEGURA")
  // =========================================================================

  function buildSessionChart({ mode, intensity, isTutorial }) {
    const cfg = INTENSITIES[intensity] || INTENSITIES.ritmo;
    const bpm = cfg.bpm;
    const notes = [];
    const phases = [];

    const addNote = (lane, startBeat, durBeats, group, simultaneous = false) => {
      notes.push({
        lane,
        startBeat,
        durBeats,
        type: durBeats >= 1.5 ? 'hold' : 'tap',
        group,
        simultaneous,
      });
    };

    let introBeats = isTutorial ? 20 : 16;

    if (isTutorial) {
      phases.push(
        { startBeat: 0, endBeat: 4, label: 'TUTORIAL', nextLabel: 'Abre e fecha seus dedos, como gatinho amassando pão!', activeGroups: [] },
        { startBeat: 4, endBeat: 8, label: 'PATAS DA FRENTE = MÃOS', nextLabel: 'Abre e fecha devagar', activeGroups: ['hands'] },
        { startBeat: 8, endBeat: 12, label: 'PATAS DE TRÁS = PÉS', nextLabel: 'Contrai e solta os dedos', activeGroups: ['feet'] },
        { startBeat: 12, endBeat: 16, label: 'BARRA LONGA = SEGURA', nextLabel: 'Fica contraído até acabar', activeGroups: ['hands'] },
        { startBeat: 16, endBeat: 20, label: 'AGORA VALE!', nextLabel: 'Exercício começando...', activeGroups: [] }
      );
      if (mode === 'both') {
        addNote(0, 5, 0.5, 'hands');
        addNote(1, 6.5, 0.5, 'hands');
        addNote(2, 9, 0.5, 'feet');
        addNote(3, 10.5, 0.5, 'feet');
        addNote(0, 13, 2.0, 'hands', true);
        addNote(1, 13, 2.0, 'hands', true);
      } else {
        const grp = mode === 'feet' ? 'feet' : 'hands';
        addNote(0, 5, 0.5, grp);
        addNote(1, 6.5, 0.5, grp);
        addNote(0, 9, 0.5, grp);
        addNote(1, 10.5, 0.5, grp);
        addNote(0, 13, 2.0, grp, true);
        addNote(1, 13, 2.0, grp, true);
      }
    } else {
      phases.push(
        { startBeat: 0, endBeat: 4, label: 'AQUECIMENTO', nextLabel: 'Solta os ombros e prepara...', activeGroups: [] },
        { startBeat: 4, endBeat: 12, label: 'AQUECIMENTO', nextLabel: 'Um toque de cada lado', activeGroups: mode === 'both' ? ['hands', 'feet'] : [mode] },
        { startBeat: 12, endBeat: 16, label: 'AGORA VALE!', nextLabel: 'Exercício começando...', activeGroups: [] }
      );
      const grp = mode === 'feet' ? 'feet' : 'hands';
      addNote(0, 5, 0.5, grp);
      addNote(1, 6.5, 0.5, grp);
      addNote(0, 8, 2.0, grp, true);
      addNote(1, 8, 2.0, grp, true);
    }

    // Duração alvo da parte principal: ~56s a 60s
    const mainBeatsTarget = Math.max(64, Math.round((bpm / 60) * 58 / 8) * 8);
    const totalBeats = introBeats + mainBeatsTarget;
    const stepMul = intensity === 'leve' ? 2 : 1;

    if (mode === 'both') {
      const blocks = [
        { len: 16, label: 'SÓ MÃOS', nextLabel: 'Próximo: Só Pés', kind: 'hands', activeGroups: ['hands'] },
        { len: 16, label: 'SÓ PÉS', nextLabel: 'Próximo: Alterna', kind: 'feet', activeGroups: ['feet'] },
        { len: 16, label: 'ALTERNA', nextLabel: 'Próximo: Tudo Junto!', kind: 'alt', activeGroups: ['hands', 'feet'] },
        { len: Math.max(16, mainBeatsTarget - 48), label: 'TUDO JUNTO', nextLabel: 'Respira e curte o ritmo!', kind: 'all', activeGroups: ['hands', 'feet'] },
      ];
      let cursor = introBeats;
      for (const blk of blocks) {
        const end = Math.min(totalBeats - 4, cursor + blk.len);
        if (cursor >= end) break;
        phases.push({
          startBeat: cursor,
          endBeat: end,
          label: blk.label,
          nextLabel: blk.nextLabel,
          activeGroups: blk.activeGroups,
        });

        for (let b = cursor; b < end - 1; b += stepMul) {
          const rel = b - cursor;
          if (blk.kind === 'hands') {
            if (rel % 8 === 6) {
              addNote(0, b, 2.0, 'hands', true);
              addNote(1, b, 2.0, 'hands', true);
              b += 1;
            } else {
              addNote(rel % 2 === 0 ? 0 : 1, b, 0.5, 'hands');
            }
          } else if (blk.kind === 'feet') {
            if (rel % 8 === 6) {
              addNote(2, b, 2.0, 'feet', true);
              addNote(3, b, 2.0, 'feet', true);
              b += 1;
            } else {
              addNote(rel % 2 === 0 ? 2 : 3, b, 0.5, 'feet');
            }
          } else if (blk.kind === 'alt') {
            const cycle = Math.floor(rel / 2) % 4;
            if (cycle === 0) addNote(0, b, 0.5, 'hands');
            else if (cycle === 1) addNote(3, b, 0.5, 'feet');
            else if (cycle === 2) addNote(1, b, 0.5, 'hands');
            else addNote(2, b, 0.5, 'feet');
          } else if (blk.kind === 'all') {
            if (rel % 8 === 4 && intensity !== 'leve') {
              addNote(0, b, 2.0, 'hands', true);
              addNote(3, b, 2.0, 'feet', true);
              b += 1;
            } else if (rel % 4 === 0) {
              const pair = Math.floor(rel / 4) % 2;
              addNote(pair === 0 ? 0 : 1, b, 0.5, 'hands', true);
              addNote(pair === 0 ? 2 : 3, b, 0.5, 'feet', true);
            } else if (intensity === 'turbo' && rel % 2 === 0) {
              addNote(rel % 4 === 2 ? 1 : 2, b, 0.5, rel % 4 === 2 ? 'hands' : 'feet');
            } else if (intensity !== 'turbo') {
              addNote(rel % 4 === 2 ? 3 : 0, b, 0.5, rel % 4 === 2 ? 'feet' : 'hands');
            }
          }
        }
        cursor = end;
      }
      phases.push({
        startBeat: Math.max(introBeats, totalBeats - 4),
        endBeat: totalBeats,
        label: 'RELAXAR',
        nextLabel: 'Solta as mãos e os pés!',
        activeGroups: [],
      });
    } else {
      const grp = mode === 'feet' ? 'feet' : 'hands';
      const title = grp === 'feet' ? 'PÉS' : 'MÃOS';
      phases.push(
        { startBeat: introBeats, endBeat: introBeats + 16, label: `${title} LEVES`, nextLabel: 'Próximo: Segurar', activeGroups: [grp] },
        { startBeat: introBeats + 16, endBeat: introBeats + 36, label: 'BATE & SEGURA', nextLabel: 'Próximo: Em Dobro!', activeGroups: [grp] },
        { startBeat: introBeats + 36, endBeat: totalBeats - 4, label: 'EM DOBRO', nextLabel: 'Reta final!', activeGroups: [grp] },
        { startBeat: totalBeats - 4, endBeat: totalBeats, label: 'RELAXAR', nextLabel: 'Solta e respira!', activeGroups: [] }
      );
      for (let b = introBeats; b < totalBeats - 4; b += stepMul) {
        const rel = b - introBeats;
        if (rel < 16) {
          addNote(rel % 2 === 0 ? 0 : 1, b, 0.5, grp);
        } else if (rel < 36) {
          if (rel % 8 === 4) {
            addNote(rel % 16 === 4 ? 0 : 1, b, 2.0, grp);
            b += 1;
          } else if (rel % 4 === 0) {
            addNote(0, b, 0.5, grp, true);
            addNote(1, b, 0.5, grp, true);
          } else {
            addNote(rel % 2 === 0 ? 0 : 1, b, 0.5, grp);
          }
        } else {
          if (rel % 8 === 6) {
            addNote(0, b, 2.0, grp, true);
            addNote(1, b, 2.0, grp, true);
            b += 1;
          } else if (rel % 4 === 2 && intensity !== 'leve') {
            addNote(0, b, 0.5, grp, true);
            addNote(1, b, 0.5, grp, true);
          } else {
            addNote(rel % 2 === 0 ? 0 : 1, b, 0.5, grp);
          }
        }
      }
    }

    return { mode, intensity, bpm, introBeats, totalBeats, notes, phases, isTutorial };
  }

  // =========================================================================
  // RENDERER PIXEL-COZY EM CANVAS
  // =========================================================================

  function readThemePalette() {
    const cs = getComputedStyle(document.body);
    const val = (k, fallback) => cs.getPropertyValue(k).trim() || fallback;
    const isDark =
      document.body.classList.contains('theme-halloween') ||
      document.body.classList.contains('theme-starlight');
    return {
      bgPanel: val('--bg-panel', '#f7efe5'),
      bgCard: val('--bg-card', '#fffaf3'),
      borderDark: val('--border-dark', '#5c3d2e'),
      borderMid: val('--border-mid', '#a67c52'),
      accent: val('--accent', '#e07a5f'),
      accentSoft: val('--accent-soft', '#f9dcc4'),
      textMain: val('--text-main', '#3e2723'),
      textMuted: val('--text-muted', '#7d5a50'),
      coinGold: val('--coin-gold', '#f4b41a'),
      isDark,
      // Cores distintas e daltônico-safe (combinadas com rótulos E / D e formas)
      laneLeft: isDark ? '#fb7185' : '#d9486b',
      laneRight: isDark ? '#38bdf8' : '#0b87a8',
      laneLeft2: isDark ? '#fbbf24' : '#c97a10',
      laneRight2: isDark ? '#a78bfa' : '#6d4bd6',
    };
  }

  function drawPixelSprite(ctx, matrix, cx, cy, pixelSize, colors) {
    const rows = matrix.length;
    const cols = matrix[0].length;
    const startX = Math.round(cx - (cols * pixelSize) / 2);
    const startY = Math.round(cy - (rows * pixelSize) / 2);
    for (let y = 0; y < rows; y += 1) {
      const row = matrix[y];
      for (let x = 0; x < cols; x += 1) {
        const ch = row[x];
        if (ch === '.') continue;
        ctx.fillStyle = colors[ch] || colors.f;
        ctx.fillRect(startX + x * pixelSize, startY + y * pixelSize, pixelSize, pixelSize);
      }
    }
  }

  function getLaneColor(pal, lane, totalLanes) {
    if (totalLanes === 4) {
      return [pal.laneLeft, pal.laneRight, pal.laneLeft2, pal.laneRight2][lane] || pal.accent;
    }
    return lane === 0 ? pal.laneLeft : pal.laneRight;
  }

  // =========================================================================
  // ESTADO & UI DO MÓDULO
  // =========================================================================

  let bridge = null;
  let audio = new FlexAudioEngine();
  let view = 'lobby'; // 'lobby' | 'playing' | 'done'
  let selectedMode = 'both';
  let selectedIntensity = 'ritmo';
  let openedFromAntiLer = false;
  let currentChart = null;
  let rafId = null;
  let particles = [];
  let lastBurstKey = '';
  let lastAntiLerTickMs = Date.now();
  let reducedMotion = false;
  let currentBeat = 0;
  let lastPetFrameBeat = -1;
  let cardCatTimer = null;

  function stopCardCatAnimation() {
    if (cardCatTimer) {
      clearInterval(cardCatTimer);
      cardCatTimer = null;
    }
    const cv = document.getElementById('antiLerCatSeat');
    if (cv) cv.classList.remove('is-approaching');
  }

  function startCardCatAnimation() {
    stopCardCatAnimation();
    const cv = document.getElementById('antiLerCatSeat');
    if (!cv || !bridge?.drawActiveCompanion) return;

    const reduced = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    const startMs = Date.now();
    let frame = 0;

    if (!reduced) {
      // força reflow para reiniciar a animação de caminhada/crescimento
      void cv.offsetWidth;
      cv.classList.add('is-approaching');
    }

    const drawTick = () => {
      const elapsed = Date.now() - startMs;
      const mood = !reduced && elapsed < 780 ? 'walk' : 'idle';
      bridge.drawActiveCompanion(cv, frame, mood);
      frame += 1;
    };

    drawTick();
    cardCatTimer = setInterval(drawTick, 160);
  }

  function ensureAntiLerState() {
    const st = bridge?.getState?.();
    if (!st) return null;
    if (!st.antiLer || typeof st.antiLer !== 'object') {
      st.antiLer = {
        intervalMin: 120,
        activeMs: 0,
        due: false,
        snoozeUntil: 0,
        tutorialDone: false,
        lastRewardAt: 0,
      };
    }
    return st.antiLer;
  }

  function formatRemaining(ms) {
    const totalMin = Math.max(0, Math.ceil(ms / 60000));
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    if (h > 0 && m > 0) return `${h}h ${m}m`;
    if (h > 0) return `${h}h`;
    return `${m}m`;
  }

  function updateAntiLerUI() {
    const anti = ensureAntiLerState();
    if (!anti) return;
    const select = document.getElementById('cfgAntiLerInterval');
    if (select && String(select.value) !== String(anti.intervalMin)) {
      select.value = String(anti.intervalMin);
    }
    const status = document.getElementById('antiLerStatusText');
    if (!status) return;
    if (!anti.intervalMin || anti.intervalMin <= 0) {
      status.textContent = 'Lembrete desligado';
      return;
    }
    if (anti.due) {
      status.textContent = 'Pronto na próxima pausa!';
      return;
    }
    const now = Date.now();
    if (anti.snoozeUntil && now < anti.snoozeUntil) {
      status.textContent = `Adiado: ~${formatRemaining(anti.snoozeUntil - now)}`;
      return;
    }
    const targetMs = anti.intervalMin * 60000;
    status.textContent = `Próximo aviso em ~${formatRemaining(targetMs - (anti.activeMs || 0))}`;
  }

  function tickAntiLer(phase, isTimerRunning) {
    const anti = ensureAntiLerState();
    if (!anti) return;
    const now = Date.now();
    const dt = now - lastAntiLerTickMs;
    lastAntiLerTickMs = now;

    // Se o PC dormiu ou ficou ocioso por mais de 30 min, reinicia sem disparar à toa
    if (dt > ANTI_LER_IDLE_RESET_MS) {
      anti.activeMs = 0;
      anti.due = false;
      anti.snoozeUntil = 0;
      updateAntiLerUI();
      bridge?.saveLocalAndSync?.();
      return;
    }

    if (!anti.intervalMin || anti.intervalMin <= 0 || isOpen()) {
      updateAntiLerUI();
      return;
    }

    // Só acumula quando em uso (foco rodando ou janela ativa)
    if (dt > 0 && (isTimerRunning || !document.hidden)) {
      anti.activeMs = (anti.activeMs || 0) + dt;
    }

    const targetMs = anti.intervalMin * 60000;
    const snoozed = anti.snoozeUntil && now < anti.snoozeUntil;
    if (!anti.due && !snoozed && anti.activeMs >= targetMs) {
      anti.due = true;
      bridge?.saveLocalAndSync?.();
      // Nunca interrompe foco rodando — só mostra se já estiver em pausa
      if (phase === 'shortBreak' || phase === 'longBreak') {
        showBreakPromptCard();
      }
    }
    updateAntiLerUI();
  }

  function showBreakPromptCard() {
    const anti = ensureAntiLerState();
    if (!anti || !anti.due || isOpen()) return;
    const card = document.getElementById('antiLerPromptCard');
    const txt = document.getElementById('antiLerPromptText');
    if (!card || !txt) return;
    const hoursLabel = anti.intervalMin >= 60 ? `${Math.round(anti.intervalMin / 60)}h` : `${anti.intervalMin}m`;
    txt.textContent = `Já faz ${hoursLabel} no PC. Suas mãos e pés trabalharam bastante — quer amassar pãozinho comigo por 60s? (+${ANTI_LER_REWARD_COINS} moedas)`;
    const speech = document.getElementById('antiLerCatSpeech');
    const msg = `Miau! ${hoursLabel} no PC... bora amassar pãozinho?`;
    if (speech) {
      speech.textContent = msg;
      speech.classList.remove('hidden');
    }
    document.getElementById('roomCanvas')?.classList.add('antiler-prompt-open');
    card.classList.remove('hidden');
    startCardCatAnimation();
    bridge?.gentlePetCall?.(msg);
  }

  function hideBreakPromptCard() {
    stopCardCatAnimation();
    document.getElementById('roomCanvas')?.classList.remove('antiler-prompt-open');
    document.getElementById('antiLerCatSpeech')?.classList.add('hidden');
    document.getElementById('antiLerPromptCard')?.classList.add('hidden');
  }

  function checkBreakPrompt() {
    const anti = ensureAntiLerState();
    if (!anti || !anti.intervalMin || !anti.due) return;
    if (anti.snoozeUntil && Date.now() < anti.snoozeUntil) return;
    showBreakPromptCard();
  }

  function snoozePrompt() {
    const anti = ensureAntiLerState();
    if (!anti) return;
    anti.snoozeUntil = Date.now() + ANTI_LER_SNOOZE_MS;
    anti.due = false;
    anti.activeMs = Math.max(0, anti.intervalMin * 60000 - ANTI_LER_SNOOZE_MS);
    hideBreakPromptCard();
    updateAntiLerUI();
    bridge?.saveLocalAndSync?.();
  }

  function dismissPrompt() {
    const anti = ensureAntiLerState();
    if (!anti) return;
    anti.due = false;
    anti.activeMs = 0;
    anti.snoozeUntil = 0;
    hideBreakPromptCard();
    updateAntiLerUI();
    bridge?.saveLocalAndSync?.();
  }

  function canEarnReward() {
    const anti = ensureAntiLerState();
    if (!anti) return false;
    return Boolean(openedFromAntiLer && anti.due);
  }

  function isOpen() {
    const modal = document.getElementById('flexModal');
    return Boolean(modal && !modal.classList.contains('hidden'));
  }

  function setModalView(nextView) {
    view = nextView;
    document.getElementById('flexLobbyView')?.classList.toggle('hidden', view !== 'lobby');
    document.getElementById('flexPlayingView')?.classList.toggle('hidden', view !== 'playing');
    document.getElementById('flexDoneView')?.classList.toggle('hidden', view !== 'done');
  }

  function syncLobbyButtons() {
    document.querySelectorAll('[data-flex-mode]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.flexMode === selectedMode);
    });
    document.querySelectorAll('[data-flex-intensity]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.flexIntensity === selectedIntensity);
    });
    const anti = ensureAntiLerState();
    const tutNote = document.getElementById('flexTutorialHint');
    if (tutNote) {
      tutNote.textContent = !anti?.tutorialDone
        ? 'Primeira vez: o bichinho vai ensinar devagarinho antes de começar!'
        : 'Intro rápida de aquecimento (você pode pular se quiser).';
    }
    const iconBadge = document.getElementById('flexTrackIconLabel');
    if (iconBadge) {
      iconBadge.textContent = bridge?.isDinoOrChicken?.()
        ? 'Trilha: pegadas de dino/galinha'
        : 'Trilha: patinhas de gato';
    }
    const startBtn = document.getElementById('flexStartBtn');
    if (startBtn) {
      startBtn.textContent = canEarnReward()
        ? `Começar Pausa (60s · +${ANTI_LER_REWARD_COINS} moedas)`
        : 'Começar Pausa (60s)';
    }
  }

  function syncMuteButton() {
    const muted = Boolean(bridge?.isMuted?.());
    const btn = document.getElementById('flexMuteBtn');
    if (btn) btn.textContent = muted ? 'Som: off' : 'Som: on';
    audio.setMuted(muted);
  }

  function open(opts = {}) {
    openedFromAntiLer = Boolean(opts.fromAntiLer);
    hideBreakPromptCard();
    bridge?.ensureExpanded?.();
    reducedMotion = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    const modal = document.getElementById('flexModal');
    if (!modal) return;
    modal.classList.remove('hidden');

    syncLobbyButtons();
    syncMuteButton();
    setModalView('lobby');
    drawCompanionPreview(0, 'normal');

    if (opts.autoStart) {
      startSession();
    }
  }

  function close() {
    audio.stop();
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    currentChart = null;
    particles = [];
    document.getElementById('flexModal')?.classList.add('hidden');
    updateAntiLerUI();
  }

  function startSession() {
    const anti = ensureAntiLerState();
    const isTutorial = Boolean(anti && !anti.tutorialDone);
    const st = bridge?.getState?.();
    const scaleKey = getScaleKeyForTheme(st?.roomTheme || 'cozy');

    currentChart = buildSessionChart({
      mode: selectedMode,
      intensity: selectedIntensity,
      isTutorial,
    });
    particles = [];
    lastBurstKey = '';
    currentBeat = 0;

    setModalView('playing');
    const skipBtn = document.getElementById('flexSkipIntroBtn');
    if (skipBtn) skipBtn.classList.remove('hidden');
    const pauseBtn = document.getElementById('flexPauseBtn');
    if (pauseBtn) pauseBtn.textContent = 'Pausar';

    audio.start({
      bpm: currentChart.bpm,
      scaleKey,
      introBeats: currentChart.introBeats,
      totalBeats: currentChart.totalBeats,
      muted: Boolean(bridge?.isMuted?.()),
      startAtSec: 0,
    });

    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
  }

  function skipIntro() {
    if (!currentChart || view !== 'playing') return;
    const targetBeat = Math.max(0, currentChart.introBeats - 3.1);
    const targetSec = (targetBeat / currentChart.bpm) * 60;
    if (audio.getElapsedSeconds() < targetSec) {
      audio.seekTo(targetSec);
    }
    document.getElementById('flexSkipIntroBtn')?.classList.add('hidden');
  }

  function togglePause() {
    if (view !== 'playing' || !currentChart) return;
    const btn = document.getElementById('flexPauseBtn');
    if (audio.paused) {
      audio.resume();
      if (btn) btn.textContent = 'Pausar';
      rafId = requestAnimationFrame(loop);
    } else {
      audio.pause();
      if (btn) btn.textContent = 'Continuar';
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }
  }

  function finishSession() {
    audio.stop();
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }

    const anti = ensureAntiLerState();
    const st = bridge?.getState?.();
    const rewardEligible = canEarnReward();

    if (anti) {
      anti.tutorialDone = true;
      if (rewardEligible) {
        anti.due = false;
        anti.activeMs = 0;
        anti.snoozeUntil = 0;
        anti.lastRewardAt = Date.now();
      }
    }

    if (rewardEligible) {
      bridge?.grantFlexCoins?.(ANTI_LER_REWARD_COINS);
    } else {
      bridge?.saveLocalAndSync?.();
    }

    const modeInfo = MODES[selectedMode] || MODES.both;
    const intInfo = INTENSITIES[selectedIntensity] || INTENSITIES.ritmo;
    const doneSummary = document.getElementById('flexDoneSummary');
    if (doneSummary) {
      doneSummary.textContent = rewardEligible
        ? `Você completou ${modeInfo.label} (${intInfo.label}) e ganhou +${ANTI_LER_REWARD_COINS} moedas!`
        : `Você completou ${modeInfo.label} (${intInfo.label})! Mãos e pés agradecem (modo livre, sem moedas).`;
    }

    // Mensagem de apoio APENAS para quem NÃO é VIP
    const isVip = Boolean(st?.supporter?.active);
    const supportNote = document.getElementById('flexSupportNote');
    const vipThanks = document.getElementById('flexVipThanks');
    if (supportNote) supportNote.classList.toggle('hidden', isVip);
    if (vipThanks) vipThanks.classList.toggle('hidden', !isVip);

    setModalView('done');
    drawCompanionPreview(2, 'cheer');
    bridge?.celebratePet?.(
      rewardEligible
        ? `Miau! Pãozinho amassado (+${ANTI_LER_REWARD_COINS} moedas)!`
        : 'Miau! Que pausa gostosa!'
    );
    updateAntiLerUI();
  }

  function drawCompanionPreview(frameIdx, mood) {
    const cv = document.getElementById('flexPetCanvas');
    if (!cv || !bridge?.drawActiveCompanion) return;
    bridge.drawActiveCompanion(cv, frameIdx, mood);
  }

  function spawnBurst(x, y, color) {
    if (reducedMotion) return;
    for (let i = 0; i < 6; i += 1) {
      const ang = (Math.PI * 2 * i) / 6 + Math.random() * 0.4;
      const spd = 1.4 + Math.random() * 2.2;
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.8,
        life: 1,
        color,
      });
    }
  }

  function loop() {
    if (view !== 'playing' || !currentChart || audio.paused) return;

    const elapsedSec = audio.getElapsedSeconds();
    currentBeat = (elapsedSec * currentChart.bpm) / 60;

    if (currentBeat >= currentChart.totalBeats) {
      finishSession();
      return;
    }

    const skipBtn = document.getElementById('flexSkipIntroBtn');
    if (skipBtn && currentBeat >= currentChart.introBeats - 3.2) {
      skipBtn.classList.add('hidden');
    }

    // Atualiza companion pulando no beat
    const wholeBeat = Math.floor(currentBeat);
    if (wholeBeat !== lastPetFrameBeat) {
      lastPetFrameBeat = wholeBeat;
      drawCompanionPreview(wholeBeat, currentBeat >= currentChart.totalBeats - 4 ? 'cheer' : 'normal');
    }

    renderStage(currentBeat);
    rafId = requestAnimationFrame(loop);
  }

  function renderStage(beat) {
    const cv = document.getElementById('flexStageCanvas');
    if (!cv || !currentChart) return;
    const ctx = cv.getContext('2d');
    const W = cv.width;
    const H = cv.height;
    const pal = readThemePalette();
    const isDino = Boolean(bridge?.isDinoOrChicken?.());
    const totalLanes = currentChart.mode === 'both' ? 4 : 2;
    const visibleBeats = 4.2;

    ctx.imageSmoothingEnabled = false;

    // 1. Fundo pixel-cozy + halftone dots suave (inspirado no look dots do ascii-magic-art)
    ctx.fillStyle = pal.bgCard;
    ctx.fillRect(0, 0, W, H);

    const gridStep = 20;
    const drift = reducedMotion ? 0 : (beat * 6) % gridStep;
    ctx.fillStyle = pal.isDark ? 'rgba(255,255,255,0.06)' : 'rgba(92,61,46,0.06)';
    for (let y = -gridStep; y < H + gridStep; y += gridStep) {
      for (let x = 10; x < W; x += gridStep) {
        const pulse = reducedMotion ? 2 : 1.5 + 1.2 * Math.sin((beat * 0.9) + x * 0.02 + y * 0.02);
        const s = Math.max(1, Math.round(pulse));
        ctx.fillRect(Math.round(x), Math.round(y + drift), s, s);
      }
    }

    // Marca d'água suave "TUTORIAL" piscando de leve ao fundo durante o tutorial
    if (currentChart.isTutorial && beat < currentChart.introBeats - 4) {
      const alpha = reducedMotion ? 0.14 : 0.10 + 0.12 * (0.5 + 0.5 * Math.sin(beat * 2.4));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pal.accent;
      ctx.font = '900 44px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('TUTORIAL', W / 2, H * 0.44);
      ctx.restore();
    }

    // Fase atual + barra de progresso no DOM
    const phase =
      currentChart.phases.find((p) => beat >= p.startBeat && beat < p.endBeat) ||
      currentChart.phases[currentChart.phases.length - 1];
    const phaseEl = document.getElementById('flexPhaseTitle');
    const nextEl = document.getElementById('flexPhaseNext');
    const progEl = document.getElementById('flexProgressBar');
    if (phaseEl && phase) phaseEl.textContent = phase.label;
    if (nextEl && phase) nextEl.textContent = phase.nextLabel || '';
    if (progEl) {
      progEl.style.width = `${Math.min(100, Math.max(0, (beat / currentChart.totalBeats) * 100))}%`;
    }

    // Geometria da pista
    const topY = totalLanes === 4 ? 60 : 36;
    const hitY = H - 96;
    const trackH = hitY - topY;
    const padX = totalLanes === 4 ? 18 : 34;

    const getLaneGeometry = (lane, progress) => {
      // progress: 0 = topo (horizonte), 1 = linha de acerto (hitY)
      const p = Math.max(0, Math.min(1.18, progress));
      const y = totalLanes === 4 ? topY + p * trackH : topY + Math.pow(p, 1.38) * trackH;
      if (totalLanes === 4) {
        const groupGap = 20;
        const innerW = W - padX * 2 - groupGap;
        const laneW = innerW / 4;
        const offset = lane >= 2 ? groupGap : 0;
        const x = padX + lane * laneW + offset + laneW / 2;
        return { x, y, w: laneW - 6, scale: 1 };
      }
      const topHalf = (W - padX * 2) * 0.24;
      const botHalf = (W - padX * 2) * 0.5;
      const half = topHalf + (botHalf - topHalf) * p;
      const cx = W / 2;
      const laneW = half;
      const x = lane === 0 ? cx - half * 0.5 : cx + half * 0.5;
      return { x, y, w: laneW - 8, scale: 0.45 + 0.55 * p };
    };

    // 2. Desenha trilhos da pista
    if (totalLanes === 4) {
      const groupGap = 20;
      const pairW = (W - padX * 2 - groupGap) / 2;
      const pairs = [
        { title: 'PATINHAS DA FRENTE', sub: '(suas mãos)', x: padX, grp: 'hands' },
        { title: 'PATINHAS DE TRÁS', sub: '(seus pés)', x: padX + pairW + groupGap, grp: 'feet' },
      ];
      pairs.forEach((pair) => {
        const isActiveGrp = !phase || phase.activeGroups.length === 0 || phase.activeGroups.includes(pair.grp);
        ctx.fillStyle = pal.isDark ? 'rgba(15, 20, 45, 0.52)' : 'rgba(255, 250, 243, 0.85)';
        ctx.fillRect(pair.x, topY, pairW, trackH + 14);
        ctx.strokeStyle = isActiveGrp ? pal.borderDark : pal.borderMid;
        ctx.lineWidth = isActiveGrp ? 3 : 2;
        ctx.strokeRect(pair.x, topY, pairW, trackH + 14);

        // Divisória central E / D
        ctx.fillStyle = pal.borderMid;
        ctx.fillRect(Math.round(pair.x + pairW / 2) - 1, topY, 2, trackH + 14);

        // Cabeçalho do grupo em 2 linhas
        ctx.fillStyle = isActiveGrp ? pal.accent : pal.borderMid;
        ctx.fillRect(pair.x, 12, pairW, 38);
        ctx.strokeStyle = pal.borderDark;
        ctx.lineWidth = 2;
        ctx.strokeRect(pair.x, 12, pairW, 38);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 10.5px "Segoe UI", sans-serif';
        ctx.fillText(pair.title, pair.x + pairW / 2, 24);
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.font = '700 9.5px "Segoe UI", sans-serif';
        ctx.fillText(pair.sub, pair.x + pairW / 2, 39);
      });
    } else {
      const tL = getLaneGeometry(0, 0).x - getLaneGeometry(0, 0).w / 2 - 4;
      const tR = getLaneGeometry(1, 0).x + getLaneGeometry(1, 0).w / 2 + 4;
      const bL = getLaneGeometry(0, 1).x - getLaneGeometry(0, 1).w / 2 - 4;
      const bR = getLaneGeometry(1, 1).x + getLaneGeometry(1, 1).w / 2 + 4;
      ctx.beginPath();
      ctx.moveTo(tL, topY);
      ctx.lineTo(tR, topY);
      ctx.lineTo(bR, hitY + 12);
      ctx.lineTo(bL, hitY + 12);
      ctx.closePath();
      ctx.fillStyle = pal.isDark ? 'rgba(15, 20, 45, 0.58)' : 'rgba(255, 250, 243, 0.88)';
      ctx.fill();
      ctx.strokeStyle = pal.borderDark;
      ctx.lineWidth = 3;
      ctx.stroke();

      // Divisor central em perspectiva
      ctx.beginPath();
      ctx.moveTo(W / 2, topY);
      ctx.lineTo(W / 2, hitY + 12);
      ctx.strokeStyle = pal.borderMid;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Linhas sutis de tempo (compasso)
    const firstBar = Math.floor(beat);
    for (let b = firstBar; b <= firstBar + Math.ceil(visibleBeats); b += 1) {
      const dist = b - beat;
      if (dist < 0 || dist > visibleBeats) continue;
      const p = 1 - dist / visibleBeats;
      const y = getLaneGeometry(0, p).y;
      ctx.fillStyle = b % 4 === 0 ? pal.borderMid : 'rgba(140, 110, 90, 0.25)';
      if (totalLanes === 4) {
        const groupGap = 20;
        const pairW = (W - padX * 2 - groupGap) / 2;
        ctx.fillRect(padX, Math.round(y), pairW, b % 4 === 0 ? 2 : 1);
        ctx.fillRect(padX + pairW + groupGap, Math.round(y), pairW, b % 4 === 0 ? 2 : 1);
      } else {
        const gL = getLaneGeometry(0, p);
        const gR = getLaneGeometry(1, p);
        ctx.fillRect(Math.round(gL.x - gL.w / 2), Math.round(y), Math.round(gR.x + gR.w / 2 - (gL.x - gL.w / 2)), b % 4 === 0 ? 2 : 1);
      }
    }

    // Linha receptora
    for (let lane = 0; lane < totalLanes; lane += 1) {
      const g = getLaneGeometry(lane, 1);
      const col = getLaneColor(pal, lane, totalLanes);
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.22;
      ctx.fillRect(Math.round(g.x - g.w / 2), hitY - 12, Math.round(g.w), 24);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      ctx.strokeRect(Math.round(g.x - g.w / 2), hitY - 12, Math.round(g.w), 24);
    }

    // 3. Conectores horizontais para notas simultâneas
    const activeLanes = new Array(totalLanes).fill(false);
    const visNotes = currentChart.notes.filter((n) => {
      const endBeat = n.startBeat + n.durBeats;
      return n.startBeat <= beat + visibleBeats && endBeat >= beat - 0.15;
    });

    const simMap = new Map();
    visNotes.forEach((n) => {
      if (!n.simultaneous) return;
      const key = n.startBeat.toFixed(2);
      if (!simMap.has(key)) simMap.set(key, []);
      simMap.get(key).push(n);
    });
    simMap.forEach((arr) => {
      if (arr.length < 2) return;
      const p = 1 - (arr[0].startBeat - beat) / visibleBeats;
      if (p < 0 || p > 1.05) return;
      const xs = arr.map((n) => getLaneGeometry(n.lane, p).x);
      const y = getLaneGeometry(arr[0].lane, p).y;
      ctx.save();
      ctx.strokeStyle = pal.borderDark;
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(Math.min(...xs), y);
      ctx.lineTo(Math.max(...xs), y);
      ctx.stroke();
      ctx.restore();
    });

    // 4. Desenha notas ("bate" & "segura")
    const pawSpriteBase = isDino ? DINO_FOOT_RELAXED : CAT_PAW_RELAXED;
    const pawSpriteFlex = isDino ? DINO_FOOT_FLEXED : CAT_PAW_FLEXED;

    visNotes.forEach((n) => {
      const col = getLaneColor(pal, n.lane, totalLanes);
      const pHead = 1 - (n.startBeat - beat) / visibleBeats;
      const pTail = 1 - (n.startBeat + n.durBeats - beat) / visibleBeats;

      const isActive = beat >= n.startBeat - 0.12 && beat <= n.startBeat + (n.type === 'hold' ? n.durBeats : 0.25);
      if (isActive) {
        activeLanes[n.lane] = true;
        const bKey = `${n.lane}:${n.startBeat}`;
        if (Math.abs(beat - n.startBeat) < 0.14 && lastBurstKey !== bKey) {
          lastBurstKey = bKey;
          const hg = getLaneGeometry(n.lane, 1);
          spawnBurst(hg.x, hitY, col);
        }
      }

      // Fita longa de SEGURA
      if (n.type === 'hold') {
        const clampedHead = Math.min(1, pHead);
        const clampedTail = Math.max(0, pTail);
        if (clampedHead > clampedTail) {
          const gH = getLaneGeometry(n.lane, clampedHead);
          const gT = getLaneGeometry(n.lane, clampedTail);
          const barW = Math.max(16, Math.min(gH.w * 0.62, 46));
          const x = gH.x - barW / 2;
          const topBarY = gT.y;
          const barH = gH.y - gT.y;

          ctx.fillStyle = col;
          ctx.globalAlpha = isActive ? 0.92 : 0.72;
          ctx.fillRect(Math.round(x), Math.round(topBarY), Math.round(barW), Math.round(barH));
          ctx.globalAlpha = 1;
          ctx.strokeStyle = pal.borderDark;
          ctx.lineWidth = 2;
          ctx.strokeRect(Math.round(x), Math.round(topBarY), Math.round(barW), Math.round(barH));

          // Listras de "segura" para diferenciar mesmo sem cor
          ctx.fillStyle = 'rgba(255,255,255,0.35)';
          for (let sy = topBarY + 6; sy < gH.y - 8; sy += 12) {
            ctx.fillRect(Math.round(x + 3), Math.round(sy), Math.round(barW - 6), 3);
          }

          if (barH > 26) {
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 9px "Segoe UI", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('SEGURA', gH.x, Math.round(topBarY + barH / 2));
          }
        }
      }

      // Cabeça da nota (patinha / pegada em pixel art)
      if (pHead >= 0 && pHead <= 1.05) {
        const g = getLaneGeometry(n.lane, Math.min(1, pHead));
        const pxSize = Math.max(2, Math.round((totalLanes === 4 ? 3 : 4) * g.scale));
        drawPixelSprite(ctx, isActive ? pawSpriteFlex : pawSpriteBase, g.x, g.y, pxSize, {
          o: pal.borderDark,
          f: col,
          p: '#fffaf3',
          h: '#ffffff',
        });

        // Rótulo E / D explícito (acessível para daltonismo)
        const sideLabel = n.lane % 2 === 0 ? 'E' : 'D';
        ctx.fillStyle = pal.borderDark;
        ctx.font = `bold ${Math.round(9 + g.scale * 2)}px "Segoe UI", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(sideLabel, g.x, g.y + pxSize * 2.2);
      }
    });

    // 5. Indicadores fixos na base (patas flexionando no beat!)
    for (let lane = 0; lane < totalLanes; lane += 1) {
      const g = getLaneGeometry(lane, 1);
      const col = getLaneColor(pal, lane, totalLanes);
      const flexing = activeLanes[lane];
      const baseY = hitY + 46 + (flexing ? -4 : 0);

      if (flexing) {
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.25;
        ctx.beginPath();
        ctx.arc(g.x, baseY, totalLanes === 4 ? 26 : 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      const pxBase = totalLanes === 4 ? 3 : 4;
      drawPixelSprite(ctx, flexing ? pawSpriteFlex : pawSpriteBase, g.x, baseY, pxBase, {
        o: pal.borderDark,
        f: flexing ? col : pal.bgPanel,
        p: flexing ? '#fffaf3' : col,
        h: '#ffffff',
      });

      ctx.fillStyle = pal.textMain;
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const lbl =
        totalLanes === 4
          ? `${lane < 2 ? 'M' : 'P'}-${lane % 2 === 0 ? 'E' : 'D'}`
          : lane === 0
            ? 'ESQ (E)'
            : 'DIR (D)';
      ctx.fillText(lbl, g.x, hitY + 72);
    }

    // 6. Contagem suave 3-2-1 antes do Tutorial/Aquecimento E antes do Exercício valer
    const inStartCountdown = beat >= 0.8 && beat < 4;
    const beatsLeft = currentChart.introBeats - beat;
    const inExerciseCountdown = beatsLeft > 0 && beatsLeft <= 3.2;
    if (inStartCountdown || inExerciseCountdown) {
      const num = inExerciseCountdown ? Math.max(1, Math.ceil(beatsLeft)) : Math.max(1, Math.ceil(4 - beat));
      const subLabel = inExerciseCountdown
        ? 'EXERCÍCIO'
        : currentChart.isTutorial
          ? 'TUTORIAL'
          : 'AQUECIMENTO';
      ctx.save();
      ctx.fillStyle = pal.bgCard;
      ctx.strokeStyle = pal.borderDark;
      ctx.lineWidth = 3;
      const boxW = 148;
      const boxH = 92;
      const bx = Math.round(W / 2 - boxW / 2);
      const by = Math.round(H * 0.42 - boxH / 2);
      ctx.globalAlpha = 0.88;
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.globalAlpha = 1;
      ctx.strokeRect(bx, by, boxW, boxH);

      ctx.fillStyle = pal.textMuted;
      ctx.font = '800 12px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(subLabel, W / 2, by + 20);

      ctx.fillStyle = pal.accent;
      ctx.strokeStyle = pal.borderDark;
      ctx.lineWidth = 5;
      ctx.font = '900 50px "Segoe UI", sans-serif';
      ctx.strokeText(String(num), W / 2, by + 58);
      ctx.fillText(String(num), W / 2, by + 58);
      ctx.restore();
    }

    // 7. Partículas de acerto
    particles = particles.filter((pt) => pt.life > 0.05);
    particles.forEach((pt) => {
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.life -= 0.06;
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = Math.max(0, pt.life);
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), 5, 5);
    });
    ctx.globalAlpha = 1;
  }

  function bindEvents() {
    document.getElementById('antiLerAcceptBtn')?.addEventListener('click', () => {
      window.purrSound?.playClick?.();
      open({ fromAntiLer: true, autoStart: false });
    });
    document.getElementById('antiLerSnoozeBtn')?.addEventListener('click', () => {
      window.purrSound?.playClick?.();
      snoozePrompt();
    });
    document.getElementById('antiLerDismissBtn')?.addEventListener('click', () => {
      window.purrSound?.playClick?.();
      dismissPrompt();
    });

    document.getElementById('cfgAntiLerInterval')?.addEventListener('change', (e) => {
      const anti = ensureAntiLerState();
      if (!anti) return;
      anti.intervalMin = Number(e.target.value) || 0;
      anti.due = false;
      anti.snoozeUntil = 0;
      if (anti.intervalMin === 0) {
        anti.activeMs = 0;
        hideBreakPromptCard();
      }
      updateAntiLerUI();
      bridge?.saveLocalAndSync?.();
    });

    document.getElementById('openFlexManualBtn')?.addEventListener('click', () => {
      window.purrSound?.playClick?.();
      open({ fromAntiLer: false, autoStart: false });
    });

    document.getElementById('closeFlexModalBtn')?.addEventListener('click', () => {
      window.purrSound?.playClick?.();
      close();
    });

    document.querySelectorAll('[data-flex-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.purrSound?.playClick?.();
        selectedMode = btn.dataset.flexMode;
        syncLobbyButtons();
      });
    });

    document.querySelectorAll('[data-flex-intensity]').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.purrSound?.playClick?.();
        selectedIntensity = btn.dataset.flexIntensity;
        syncLobbyButtons();
      });
    });

    document.getElementById('flexStartBtn')?.addEventListener('click', () => {
      window.purrSound?.playClick?.();
      startSession();
    });
    document.getElementById('flexSkipIntroBtn')?.addEventListener('click', () => {
      window.purrSound?.playClick?.();
      skipIntro();
    });
    document.getElementById('flexPauseBtn')?.addEventListener('click', () => {
      window.purrSound?.playClick?.();
      togglePause();
    });
    document.getElementById('flexMuteBtn')?.addEventListener('click', () => {
      bridge?.toggleMute?.();
      syncMuteButton();
    });
    document.getElementById('flexExitPlayBtn')?.addEventListener('click', () => {
      window.purrSound?.playClick?.();
      audio.stop();
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      setModalView('lobby');
    });

    document.getElementById('flexReplayBtn')?.addEventListener('click', () => {
      window.purrSound?.playClick?.();
      openedFromAntiLer = false;
      syncLobbyButtons();
      setModalView('lobby');
    });
    document.getElementById('flexBackRoomBtn')?.addEventListener('click', () => {
      window.purrSound?.playClick?.();
      close();
    });
    document.getElementById('flexGoSupportBtn')?.addEventListener('click', () => {
      window.purrSound?.playClick?.();
      close();
      bridge?.openSupportTab?.();
    });

    document.addEventListener('keydown', (e) => {
      if (!isOpen()) return;
      if (e.key === 'Escape') {
        close();
      } else if (e.key === ' ' && view === 'playing') {
        e.preventDefault();
        togglePause();
      }
    });
  }

  function init(bridgeApi) {
    bridge = bridgeApi;
    ensureAntiLerState();
    lastAntiLerTickMs = Date.now();
    bindEvents();
    updateAntiLerUI();

    const isLocalHost =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (isLocalHost && window.location.search.includes('test_antiler=1')) {
      setTimeout(() => {
        const anti = ensureAntiLerState();
        if (!anti) return;
        anti.due = true;
        anti.snoozeUntil = 0;
        anti.tutorialDone = window.location.search.includes('skip_tut=1');
        updateAntiLerUI();
        showBreakPromptCard();
      }, 500);
    }
  }

  window.purrFlex = {
    init,
    open,
    close,
    isOpen,
    tickAntiLer,
    checkBreakPrompt,
    dismissPrompt,
    snoozePrompt,
    updateAntiLerUI,
  };
})();
