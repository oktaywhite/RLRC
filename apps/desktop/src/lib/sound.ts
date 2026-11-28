/**
 * Lightweight zero-asset Web Audio API ready-check & lobby chime.
 * Volume is clamped to [0, 1]; 0 completely mutes audio.
 */
export function playReadyCheckAlarm(volume: number): void {
  const clamped = Math.max(0, Math.min(1, volume));
  if (clamped <= 0 || typeof window === "undefined") return;

  const AudioCtx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [659.25, 880, 1046.5]; // E5 -> A5 -> C6 crisp tactical chime

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(
        clamped * 0.28,
        now + idx * 0.11 + 0.02
      );
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        now + idx * 0.11 + 0.24
      );

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.26);
    });

    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 900);
  } catch {
    // Browser autoplay policy may block before first user interaction
  }
}

export function playSocialChime(volume: number): void {
  const clamped = Math.max(0, Math.min(1, volume));
  if (clamped <= 0 || typeof window === "undefined") return;

  const AudioCtx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [587.33, 880]; // D5 -> A5 subtle social ping

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(
        clamped * 0.18,
        now + idx * 0.09 + 0.015
      );
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        now + idx * 0.09 + 0.18
      );

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.2);
    });

    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 600);
  } catch {
    // Ignore autoplay restrictions
  }
}

export function triggerDesktopNotification(title: string, body: string): void {
  if (typeof window === "undefined" || typeof Notification === "undefined") {
    return;
  }
  if (Notification.permission === "granted") {
    new Notification(title, { body });
  } else if (Notification.permission === "default") {
    void Notification.requestPermission().then((perm) => {
      if (perm === "granted") {
        new Notification(title, { body });
      }
    });
  }
}
