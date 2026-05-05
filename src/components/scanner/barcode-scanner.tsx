"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

interface Props {
  onDetected: (barcode: string) => void;
  onClose: () => void;
}

declare global {
  // eslint-disable-next-line no-var
  var BarcodeDetector: {
    new(opts?: { formats?: string[] }): {
      detect(source: HTMLVideoElement): Promise<{ rawValue: string; format: string }[]>;
    };
    getSupportedFormats(): Promise<string[]>;
  };
}

const FORMATS = [
  "ean_13", "ean_8", "upc_a", "upc_e",
  "code_128", "code_39", "qr_code", "data_matrix",
];

export function BarcodeScanner({ onDetected, onClose }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const [status, setStatus] = useState<"starting" | "scanning" | "error">("starting");
  const [errorMsg, setErrorMsg] = useState("");
  // Confirmation state (only shown when needed)
  const [confirmCode, setConfirmCode] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  const stopStream = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
  }, []);

  const handleClose = useCallback(() => {
    stopStream();
    onClose();
  }, [stopStream, onClose]);

  const fire = useCallback((code: string) => {
    stopStream();
    onDetected(code);
  }, [stopStream, onDetected]);

  useEffect(() => {
    if (!mounted) return;
    let alive = true;

    async function start() {
      // Give the portal a frame to paint
      await new Promise(r => requestAnimationFrame(r));
      if (!alive) return;

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width:  { ideal: 1280 },
            height: { ideal: 720 },
          },
        });
        if (!alive) { stream.getTracks().forEach(t => t.stop()); return; }
        streamRef.current = stream;

        // Continuous autofocus if supported
        const track = stream.getVideoTracks()[0];
        try {
          const caps = track.getCapabilities() as MediaTrackCapabilities & { focusMode?: string[] };
          if (caps.focusMode?.includes("continuous")) {
            await track.applyConstraints({
              advanced: [{ focusMode: "continuous" } as MediaTrackConstraintSet],
            });
          }
        } catch { /* camera may not support it */ }

        const vid = videoRef.current;
        if (!vid) return;
        vid.srcObject = stream;
        await vid.play();
        if (!alive) return;
        setStatus("scanning");

        // ── Scan loop ─────────────────────────────────────────────
        let lastCode = "";
        let consecutiveCount = 0;
        let totalScans = 0;
        let scansSinceReset = 0;

        if ("BarcodeDetector" in window) {
          // Native Android / Chrome — fastest and most accurate
          let supportedFormats = FORMATS;
          try {
            const sup = await globalThis.BarcodeDetector.getSupportedFormats();
            supportedFormats = FORMATS.filter(f => sup.includes(f));
          } catch {}
          const detector = new globalThis.BarcodeDetector({ formats: supportedFormats });

          // Throttle: run detection every ~150ms (not every frame)
          let lastDetectAt = 0;

          const tick = async () => {
            if (!alive) return;
            const now = Date.now();

            if (vid.readyState >= 2 && now - lastDetectAt > 150) {
              lastDetectAt = now;
              try {
                const results = await detector.detect(vid);
                if (results.length > 0 && alive) {
                  const code = results[0].rawValue;
                  totalScans++;
                  scansSinceReset++;

                  if (code === lastCode) {
                    consecutiveCount++;
                  } else {
                    lastCode = code;
                    consecutiveCount = 1;
                    scansSinceReset = 1;
                  }

                  // 2 consecutive identical reads → fire immediately, no confirmation
                  if (consecutiveCount >= 2) {
                    cancelAnimationFrame(rafRef.current);
                    fire(code);
                    return;
                  }

                  // 10 total scans without 2 consecutive matches → show confirmation
                  // (prevents getting stuck on a busy background)
                  if (totalScans >= 10) {
                    cancelAnimationFrame(rafRef.current);
                    setConfirmCode(code);
                    return;
                  }
                }
              } catch { /* ignore decode errors */ }
            }

            if (alive) rafRef.current = requestAnimationFrame(tick);
          };
          rafRef.current = requestAnimationFrame(tick);

        } else {
          // Fallback: ZXing (Safari / Firefox)
          const { BrowserMultiFormatReader } = await import("@zxing/browser");
          if (!alive) return;
          const reader = new BrowserMultiFormatReader();

          reader.decodeFromStream(stream, vid, (result) => {
            if (!result || !alive) return;
            const code = result.getText();
            totalScans++;

            if (code === lastCode) {
              consecutiveCount++;
            } else {
              lastCode = code;
              consecutiveCount = 1;
            }

            if (consecutiveCount >= 2) {
              fire(code);
            } else if (totalScans >= 10) {
              setConfirmCode(code);
            }
          });
        }

      } catch (err: unknown) {
        if (!alive) return;
        const e = err as Error;
        setStatus("error");
        if (e.name === "NotAllowedError" || e.message?.includes("ermission")) {
          setErrorMsg("Camera permission denied. Tap the lock icon in the browser address bar and allow camera, then reload.");
        } else if (e.name === "NotFoundError") {
          setErrorMsg("No camera found on this device.");
        } else {
          setErrorMsg(`Could not start camera: ${e.message ?? "unknown error"}`);
        }
      }
    }

    start();
    return () => {
      alive = false;
      stopStream();
    };
  }, [mounted, fire, stopStream]);

  const handleConfirm = useCallback(() => {
    if (!confirmCode) return;
    stopStream();
    onDetected(confirmCode);
    setConfirmCode(null);
  }, [confirmCode, stopStream, onDetected]);

  const handleRetry = useCallback(() => {
    // Reset confirm, resume rAF loop
    setConfirmCode(null);
    // The loop already stopped — restart it by triggering a re-init
    // Easiest: fire a synthetic re-mount via key change — but we can't here.
    // Instead: restart rAF manually if stream still alive
    const vid = videoRef.current;
    if (!vid || !streamRef.current) return;

    let lastCode = "";
    let consecutiveCount = 0;
    let totalScans = 0;
    let lastDetectAt = 0;
    let alive = true;

    if ("BarcodeDetector" in window) {
      const detector = new globalThis.BarcodeDetector({ formats: FORMATS });

      const tick = async () => {
        if (!alive) return;
        const now = Date.now();
        if (vid.readyState >= 2 && now - lastDetectAt > 150) {
          lastDetectAt = now;
          try {
            const results = await detector.detect(vid);
            if (results.length > 0) {
              const code = results[0].rawValue;
              totalScans++;
              if (code === lastCode) consecutiveCount++;
              else { lastCode = code; consecutiveCount = 1; }

              if (consecutiveCount >= 2) { alive = false; cancelAnimationFrame(rafRef.current); fire(code); return; }
              if (totalScans >= 10)      { alive = false; cancelAnimationFrame(rafRef.current); setConfirmCode(code); return; }
            }
          } catch {}
        }
        if (alive) rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);

      return () => { alive = false; };
    }
  }, [fire]);

  if (!mounted) return null;

  const overlay = (
    <div
      className="fixed inset-0 z-[9999] bg-black flex flex-col overflow-hidden"
      style={{ isolation: "isolate" }}
    >
      {/* Raw video — fills entire screen */}
      <video
        ref={videoRef}
        muted
        playsInline
        autoPlay
        className="absolute inset-0 w-full h-full object-cover"
      />

      {/* Starting */}
      {status === "starting" && !confirmCode && (
        <div className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none">
          <p className="text-white text-sm animate-pulse bg-black/60 px-5 py-2.5 rounded-full">
            Starting camera…
          </p>
        </div>
      )}

      {/* Scanning aim overlay */}
      {status === "scanning" && !confirmCode && (
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none z-10">
          <div className="absolute inset-0 bg-black/35" />
          {/* Aim box */}
          <div className="relative z-10" style={{ width: "82vw", height: 130 }}>
            <div className="absolute inset-0 shadow-[0_0_0_100vmax_rgba(0,0,0,0.5)]" />
            <span className="absolute top-0 left-0 h-8 w-8 border-t-[3px] border-l-[3px] border-[#d4f227] rounded-tl" />
            <span className="absolute top-0 right-0 h-8 w-8 border-t-[3px] border-r-[3px] border-[#d4f227] rounded-tr" />
            <span className="absolute bottom-0 left-0 h-8 w-8 border-b-[3px] border-l-[3px] border-[#d4f227] rounded-bl" />
            <span className="absolute bottom-0 right-0 h-8 w-8 border-b-[3px] border-r-[3px] border-[#d4f227] rounded-br" />
            <span className="absolute inset-x-2 h-0.5 bg-[#d4f227] animate-scan rounded-full shadow-[0_0_8px_2px_rgba(212,242,39,0.6)]" />
          </div>
          <p className="mt-5 text-white/70 text-sm z-10">Point barcode at the box · hold still</p>
        </div>
      )}

      {/* Error */}
      {status === "error" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 p-8 text-center z-10 bg-black/90">
          <p className="text-white text-sm leading-relaxed">{errorMsg}</p>
          <button type="button" onClick={handleClose} className="mt-2 text-sm underline text-white/60">Close</button>
        </div>
      )}

      {/* Confirmation (only when 10 scans, no confident match) */}
      {confirmCode && (
        <div className="absolute inset-0 flex flex-col items-center justify-center z-20 bg-black/80 gap-6 px-8">
          <p className="text-white/60 text-xs uppercase tracking-widest">Best read — is this correct?</p>
          <p className="font-mono text-3xl font-bold text-white tracking-wider text-center">{confirmCode}</p>
          <div className="flex gap-3 w-full max-w-xs">
            <button
              type="button"
              onClick={handleConfirm}
              className="flex-1 py-4 rounded-2xl font-bold text-lg text-black active:scale-95 transition-transform"
              style={{ backgroundColor: "#d4f227" }}
            >
              ✓ Yes
            </button>
            <button
              type="button"
              onClick={handleRetry}
              className="flex-1 py-4 rounded-2xl border-2 border-white/40 text-white font-medium text-lg active:scale-95 transition-transform"
            >
              ↺ Retry
            </button>
          </div>
        </div>
      )}

      {/* Close */}
      <button
        type="button"
        onClick={handleClose}
        className="absolute top-4 right-4 z-30 h-12 w-12 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center text-white"
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );

  return createPortal(overlay, document.body);
}
