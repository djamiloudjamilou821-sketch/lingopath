import { langCodeToBcp47 } from "@/lib/utils";

let audioCtx: AudioContext | null = null;
const ttsBlobCache = new Map<string, string>();

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => undefined);
  }
  return audioCtx;
}

/** Play a cheerful ascending chime on correct answers */
export function playCorrectSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99];
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now + idx * 0.06);
    gain.gain.setValueAtTime(0.14, now + idx * 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + idx * 0.06);
    osc.stop(now + idx * 0.06 + 0.26);
  });
}

/** Play a gentle descending buzz on wrong answers */
export function playWrongSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(220, now);
  osc.frequency.linearRampToValueAtTime(155, now + 0.22);
  gain.gain.setValueAtTime(0.09, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.28);
}

/** Play celebratory fanfare on lesson complete */
export function playLessonCompleteSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now + idx * 0.09);
    gain.gain.setValueAtTime(0.16, now + idx * 0.09);
    gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.4);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + idx * 0.09);
    osc.stop(now + idx * 0.09 + 0.42);
  });
}

/**
 * Plays TTS audio via server route /api/tts when configured, with automatic
 * in-memory caching and fallback to browser speechSynthesis API.
 */
export async function speakText(
  text: string,
  courseCode: string,
  slow = false
): Promise<void> {
  if (typeof window === "undefined" || !text.trim()) return;

  const cacheKey = `${courseCode}:${slow ? "slow" : "normal"}:${text}`;
  const cachedUrl = ttsBlobCache.get(cacheKey);
  if (cachedUrl) {
    const audio = new Audio(cachedUrl);
    audio.playbackRate = slow ? 0.72 : 1;
    try {
      await audio.play();
      return;
    } catch {
      // Fall through to browser speechSynthesis
    }
  }

  if (navigator.onLine) {
    try {
      const response = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          lang: courseCode,
          speed: slow ? "slow" : "normal",
        }),
      });

      if (response.ok && response.headers.get("content-type")?.includes("audio/")) {
        const blob = await response.blob();
        const objectUrl = URL.createObjectURL(blob);
        ttsBlobCache.set(cacheKey, objectUrl);
        const audio = new Audio(objectUrl);
        await audio.play();
        return;
      }
    } catch {
      // Gracefully fall back to browser Web Speech API
    }
  }

  // Browser speechSynthesis fallback
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = langCodeToBcp47(courseCode);
    utterance.rate = slow ? 0.65 : 0.95;
    utterance.pitch = 1;
    window.speechSynthesis.speak(utterance);
  }
}
