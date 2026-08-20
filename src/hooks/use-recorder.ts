"use client";

import { useEffect, useRef, useState } from "react";
import { pickRecordingFormat } from "@/lib/audio";

export type RecorderState =
  | "idle"
  | "requesting"
  | "recording"
  | "stopped"
  | "error";

/**
 * MediaRecorder lifecycle. 1s timeslices so a killed recorder (iOS screen
 * lock) still yields the audio captured so far; duration comes from a wall
 * clock because webm blobs report Infinity.
 */
export function useRecorder(maxSeconds: number) {
  const [state, setState] = useState<RecorderState>("idle");
  const [seconds, setSeconds] = useState(0);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [format, setFormat] = useState<{
    mimeType: string;
    extension: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAtRef = useRef(0);
  const previewUrlRef = useRef<string | null>(null);

  function revokePreview() {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
  }

  function cleanup() {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }

  function stop() {
    if (timerRef.current) clearInterval(timerRef.current);
    const rec = recorderRef.current;
    if (rec && rec.state !== "inactive") rec.stop();
  }

  async function start() {
    const fmt = pickRecordingFormat();
    if (!fmt) {
      setError("Recording isn't supported in this browser.");
      setState("error");
      return;
    }
    setState("requesting");
    setError(null);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError("Microphone access was denied. Allow it in browser settings.");
      setState("error");
      return;
    }

    streamRef.current = stream;
    chunksRef.current = [];
    setFormat(fmt);
    setBlob(null);
    setSeconds(0);

    const rec = new MediaRecorder(stream, {
      mimeType: fmt.mimeType,
      audioBitsPerSecond: 64_000,
    });
    recorderRef.current = rec;

    rec.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    rec.onstop = () => {
      const recorded = new Blob(chunksRef.current, { type: fmt.mimeType });
      revokePreview();
      previewUrlRef.current = URL.createObjectURL(recorded);
      setBlob(recorded);
      setPreviewUrl(previewUrlRef.current);
      setState("stopped");
      cleanup();
    };
    rec.onerror = () => stop(); // finalize whatever was captured

    rec.start(1000);
    startedAtRef.current = Date.now();
    timerRef.current = setInterval(() => {
      const s = Math.floor((Date.now() - startedAtRef.current) / 1000);
      setSeconds(Math.min(s, maxSeconds));
      if (s >= maxSeconds) stop();
    }, 250);
    setState("recording");
  }

  function reset() {
    stop();
    cleanup();
    revokePreview();
    recorderRef.current = null;
    setBlob(null);
    setPreviewUrl(null);
    setSeconds(0);
    setError(null);
    setState("idle");
  }

  // iOS suspends recording on screen lock — finalize instead of losing it.
  useEffect(() => {
    const onHide = () => {
      if (
        document.visibilityState === "hidden" &&
        recorderRef.current?.state === "recording"
      ) {
        stop();
      }
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      cleanup();
      revokePreview();
      const rec = recorderRef.current;
      if (rec && rec.state !== "inactive") rec.stop();
    };
  }, []);

  return { state, seconds, blob, previewUrl, format, error, start, stop, reset };
}
