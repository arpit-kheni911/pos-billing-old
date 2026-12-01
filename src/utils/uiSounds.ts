type UiSound = "toggle" | "foodReady";

let sharedContext: AudioContext | null = null;

function getAudioContext() {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as typeof window & { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedContext) sharedContext = new AudioCtx();
  return sharedContext;
}

function playTone(
  ctx: AudioContext,
  {
    frequency,
    duration,
    startAt = 0,
    type = "sine",
    gain = 0.08,
  }: {
    frequency: number;
    duration: number;
    startAt?: number;
    type?: OscillatorType;
    gain?: number;
  },
) {
  const oscillator = ctx.createOscillator();
  const amp = ctx.createGain();
  const when = ctx.currentTime + startAt;

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, when);

  amp.gain.setValueAtTime(0.0001, when);
  amp.gain.exponentialRampToValueAtTime(gain, when + 0.01);
  amp.gain.exponentialRampToValueAtTime(0.0001, when + duration);

  oscillator.connect(amp);
  amp.connect(ctx.destination);
  oscillator.start(when);
  oscillator.stop(when + duration + 0.02);
}

/** Short UI sounds. Safe to call repeatedly. */
export function playUiSound(kind: UiSound) {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      void ctx.resume();
    }

    if (kind === "toggle") {
      playTone(ctx, {
        frequency: 880,
        duration: 0.07,
        type: "triangle",
        gain: 0.06,
      });
      return;
    }

    playTone(ctx, {
      frequency: 660,
      duration: 0.1,
      type: "sine",
      gain: 0.08,
    });
    playTone(ctx, {
      frequency: 880,
      duration: 0.14,
      startAt: 0.08,
      type: "sine",
      gain: 0.07,
    });
  } catch {
    // Ignore autoplay / AudioContext failures in restricted browsers.
  }
}

export function playToggleSound() {
  playUiSound("toggle");
}
