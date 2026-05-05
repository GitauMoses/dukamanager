"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { X, Focus } from "lucide-react";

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
  const lastCode = useRef("");
  const lastTime = useRef(0);
  const [status, setStatus] = useState<"starting" | "scanning" | "error">("starting");
  const [errorMsg, setErrorMsg] = useState("");
  const [tapFeedback, setTapFeedback] = useState<{ x: number; y: number } | null>(null);

  // Tap-to-focus: tell the camera to focus on the tapped point
  const handleTap = useCallback(async (e: React.TouchEvent | React.MouseEvent) => {
    if (!streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    if (!track) return;

    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
    const clientY = "touches" in e ? e.touches[0].clientY : e.clientY;
    const x = (clientX - rect.left) / rect.width;
    const y = (clientY - rect.top) / rect.height;

    // Show tap feedback circle
    setTapFeedback({ x: clientX - rect.left, y: clientY - rect.top });
    setTimeout(() => setTapFeedback(null), 800);

    try {
      await track.applyConstraints({
        advanced: [{ focusMode: "single-shot", pointOfInterest: { x, y } } as MediaTrackConstraintSet],
      });
      // After single-shot snap, go back to continuous
      setTimeout(async () => {
        try {
          await track.applyConstraints({
            advanced: [{ focusMode: "continuous" } as MediaTrackConstraintSet],
          });
        } catch {}
      }, 800);
    } catch {}
  }, []);

  useEffect(() => {
    let alive = true;

    async function start() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
        });
        if (!alive) { stream.getTracks().forEach(t => t.stop()); return; }
        streamRef.current = stream;

        // Enable continuous autofocus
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
          await videoRef.current.play();
        }
        if (!alive) return;
        setStatus("scanning");

        // Native BarcodeDetector — Chrome Android / Chrome Desktop
        if ("BarcodeDetector" in window) {
          let formats = FORMATS;
          try {
            const supported = await BarcodeDetector.getSupportedFormats();
            formats = FORMATS.filter(f => supported.includes(f));
          } catch {}

          const detector = new BarcodeDetector({ formats });

          const tick = async () => {
            if (!alive) return;
            const vid = videoRef.current;
            if (vid && vid.readyState >= 2) {
              try {
                const results = await detector.detect(vid);
                if (results.length > 0) {
                  const code = results[0].rawValue;
                  const now = Date.now();
                  if (code !== lastCode.current || now - lastTime.current > 1500) {
                    lastCode.current = code;
                    lastTime.current = now;
                    onDetected(code);
                    return; // stop loop after detection
                  }
                }
              } catch {}
            }
            if (alive) rafRef.current = requestAnimationFrame(tick);
          };
          rafRef.current = requestAnimationFrame(tick);

        // Fallback — Safari / Firefox
        } else {
          const { BrowserMultiFormatReader } = await import("@zxing/browser");
          if (!alive) return;
          const reader = new BrowserMultiFormatReader();
          reader.decodeFromStream(stream, videoRef.current!, (result) => {
            if (!result) return;
            const code = result.getText();
            const now = Date.now();
            if (code === lastCode.current && now - lastTime.current < 1500) return;
            lastCode.current = code;
            lastTime.current = now;
            onDetected(code);
          });
        }
      } catch (err: unknown) {
        if (!alive) return;
        const e = err as Error;
        setStatus("error");
        if (e.name === "NotAllowedError") {
          setErrorMsg("Camera permission denied. Allow camera access in your browser settings and reload.");
        } else if (e.name === "NotFoundError") {
          setErrorMsg("No camera found on this device.");
        } else {
          setErrorMsg("Camera unavailable — type the barcode manually.");
        }
      }
    }

    start();
    return () => {
      alive = false;
      cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach(t => t.stop());
    };
  }, [onDetected]);

  return (
    <>
      {/* ── MOBILE: fullscreen overlay ────────────────────────────────────── */}
      <div
        className="md:hidden fixed inset-0 z-50 bg-black flex flex-col"
        onTouchStart={handleTap}
      >
        <video
          ref={videoRef}
          muted
          playsInline
          autoPlay
          className="absolute inset-0 w-full h-full object-cover"
        />

        {/* Aim overlay */}
        {status === "scanning" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            {/* Dim corners */}
            <div className="absolute inset-0 bg-black/30" />

            {/* Big aim box — wide rectangle for EAN/barcode */}
            <div className="relative w-[85vw] h-36 z-10">
              {/* Shadow cutout effect */}
              <div className="absolute inset-0 shadow-[0_0_0_100vmax_rgba(0,0,0,0.55)]" />
              {/* Corner brackets */}
              <span className="absolute top-0 left-0 h-8 w-8 border-t-[3px] border-l-[3px] border-lime-400 rounded-tl" />
              <span className="absolute top-0 right-0 h-8 w-8 border-t-[3px] border-r-[3px] border-lime-400 rounded-tr" />
              <span className="absolute bottom-0 left-0 h-8 w-8 border-b-[3px] border-l-[3px] border-lime-400 rounded-bl" />
              <span className="absolute bottom-0 right-0 h-8 w-8 border-b-[3px] border-r-[3px] border-lime-400 rounded-br" />
              {/* Scan line */}
              <span className="absolute inset-x-2 h-0.5 bg-lime-400 animate-scan rounded-full shadow-[0_0_8px_2px_rgba(212,242,39,0.6)]" />
            </div>

            <p className="mt-6 text-white/70 text-sm z-10">
              Tap screen to focus · Point barcode at box
            </p>
          </div>
        )}

        {/* Tap-to-focus circle feedback */}
        {tapFeedback && (
          <div
            className="absolute pointer-events-none z-20 h-14 w-14 rounded-full border-2 border-lime-400 -translate-x-1/2 -translate-y-1/2 animate-ping"
            style={{ left: tapFeedback.x, top: tapFeedback.y }}
          />
        )}

        {/* Starting overlay */}
        {status === "starting" && (
          <div className="absolute inset-0 flex items-center justify-center z-10">
            <p className="text-white text-base animate-pulse">Starting camera…</p>
          </div>
        )}

        {/* Error overlay */}
        {status === "error" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-8 text-center z-10">
            <p className="text-white text-sm leading-relaxed">{errorMsg}</p>
            <button type="button" onClick={onClose} className="text-xs underline text-white/60">Close</button>
          </div>
        )}

        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 z-20 h-11 w-11 rounded-full bg-black/60 backdrop-blur flex items-center justify-center text-white"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Focus hint */}
        {status === "scanning" && (
          <div className="absolute bottom-8 inset-x-0 flex justify-center z-10">
            <div className="flex items-center gap-2 bg-black/50 backdrop-blur rounded-full px-4 py-2">
              <Focus className="h-4 w-4 text-white/60" />
              <span className="text-xs text-white/60">Tap anywhere to focus</span>
            </div>
          </div>
        )}
      </div>

      {/* ── DESKTOP: inline panel (works great on PC) ────────────────────── */}
      <div
        className="hidden md:block relative rounded-2xl overflow-hidden border hairline bg-black w-full"
        style={{ aspectRatio: "16/9", maxHeight: 320 }}
        onClick={handleTap}
      >
        <video
          ref={videoRef}
          muted
          playsInline
          autoPlay
          className="w-full h-full object-cover"
        />

        {status === "scanning" && (
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
            <div className="absolute inset-0 bg-black/30" />
            <div className="relative w-80 h-28 z-10">
              <div className="absolute inset-0 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
              <span className="absolute top-0 left-0 h-6 w-6 border-t-[3px] border-l-[3px] border-lime-400 rounded-tl" />
              <span className="absolute top-0 right-0 h-6 w-6 border-t-[3px] border-r-[3px] border-lime-400 rounded-tr" />
              <span className="absolute bottom-0 left-0 h-6 w-6 border-b-[3px] border-l-[3px] border-lime-400 rounded-bl" />
              <span className="absolute bottom-0 right-0 h-6 w-6 border-b-[3px] border-r-[3px] border-lime-400 rounded-br" />
              <span className="absolute inset-x-2 h-0.5 bg-lime-400 animate-scan rounded-full shadow-[0_0_8px_2px_rgba(212,242,39,0.5)]" />
            </div>
            <p className="absolute bottom-3 inset-x-0 text-center text-xs text-white/60">
              Click to focus · Point barcode at the box
            </p>
          </div>
        )}

        {status === "starting" && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/60">
            <p className="text-white text-sm animate-pulse">Starting camera…</p>
          </div>
        )}

        {status === "error" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center bg-black">
            <p className="text-white/90 text-sm">{errorMsg}</p>
            <button type="button" onClick={onClose} className="text-xs underline text-white/50">Close</button>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="absolute top-2.5 right-2.5 h-8 w-8 rounded-full bg-black/60 flex items-center justify-center text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </>
  );
}
