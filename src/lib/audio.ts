/**
 * Recording format selection. audio/mp4 (AAC) first: iOS Safari can't PLAY
 * webm/opus, so mp4-first makes every clip playable on every device. Whisper
 * accepts both — but infers the codec from the FILENAME extension, so the
 * upload path must always carry the right extension.
 */
const CANDIDATES = [
  { mimeType: "audio/mp4", extension: "m4a" },
  { mimeType: "audio/webm;codecs=opus", extension: "webm" },
  { mimeType: "audio/webm", extension: "webm" },
] as const;

export function pickRecordingFormat(): {
  mimeType: string;
  extension: string;
} | null {
  if (typeof MediaRecorder === "undefined") return null;
  for (const candidate of CANDIDATES) {
    if (MediaRecorder.isTypeSupported(candidate.mimeType)) return candidate;
  }
  return null;
}

/** iPadOS reports MacIntel + touch, hence the second clause. */
export function isIOS(): boolean {
  if (typeof navigator === "undefined") return false;
  return (
    /iP(hone|ad|od)/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

type SpeechRecognitionCtor = new () => unknown;

/**
 * Web Speech API availability. Treated as unavailable on iOS regardless of the
 * constructor existing — Safari's implementation drops sessions and misbehaves
 * in standalone PWAs, and Record → Whisper is the primary path there anyway.
 */
export function getSpeechRecognition(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined" || isIOS()) return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}
