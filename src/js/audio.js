(function (global) {
  'use strict';
  const NS = (global.FUTURISMO = global.FUTURISMO || {});

// Pure procedural Web Audio API sound engine (zero external audio files)
// Classroom & projector friendly: clean, melodic, gentle volume envelopes.

const MUTE_STORAGE_KEY = 'ee_ana_franco_2050_muted';
const MASTER_VOLUME = 0.24;

// Uplifting futuristic C-major pentatonic scale across 3 octaves (Hz)
const STAIR_SCALE_HZ = [
  261.63, 293.66, 329.63, 392.0, 440.0,
  523.25, 587.33, 659.25, 783.99, 880.0,
  1046.5, 1174.66, 1318.51, 1567.98, 1760.0,
];

function createAudioEngine() {
  let ctx = null;
  let masterGain = null;
  let noiseBuffer = null;
  let muted = false;

  try {
    muted = localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
  } catch {
    muted = false;
  }

  function ensureContext() {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!ctx) {
      try {
        ctx = new AudioCtx();
        masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(muted ? 0 : MASTER_VOLUME, ctx.currentTime);
        masterGain.connect(ctx.destination);
      } catch {
        ctx = null;
        masterGain = null;
        return null;
      }
    }
    return ctx;
  }

  function getNoiseBuffer(audioCtx) {
    if (noiseBuffer && noiseBuffer.sampleRate === audioCtx.sampleRate) {
      return noiseBuffer;
    }
    const length = Math.floor(audioCtx.sampleRate * 1.5);
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      // Soft pink-ish tilt for pleasant non-harsh swooshes
      data[i] = (lastOut + 0.08 * white) / 1.08;
      lastOut = data[i];
    }
    noiseBuffer = buffer;
    return buffer;
  }

  function readyToPlay() {
    if (muted) return null;
    const audioCtx = ensureContext();
    if (!audioCtx || !masterGain) return null;
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(audioCtx, {
    type = 'sine',
    freqStart,
    freqEnd = freqStart,
    startTime,
    duration,
    gainPeak = 0.25,
    attack = 0.01,
  }) {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, startTime);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + duration);
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(gainPeak, startTime + Math.min(attack, duration * 0.4));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(masterGain);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  function unlock() {
    try {
      const audioCtx = ensureContext();
      if (!audioCtx) return;
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
      // Silent 1-sample unlock nudge for mobile Safari / iOS
      const buf = audioCtx.createBuffer(1, 1, 22050);
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      src.connect(audioCtx.destination);
      src.start(0);
    } catch {
      // Fail silently
    }
  }

  function toggleMute() {
    muted = !muted;
    try {
      localStorage.setItem(MUTE_STORAGE_KEY, String(muted));
    } catch {
      // Ignore storage errors
    }
    try {
      if (ctx && masterGain) {
        const now = ctx.currentTime;
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setValueAtTime(masterGain.gain.value, now);
        masterGain.gain.linearRampToValueAtTime(muted ? 0 : MASTER_VOLUME, now + 0.06);
      }
    } catch {
      // Fail silently
    }
    return muted;
  }

  function isMuted() {
    return muted;
  }

  function playClick() {
    try {
      const audioCtx = readyToPlay();
      if (!audioCtx) return;
      const now = audioCtx.currentTime;
      playTone(audioCtx, {
        type: 'triangle',
        freqStart: 780,
        freqEnd: 1120,
        startTime: now,
        duration: 0.055,
        gainPeak: 0.18,
        attack: 0.006,
      });
    } catch {
      // Fail silently
    }
  }

  function playCalendarTick(progress01 = 0) {
    try {
      const audioCtx = readyToPlay();
      if (!audioCtx) return;
      const p = Math.max(0, Math.min(1, Number(progress01) || 0));
      const now = audioCtx.currentTime;

      // Crisp mechanical flip transient + rising holographic harmonic
      const baseFreq = 320 + p * 640;
      playTone(audioCtx, {
        type: 'triangle',
        freqStart: baseFreq,
        freqEnd: baseFreq * 1.18,
        startTime: now,
        duration: 0.05,
        gainPeak: 0.16,
        attack: 0.004,
      });
      playTone(audioCtx, {
        type: 'sine',
        freqStart: baseFreq * 2,
        freqEnd: baseFreq * 2.05,
        startTime: now + 0.008,
        duration: 0.065,
        gainPeak: 0.08,
        attack: 0.005,
      });
    } catch {
      // Fail silently
    }
  }

  function playTimeWarp() {
    try {
      const audioCtx = readyToPlay();
      if (!audioCtx) return;
      const now = audioCtx.currentTime;

      // Warm sub-bass temporal swell
      playTone(audioCtx, {
        type: 'sine',
        freqStart: 72,
        freqEnd: 164,
        startTime: now,
        duration: 1.35,
        gainPeak: 0.34,
        attack: 0.28,
      });

      // Filtered noise portal whoosh
      const src = audioCtx.createBufferSource();
      src.buffer = getNoiseBuffer(audioCtx);
      const filter = audioCtx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(2.6, now);
      filter.frequency.setValueAtTime(240, now);
      filter.frequency.exponentialRampToValueAtTime(2400, now + 0.72);
      filter.frequency.exponentialRampToValueAtTime(520, now + 1.45);

      const nGain = audioCtx.createGain();
      nGain.gain.setValueAtTime(0.0001, now);
      nGain.gain.linearRampToValueAtTime(0.45, now + 0.38);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);

      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(masterGain);
      src.start(now);
      src.stop(now + 1.48);

      // Shimmering sci-fi fifth chord (C5 - G5 - D6)
      [523.25, 783.99, 1174.66].forEach((freq, idx) => {
        playTone(audioCtx, {
          type: 'sine',
          freqStart: freq * 0.94,
          freqEnd: freq,
          startTime: now + 0.14 + idx * 0.09,
          duration: 1.05,
          gainPeak: 0.11,
          attack: 0.16,
        });
      });
    } catch {
      // Fail silently
    }
  }

  function playStairStep(stepIndex = 0, totalSteps = 21) {
    try {
      const audioCtx = readyToPlay();
      if (!audioCtx) return;
      const now = audioCtx.currentTime;
      const safeTotal = Math.max(1, Number(totalSteps) || 21);
      const clamped = Math.max(0, Math.min(safeTotal - 1, Number(stepIndex) || 0));
      const scaleIdx = Math.min(
        STAIR_SCALE_HZ.length - 1,
        Math.round((clamped / Math.max(1, safeTotal - 1)) * (STAIR_SCALE_HZ.length - 1)),
      );
      const freq = STAIR_SCALE_HZ[scaleIdx];

      // Crystalline marimba / glass bell step tone
      playTone(audioCtx, {
        type: 'sine',
        freqStart: freq,
        freqEnd: freq,
        startTime: now,
        duration: 0.34,
        gainPeak: 0.24,
        attack: 0.008,
      });
      playTone(audioCtx, {
        type: 'triangle',
        freqStart: freq * 2,
        freqEnd: freq * 2,
        startTime: now,
        duration: 0.16,
        gainPeak: 0.07,
        attack: 0.005,
      });
    } catch {
      // Fail silently
    }
  }

  function playDoorOpen() {
    try {
      const audioCtx = readyToPlay();
      if (!audioCtx) return;
      const now = audioCtx.currentTime;

      // Pneumatic futuristic bulkhead slide
      const src = audioCtx.createBufferSource();
      src.buffer = getNoiseBuffer(audioCtx);
      const filter = audioCtx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(2.2, now);
      filter.frequency.setValueAtTime(1450, now);
      filter.frequency.exponentialRampToValueAtTime(380, now + 0.42);

      const nGain = audioCtx.createGain();
      nGain.gain.setValueAtTime(0.0001, now);
      nGain.gain.linearRampToValueAtTime(0.32, now + 0.06);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);

      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(masterGain);
      src.start(now);
      src.stop(now + 0.48);

      // Ascending lab entry chime (E4 -> B4 -> E5)
      playTone(audioCtx, {
        type: 'sine',
        freqStart: 329.63,
        startTime: now + 0.03,
        duration: 0.22,
        gainPeak: 0.18,
      });
      playTone(audioCtx, {
        type: 'sine',
        freqStart: 493.88,
        startTime: now + 0.11,
        duration: 0.26,
        gainPeak: 0.2,
      });
      playTone(audioCtx, {
        type: 'triangle',
        freqStart: 659.25,
        startTime: now + 0.19,
        duration: 0.32,
        gainPeak: 0.12,
      });
    } catch {
      // Fail silently
    }
  }

  function playDoorClose() {
    try {
      const audioCtx = readyToPlay();
      if (!audioCtx) return;
      const now = audioCtx.currentTime;

      // Soft pneumatic seal
      const src = audioCtx.createBufferSource();
      src.buffer = getNoiseBuffer(audioCtx);
      const filter = audioCtx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(2.0, now);
      filter.frequency.setValueAtTime(420, now);
      filter.frequency.exponentialRampToValueAtTime(1050, now + 0.28);

      const nGain = audioCtx.createGain();
      nGain.gain.setValueAtTime(0.0001, now);
      nGain.gain.linearRampToValueAtTime(0.24, now + 0.05);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);

      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(masterGain);
      src.start(now);
      src.stop(now + 0.34);

      // Gentle descending two-tone lock (A4 -> E4)
      playTone(audioCtx, {
        type: 'sine',
        freqStart: 440,
        startTime: now,
        duration: 0.16,
        gainPeak: 0.16,
      });
      playTone(audioCtx, {
        type: 'sine',
        freqStart: 329.63,
        startTime: now + 0.09,
        duration: 0.22,
        gainPeak: 0.18,
      });
    } catch {
      // Fail silently
    }
  }

  function playCelebration() {
    try {
      const audioCtx = readyToPlay();
      if (!audioCtx) return;
      const now = audioCtx.currentTime;

      // Bright celebratory sci-fi fanfare arpeggio (C5 E5 G5 B5 C6 E6)
      const notes = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51];
      notes.forEach((freq, i) => {
        const t = now + i * 0.095;
        playTone(audioCtx, {
          type: 'sine',
          freqStart: freq,
          startTime: t,
          duration: i === notes.length - 1 ? 1.15 : 0.45,
          gainPeak: 0.2,
          attack: 0.012,
        });
        playTone(audioCtx, {
          type: 'triangle',
          freqStart: freq * 1.5,
          startTime: t + 0.02,
          duration: 0.28,
          gainPeak: 0.06,
          attack: 0.01,
        });
      });

      // Warm sustained resolution chord (C4 + G4)
      playTone(audioCtx, {
        type: 'sine',
        freqStart: 261.63,
        startTime: now + 0.38,
        duration: 1.4,
        gainPeak: 0.18,
        attack: 0.18,
      });
      playTone(audioCtx, {
        type: 'sine',
        freqStart: 392.0,
        startTime: now + 0.42,
        duration: 1.35,
        gainPeak: 0.14,
        attack: 0.18,
      });
    } catch {
      // Fail silently
    }
  }

  function playFootstep() {
    try {
      const audioCtx = readyToPlay();
      if (!audioCtx) return;
      const now = audioCtx.currentTime;

      const triggerSingleStep = (startTime, intensity, pitchOffset) => {
        // Subtle warm low-thud (heel strike on futuristic walkway)
        playTone(audioCtx, {
          type: 'sine',
          freqStart: 132 * pitchOffset,
          freqEnd: 46 * pitchOffset,
          startTime,
          duration: 0.095,
          gainPeak: 0.16 * intensity,
          attack: 0.005,
        });

        // Soft tactile composite floor tap
        playTone(audioCtx, {
          type: 'triangle',
          freqStart: 420 * pitchOffset,
          freqEnd: 210 * pitchOffset,
          startTime: startTime + 0.004,
          duration: 0.036,
          gainPeak: 0.055 * intensity,
          attack: 0.003,
        });

        // Micro filtered air/sole scuff transient
        const src = audioCtx.createBufferSource();
        src.buffer = getNoiseBuffer(audioCtx);
        const filter = audioCtx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.setValueAtTime(1.8, startTime);
        filter.frequency.setValueAtTime(1350 * pitchOffset, startTime);
        filter.frequency.exponentialRampToValueAtTime(520, startTime + 0.055);

        const nGain = audioCtx.createGain();
        nGain.gain.setValueAtTime(0.0001, startTime);
        nGain.gain.linearRampToValueAtTime(0.11 * intensity, startTime + 0.008);
        nGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.06);

        src.connect(filter);
        filter.connect(nGain);
        nGain.connect(masterGain);
        src.start(startTime);
        src.stop(startTime + 0.07);
      };

      // Natural twin-step walking cadence
      triggerSingleStep(now, 1.0, 1.0);
      triggerSingleStep(now + 0.175, 0.72, 0.92);
    } catch {
      // Fail silently
    }
  }

  function playCameraTurn(direction = 'left') {
    try {
      const audioCtx = readyToPlay();
      if (!audioCtx) return;
      const now = audioCtx.currentTime;
      const isRight = String(direction || '').toLowerCase() === 'right';
      const pitchMul = isRight ? 1.14 : 0.94;
      const duration = 0.36;

      // Optional subtle stereo spatial panner
      let targetNode = masterGain;
      if (typeof audioCtx.createStereoPanner === 'function') {
        const panner = audioCtx.createStereoPanner();
        panner.pan.setValueAtTime(0, now);
        panner.pan.linearRampToValueAtTime(isRight ? 0.28 : -0.28, now + duration * 0.65);
        panner.pan.linearRampToValueAtTime(0, now + duration);
        panner.connect(masterGain);
        targetNode = panner;
      }

      // Sleek air-whoosh sweep
      const src = audioCtx.createBufferSource();
      src.buffer = getNoiseBuffer(audioCtx);
      const filter = audioCtx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(2.4, now);
      filter.frequency.setValueAtTime(340 * pitchMul, now);
      filter.frequency.exponentialRampToValueAtTime(980 * pitchMul, now + 0.16);
      filter.frequency.exponentialRampToValueAtTime(420 * pitchMul, now + duration);

      const nGain = audioCtx.createGain();
      nGain.gain.setValueAtTime(0.0001, now);
      nGain.gain.linearRampToValueAtTime(0.2, now + 0.09);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(targetNode);
      src.start(now);
      src.stop(now + duration + 0.03);

      // Gentle optical gimbal servo purr
      const osc = audioCtx.createOscillator();
      const sGain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(235 * pitchMul, now);
      osc.frequency.exponentialRampToValueAtTime(325 * pitchMul, now + 0.2);
      osc.frequency.exponentialRampToValueAtTime(270 * pitchMul, now + duration);

      sGain.gain.setValueAtTime(0.0001, now);
      sGain.gain.linearRampToValueAtTime(0.065, now + 0.07);
      sGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(sGain);
      sGain.connect(targetNode);
      osc.start(now);
      osc.stop(now + duration + 0.03);
    } catch {
      // Fail silently
    }
  }

  return {
    unlock,
    toggleMute,
    isMuted,
    playClick,
    playCalendarTick,
    playTimeWarp,
    playStairStep,
    playDoorOpen,
    playDoorClose,
    playCelebration,
    playFootstep,
    playCameraTurn,
  };
}

const audioEngine = createAudioEngine();

  NS.audioEngine = audioEngine;
})(window);
