import confetti from 'canvas-confetti';

// Audio Context Singleton for instant, zero-latency Web Audio sound effects
let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/**
 * Gentle, crisp sound effect on button clicks / tab switches
 */
export function playClickSound() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    const now = ctx.currentTime;
    osc.frequency.setValueAtTime(600, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.04);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.04);
  } catch (err) {
    // Graceful fallback if audio is blocked
  }
}

/**
 * Harmonious, uplifting chime on task completion (e.g. invoice created, payment verified, product added)
 */
export function playTaskSuccessSound() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6 major chord
    const now = ctx.currentTime;

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);

      const noteTime = now + idx * 0.06;
      gain.gain.setValueAtTime(0.0001, noteTime);
      gain.gain.exponentialRampToValueAtTime(0.12, noteTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, noteTime + 0.35);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(noteTime);
      osc.stop(noteTime + 0.36);
    });
  } catch (err) {
    // Graceful fallback
  }
}

/**
 * Soft subtle notification ping
 */
export function playNotificationSound() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now); // A5
    osc.frequency.setValueAtTime(1174.66, now + 0.08); // D6

    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.25);
  } catch (err) {
    // Graceful fallback
  }
}

/**
 * Crisp, ultra-fast retail POS barcode scan success beep (like Honeywell/Zebra POS scanner)
 */
export function playBarcodeSuccessSound() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    // High-pitched bright, crisp retail laser scanner chirp (2100Hz -> 2400Hz)
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2100, now);
    osc.frequency.exponentialRampToValueAtTime(2450, now + 0.04);
    osc.frequency.exponentialRampToValueAtTime(2200, now + 0.08);

    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.09);

    triggerHaptic('light');
  } catch (err) {
    // Graceful audio fallback
  }
}

/**
 * Quirky / weird error sound ("thoda sa azeeb bazega") when barcode scan fails or product is not found.
 * A comical, dissonant descending double-buzz ("wonk-wop" / "bzz-wuh") that is immediately recognizable.
 */
export function playBarcodeErrorSound() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // Tone 1: Clashing low dissonant sawtooth buzz (first weird "boop")
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(230, now);
    osc1.frequency.exponentialRampToValueAtTime(110, now + 0.12);

    gain1.gain.setValueAtTime(0.18, now);
    gain1.gain.exponentialRampToValueAtTime(0.01, now + 0.12);

    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.13);

    // Tone 2: Dissonant square wave secondary weird "wobble-wump" tone right after
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'square';
    const t2 = now + 0.13;
    osc2.frequency.setValueAtTime(175, t2);
    osc2.frequency.exponentialRampToValueAtTime(65, t2 + 0.18); // deep comic downward dive

    gain2.gain.setValueAtTime(0.16, t2);
    gain2.gain.exponentialRampToValueAtTime(0.001, t2 + 0.19);

    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(t2);
    osc2.stop(t2 + 0.2);

    triggerHaptic('warning');
  } catch (err) {
    // Graceful audio fallback
  }
}

/**
 * Multi-directional celebratory confetti burst
 */
export function triggerConfetti(origin?: { x: number; y: number }) {
  try {
    // Central cannon
    confetti({
      particleCount: 50,
      spread: 70,
      origin: origin || { y: 0.65 },
      colors: ['#0984E3', '#00CEC9', '#00B894', '#FDCB6E', '#6C5CE7', '#E84393'],
      ticks: 200,
      gravity: 0.9,
      scalar: 1.1,
    });

    // Secondary side bursts
    setTimeout(() => {
      confetti({
        particleCount: 35,
        angle: 60,
        spread: 55,
        origin: { x: 0.1, y: 0.7 },
        colors: ['#0984E3', '#00CEC9', '#FDCB6E'],
      });
      confetti({
        particleCount: 35,
        angle: 120,
        spread: 55,
        origin: { x: 0.9, y: 0.7 },
        colors: ['#00B894', '#6C5CE7', '#0984E3'],
      });
    }, 120);
  } catch (err) {
    // Graceful fallback
  }
}

/**
 * Theatrical Grand Curtain Fireworks — Multi-phase explosive burst with gold & royal colors
 */
