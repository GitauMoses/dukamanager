"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

interface Props {
  onDetected: (barcode: string) => void;
  onClose: () => void;
}

// Native BarcodeDetector API type (Chrome on Android/desktop)
declare global {
  class BarcodeDetector {
    static getSupportedFormats(): Promise<string[]>;
    constructor(options?: { formats?: string[] });
    detect(
      image: HTMLVideoElement | HTMLCanvasElement | ImageBitmap
    ): Promise<Array<{ rawValue: string; format: string }>>;
  }
}

const FORMATS = [
  "ean_13", "ean_8", "upc_a", "upc_e",
  "code_128", "code_39", "code_93",
  "qr_code", "data_matrix",
];

export function BarcodeScanner({ onDetected, onClose }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const lastCode = useRef("");
  const lastTime = useRef(0);
  const [status, setStatus] = useState<"starting" | "scanning" | "error">("starting");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let alive = true;

    async function start() {
      try {
        // Request high-res rear camera
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
        });
        if (!alive) { stream.getTracks().forEach(t => t.stop()); return; }
        streamRef.current = stream;

        // Enable continuous autofocus if the device supports it
        const track = stream.getVideoTracks()[0];
        try {
          const caps = track.getCapabilities() as MediaTrackCapabilities & {
            focusMode?: string[];
          };
          if (caps.focusMode?.includes("continuous")) {
            await track.applyConstraints({
              advanced: [{ focusMode: "continuous" } as MediaTrackConstraintSet],
            });
          }
        } catch { /* not supported on this device — fine */ }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        if (!alive) return;
        setStatus("scanning");

        // ── Native BarcodeDetector (Chrome Android, Chrome desktop) ──────────
        if ("BarcodeDetector" in window) {
          let supportedFormats: string[] = FORMATS;
          try {
            const all = await BarcodeDetector.getSupportedFormats();
            supportedFormats = FORMATS.filter(f => all.includes(f));
          } catch {}

          const detector = new BarcodeDetector({ formats: supportedFormats });

          const tick = async () => {
            if (!alive) return;
            if (videoRef.current && videoRef.current.readyState >= 2) {
              try {
                const results = await detector.detect(videoRef.current);
                if (results.length > 0) {
                  const code = results[0].rawValue;
                  const now = Date.now();
                  if (code !== lastCode.current || now - lastTime.current > 1500) {
                    lastCode.current = code;
                    lastTime.current = now;
                    onDetected(code);
                  }
                }
              } catch { /* frame not ready */ }
            }
            if (alive) rafRef.current = requestAnimationFrame(tick);
          };
          rafRef.current = requestAnimationFrame(tick);

        // ── @zxing/browser fallback (Safari, Firefox) ────────────────────────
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
          setErrorMsg("Camera access denied. Go to your browser settings and allow camera, then try again.");
        } else if (e.name === "NotFoundError") {
          setErrorMsg("No camera found on this device.");
        } else if (e.name === "OverconstrainedError") {
          setErrorMsg("Camera doesn't support rear-facing mode.");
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
    <div className="relative rounded-2xl overflow-hidden border hairline bg-black w-full" style={{ aspectRatio: "16/9", maxHeight: 280 }}>

      <video
        ref={videoRef}
        muted
        playsInline
        autoPlay
        className="w-full h-full object-cover"
      />

      {/* Dark overlay with cut-out aim box */}
      {status === "scanning" && (
        <div className="absolute inset-0 pointer-events-none">
          {/* Semi-dark edges */}
          <div className="absolute inset-0 bg-black/40" />
          {/* Aim box — centred, wider than tall for EAN barcodes */}
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="relative w-64 h-24 bg-transparent mix-blend-normal">
              {/* Clear the dark overlay inside the box */}
              <div className="absolute inset-0 bg-transparent shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
              {/* Corner brackets */}
              <span className="absolute top-0 left-0 h-6 w-6 border-t-[3px] border-l-[3px] border-lime-400 rounded-tl-sm" />
              <span className="absolute top-0 right-0 h-6 w-6 border-t-[3px] border-r-[3px] border-lime-400 rounded-tr-sm" />
              <span className="absolute bottom-0 left-0 h-6 w-6 border-b-[3px] border-l-[3px] border-lime-400 rounded-bl-sm" />
              <span className="absolute bottom-0 right-0 h-6 w-6 border-b-[3px] border-r-[3px] border-lime-400 rounded-br-sm" />
              {/* Animated scan line */}
              <span className="absolute inset-x-2 h-0.5 bg-lime-400/90 animate-scan rounded-full" />
            </div>
          </div>
          <p className="absolute bottom-3 inset-x-0 text-center text-xs text-white/70">
            Hold steady — point barcode at the box
          </p>
        </div>
      )}

      {/* Starting overlay */}
      {status === "starting" && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/70">
          <p className="text-white text-sm animate-pulse">Starting camera…</p>
        </div>
      )}

      {/* Error state */}
      {status === "error" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center bg-black">
          <p className="text-white/90 text-sm leading-relaxed">{errorMsg}</p>
          <button type="button" onClick={onClose} className="mt-1 text-xs underline text-white/50">
            Close
          </button>
        </div>
      )}

      {/* Close button */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close scanner"
        className="absolute top-2.5 right-2.5 h-8 w-8 rounded-full bg-black/60 backdrop-blur flex items-center justify-center text-white hover:bg-black/80 transition-colors"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
