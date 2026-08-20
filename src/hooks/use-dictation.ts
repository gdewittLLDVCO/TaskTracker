"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { getSpeechRecognition } from "@/lib/audio";

/* Minimal Web Speech typings — the lib.dom ones are still not standard. */
type SpeechResultEvent = {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
};
type Recognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: SpeechResultEvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start: () => void;
  stop: () => void;
};

/**
 * Live dictation via the Web Speech API. Unsupported (and hidden) on iOS —
 * see getSpeechRecognition(). Chrome ends sessions every ~60s, so we
 * auto-restart until the user taps stop.
 */
const emptySubscribe = () => () => {};

export function useDictation() {
  // SSR-safe feature detect: server snapshot is false, so hydration matches.
  const supported = useSyncExternalStore(
    emptySubscribe,
    () => getSpeechRecognition() !== null,
    () => false,
  );
  const [listening, setListening] = useState(false);
  const [finalText, setFinalText] = useState("");
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<Recognition | null>(null);
  const stopRequestedRef = useRef(false);

  function start() {
    const Ctor = getSpeechRecognition();
    if (!Ctor) return;
    setError(null);
    const rec = new Ctor() as Recognition;
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = "en-US";

    rec.onresult = (e) => {
      let interimStr = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const result = e.results[i];
        const text = result[0].transcript;
        if (result.isFinal) {
          setFinalText((t) => (t ? `${t} ` : "") + text.trim());
        } else {
          interimStr += text;
        }
      }
      setInterim(interimStr);
    };
    rec.onend = () => {
      if (!stopRequestedRef.current) {
        try {
          rec.start(); // Chrome kills sessions ~60s in; keep going
        } catch {
          setListening(false);
        }
      } else {
        setListening(false);
      }
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "audio-capture") {
        stopRequestedRef.current = true;
        setListening(false);
        setError("Microphone access was denied.");
      }
      // "no-speech"/"aborted" are routine — onend's restart handles them.
    };

    stopRequestedRef.current = false;
    recognitionRef.current = rec;
    rec.start();
    setListening(true);
  }

  function stop() {
    stopRequestedRef.current = true;
    recognitionRef.current?.stop();
    setInterim("");
  }

  function reset() {
    stop();
    setFinalText("");
    setInterim("");
    setError(null);
  }

  useEffect(() => () => stop(), []);

  return {
    supported,
    listening,
    finalText,
    setFinalText,
    interim,
    error,
    start,
    stop,
    reset,
  };
}