export function triggerCurtainFireworks() {
  try {
    // Phase 1: Dual corner cannons
    confetti({
      particleCount: 70,
      angle: 60,
      spread: 65,
      origin: { x: 0, y: 0.75 },
      colors: ['#F59E0B', '#FBBF24', '#0984E3', '#00CEC9', '#FFFFFF'],
      ticks: 250,
      scalar: 1.2,
    });
    confetti({
      particleCount: 70,
      angle: 120,
      spread: 65,
      origin: { x: 1, y: 0.75 },
      colors: ['#F59E0B', '#10B981', '#0984E3', '#00CEC9', '#FFFFFF'],
      ticks: 250,
      scalar: 1.2,
    });

    // Phase 2: Center sky shower (golden stars)
    setTimeout(() => {
      confetti({
        particleCount: 90,
        spread: 100,
        origin: { x: 0.5, y: 0.4 },
        colors: ['#F59E0B', '#FCD34D', '#F43F5E', '#10B981', '#6366F1'],
        ticks: 280,
        gravity: 0.8,
        scalar: 1.25,
      });
    }, 350);

    // Phase 3: Finale ground streamers
    setTimeout(() => {
      confetti({
        particleCount: 45,
        spread: 75,
        origin: { x: 0.5, y: 0.65 },
        colors: ['#00CEC9', '#0984E3', '#F59E0B'],
      });
    }, 700);
  } catch (err) {
    // Fallback
  }
}

/**
 * Majestic Royal Fanfare Sound for Curtain Opening and VIP Plan Unlocks
 */
export function playRoyalFanfareSound() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    // Harmonic fanfare sequence: G4 -> C5 -> E5 -> G5 -> C6 (Royal Major Chord Arpeggio)
    const notes = [
      { freq: 392.0, time: 0.0, dur: 0.14 },    // G4
      { freq: 523.25, time: 0.12, dur: 0.15 },  // C5
      { freq: 659.25, time: 0.24, dur: 0.18 },  // E5
      { freq: 783.99, time: 0.38, dur: 0.35 },  // G5
      { freq: 1046.5, time: 0.56, dur: 0.75 },  // C6 (Triumphant hold)
    ];

    const now = ctx.currentTime;

    notes.forEach((n) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      // Brass-like rich harmonic overtone mix
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.freq, now + n.time);

      const noteStart = now + n.time;
      gain.gain.setValueAtTime(0.0001, noteStart);
      gain.gain.exponentialRampToValueAtTime(0.18, noteStart + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, noteStart + n.dur);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(noteStart);
      osc.stop(noteStart + n.dur);
    });
  } catch (err) {
    // Graceful fallback
  }
}

/**
 * Theatrical Velvet Curtain Opening Swoosh Effect
 */
export function playCurtainOpeningSound() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.4);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.9);

    gain.gain.setValueAtTime(0.01, now);
    gain.gain.exponentialRampToValueAtTime(0.14, now + 0.3);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.95);
  } catch (err) {
    // Fallback
  }
}

/**
 * Crisp metallic gold coins ringing for payments / cash transactions
 */
export function playCoinSound() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    [1200, 1600, 2400].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.04);

      const t = now + idx * 0.04;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(t);
      osc.stop(t + 0.24);
    });
  } catch (err) {
    // Fallback
  }
}

/**
 * Satisfying rubber stamp thud & chime for invoice generation and approval
 */
export function playSuccessStampSound() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // Low stamp thud
    const thudOsc = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thudOsc.type = 'triangle';
    thudOsc.frequency.setValueAtTime(110, now);
    thudOsc.frequency.exponentialRampToValueAtTime(45, now + 0.08);

    thudGain.gain.setValueAtTime(0.2, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    thudOsc.connect(thudGain);
    thudGain.connect(ctx.destination);
    thudOsc.start(now);
    thudOsc.stop(now + 0.1);

    // High golden chime following stamp
    setTimeout(() => {
      playTaskSuccessSound();
    }, 60);
  } catch (err) {
    // Fallback
  }
}

/**
 * Trigger subtle device vibration if supported
 */
export function triggerHaptic(type: 'light' | 'success' | 'warning' = 'light') {
  if (typeof window !== 'undefined' && 'vibrate' in navigator) {
    try {
      if (type === 'light') {
        navigator.vibrate(15);
      } else if (type === 'success') {
        navigator.vibrate([20, 40, 30]);
      } else if (type === 'warning') {
        navigator.vibrate([40, 30, 40]);
      }
    } catch {
      // Ignore vibration error
    }
  }
}

/**
 * All-in-one celebration for major tasks:
 * Invoice generation, payment verification, stock add, customer onboard
 */
export function celebrateTaskCompletion(message?: string) {
  triggerConfetti();
  playTaskSuccessSound();
  triggerHaptic('success');

  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(
        new CustomEvent('vyaparise_celebration', {
          detail: {
            message: message || 'Work Completed Successfully! / कार्य सफलतापूर्वक पूर्ण हुआ',
            timestamp: Date.now(),
          },
        })
      );
    } catch {
      // Ignore
    }
  }
}
