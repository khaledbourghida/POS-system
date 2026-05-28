// Sound feedback using Web Audio API — no audio files needed
let audioCtx = null;

function getAudioContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

function playTone(frequency, duration = 100, volume = 0.08, type = 'sine') {
  try {
    const ctx = getAudioContext();
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
    gainNode.gain.setValueAtTime(volume, ctx.currentTime);
    // Fade out to prevent click
    gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration / 1000);

    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);

    oscillator.start(ctx.currentTime);
    oscillator.stop(ctx.currentTime + duration / 1000);
  } catch (e) {
    // Audio not available — silently fail
  }
}

export const sounds = {
  // Short pleasant beep for successful scan
  scan: () => playTone(880, 80, 0.06),

  // Two-tone success for payment complete
  success: () => {
    playTone(880, 100, 0.06);
    setTimeout(() => playTone(1320, 150, 0.06), 120);
  },

  // Low buzz for errors
  error: () => playTone(220, 250, 0.08, 'square'),

  // Soft click for button presses
  click: () => playTone(600, 30, 0.03),

  // Warning tone
  warning: () => {
    playTone(440, 150, 0.06);
    setTimeout(() => playTone(440, 150, 0.06), 200);
  },
};

export default sounds;
