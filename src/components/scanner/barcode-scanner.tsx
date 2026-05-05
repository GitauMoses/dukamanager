"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

interface Props {
  onDetected: (barcode: string) => void;
  onClose: () => void;
}

declare global {
  class BarcodeDetector {
    static getSupportedFormats(): Promise<string[]>;
    constructor(options?: { formats?: string[] });
    detect(image: HTMLVideoElement | HTMLCanvasElement): Promise<Array<{ rawValue: string }>>;
  }
}

const FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "qr_code", "data_matrix"];

export function BarcodeScanner({ onDetected, onClose }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const [status, setStatus] = useState<"starting" | "scanning" | "error">("starting");
  const [errorMsg, setErrorMsg] = useState("");
  const [pending, setPending] = useState<string | null>(null); // barcode awaiting confirm
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  const confirm = useCallback(() => {
    if (pending) { onDetected(pending); setPending(null); }
  }, [pending, onDetected]);

  const retry = useCallback(() => {
    setPending(null);
    // resume rAF loop
    const vid = videoRef.current;
    if (!vid) return;
    // loop will resume in useEffect cleanup/restart — just clear pending is enough
  }, []);

  useEffect(() => {
    let alive = true;
    let paused = false; // pause loop while confirming

    async function start() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            // Lower res → faster autofocus, less blur
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        });
        if (!alive) { stream.getTracks().forEach(t => t.stop()); return; }
        streamRef.current = stream;

        const track = stream.getVideoTracks()[0];
        try {
          const caps = track.getCapabilities() as MediaTrackCapabilities & { focusMode?: string[] };
          if (caps.focusMode?.includes("continuous")) {
            await track.applyConstraints({
              advanced: [{ focusMode: "continuous" } as MediaTrackConstraintSet],
            });
          }
        } catch {}

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        if (!alive) return;
        setStatus("scanning");

        if ("BarcodeDetector" in window) {
          let formats = FORMATS;
          try {
            const supported = await BarcodeDetector.getSupportedFormats();
            formats = FORMATS.filter(f => supported.includes(f));
          } catch {}
          const detector = new BarcodeDetector({ formats });

          // Throttle: only detect every 300ms to reduce CPU + allow focus to settle
          let lastDetect = 0;

          const tick = async () => {
            if (!alive) return;
            if (paused) { rafRef.current = requestAnimationFrame(tick); return; }

            const now = Date.now();
            const vid = videoRef.current;
            if (vid && vid.readyState >= 2 && now - lastDetect > 300) {
              lastDetect = now;
              try {
                const results = await detector.detect(vid);
                if (results.length > 0 && alive && !paused) {
                  paused = true;
                  setPending(results[0].rawValue);
                  return; // stop loop — resume only on retry
                }
              } catch {}
            }
            if (alive) rafRef.current = requestAnimationFrame(tick);
          };
          rafRef.current = requestAnimationFrame(tick);

          // When pending is cleared (retry), resume loop
          const resumeLoop = () => {
            paused = false;
            rafRef.current = requestAnimationFrame(tick);
          };
          // Expose resumeLoop via a custom event on the video element
          videoRef.current?.addEventListener("duka:resume-scan", resumeLoop);

        } else {
          const { BrowserMultiFormatReader } = await import("@zxing/browser");
          if (!alive) return;
          const reader = new BrowserMultiFormatReader();
          let lastCode = "";
          let lastTime = 0;
          if (videoRef.current) {
            reader.decodeFromStream(stream, videoRef.current, (result) => {
              if (!result || paused) return;
              const code = result.getText();
              const t = Date.now();
              if (code === lastCode && t - lastTime < 1500) return;
              lastCode = code;
              lastTime = t;
              paused = true;
              setPending(code);
            });
          }
        }
      } catch (err: unknown) {
        if (!alive) return;
        const e = err as Error;
        setStatus("error");
        if (e.name === "NotAllowedError") {
          setErrorMsg("Camera permission denied. Allow camera access and reload.");
        } else if (e.name === "NotFoundError") {
          setErrorMsg("No camera found on this device.");
        } else {
          setErrorMsg("Camera unavailable — type the barcode manually.");
        }
      }
    }

    const t = setTimeout(start, 50);
    return () => {
      alive = false;
      clearTimeout(t);
      cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach(t => t.stop());
    };
  }, [onDetected]);

  // When user taps Retry, fire resume event on video element
  const handleRetry = useCallback(() => {
    setPending(null);
    setTimeout(() => {
      videoRef.current?.dispatchEvent(new Event("duka:resume-scan"));
    }, 50);
  }, []);

  const overlay = mounted && typeof document !== "undefined"
    ? createPortal(
        <div
          className="fixed inset-0 z-[9999] bg-black flex flex-col"
          style={{ isolation: "isolate" }}
        >
          <video
            ref={videoRef}
            muted
            playsInline
            autoPlay
            className="absolute inset-0 w-full h-full object-cover"
          />

          {/* ── Confirm overlay ── */}
          {pending ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center z-20 bg-black/70 gap-5 px-8">
              <p className="text-white/70 text-xs uppercase tracking-widest">Scanned barcode</p>
              <p className="font-mono text-3xl font-bold text-white tracking-wider">{pending}</p>
              <div className="flex gap-3 w-full max-w-xs">
                <button
                  type="button"
                  onClick={confirm}
                  className="flex-1 py-4 rounded-2xl bg-[#d4f227] text-black font-semibold text-base active:scale-95 transition-transform"
                >
                  ✓ Use this
                </button>
                <button
                  type="button"
                  onClick={handleRetry}
                  className="flex-1 py-4 rounded-2xl border-2 border-white/30 text-white font-medium text-base active:scale-95 transition-transform"
                >
                  ↺ Retry
                </button>
              </div>
            </div>
          ) : (
            /* ── Scanning aim overlay ── */
            status === "scanning" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <div className="absolute inset-0 bg-black/40" />
                <div className="relative w-[85vw] h-36 z-10">
                  <div className="absolute inset-0 shadow-[0_0_0_100vmax_rgba(0,0,0,0.55)]" />
                  <span className="absolute top-0 left-0 h-8 w-8 border-t-[3px] border-l-[3px] border-[#d4f227] rounded-tl" />
                  <span className="absolute top-0 right-0 h-8 w-8 border-t-[3px] border-r-[3px] border-[#d4f227] rounded-tr" />
                  <span className="absolute bottom-0 left-0 h-8 w-8 border-b-[3px] border-l-[3px] border-[#d4f227] rounded-bl" />
                  <span className="absolute bottom-0 right-0 h-8 w-8 border-b-[3px] border-r-[3px] border-[#d4f227] rounded-br" />
                  <span className="absolute inset-x-2 h-0.5 bg-[#d4f227] animate-scan rounded-full shadow-[0_0_8px_2px_rgba(212,242,39,0.6)]" />
                </div>
                <p className="mt-5 text-white/60 text-sm z-10">Hold steady · barcode inside the box</p>
              </div>
            )
          )}

          {status === "starting" && !pending && (
            <div className="absolute inset-0 flex items-center justify-center z-10">
              <p className="text-white text-base animate-pulse">Starting camera…</p>
            </div>
          )}

          {status === "error" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-8 text-center z-10">
              <p className="text-white text-sm leading-relaxed">{errorMsg}</p>
              <button type="button" onClick={onClose} className="text-xs underline text-white/60">Close</button>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 z-30 h-11 w-11 rounded-full bg-black/60 backdrop-blur flex items-center justify-center text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>,
        document.body
      )
    : null;

  return (
    <>
      {/* Mobile: fullscreen portal */}
      <div className="md:hidden">{overlay}</div>

      {/* Desktop: inline panel */}
      <div className="hidden md:block relative rounded-2xl overflow-hidden border hairline bg-black w-full" style={{ aspectRatio: "16/9", maxHeight: 300 }}>
        <video ref={videoRef} muted playsInline autoPlay className="w-full h-full object-cover" />

        {pending ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center z-20 bg-black/80 gap-4">
            <p className="text-white/60 text-xs uppercase tracking-widest">Scanned</p>
            <p className="font-mono text-2xl font-bold text-white">{pending}</p>
            <div className="flex gap-2">
              <button type="button" onClick={confirm} className="px-5 py-2.5 rounded-xl bg-[#d4f227] text-black font-semibold text-sm">✓ Use this</button>
              <button type="button" onClick={handleRetry} className="px-5 py-2.5 rounded-xl border border-white/30 text-white text-sm">↺ Retry</button>
            </div>
          </div>
        ) : status === "scanning" ? (
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
            <div className="absolute inset-0 bg-black/30" />
            <div className="relative w-80 h-28 z-10">
              <div className="absolute inset-0 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
              <span className="absolute top-0 left-0 h-6 w-6 border-t-[3px] border-l-[3px] border-[#d4f227] rounded-tl" />
              <span className="absolute top-0 right-0 h-6 w-6 border-t-[3px] border-r-[3px] border-[#d4f227] rounded-tr" />
              <span className="absolute bottom-0 left-0 h-6 w-6 border-b-[3px] border-l-[3px] border-[#d4f227] rounded-bl" />
              <span className="absolute bottom-0 right-0 h-6 w-6 border-b-[3px] border-r-[3px] border-[#d4f227] rounded-br" />
              <span className="absolute inset-x-2 h-0.5 bg-[#d4f227] animate-scan rounded-full" />
            </div>
            <p className="absolute bottom-3 text-xs text-white/60">Hold steady · barcode inside the box</p>
          </div>
        ) : status === "starting" ? (
          <div className="absolute inset-0 flex items-center justify-center bg-black/60">
            <p className="text-white text-sm animate-pulse">Starting camera…</p>
          </div>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center bg-black">
            <p className="text-white/90 text-sm">{errorMsg}</p>
            <button type="button" onClick={onClose} className="text-xs underline text-white/50">Close</button>
          </div>
        )}

        <button type="button" onClick={onClose} className="absolute top-2.5 right-2.5 z-30 h-8 w-8 rounded-full bg-black/60 flex items-center justify-center text-white">
          <X className="h-4 w-4" />
        </button>
      </div>
    </>
  );
}
