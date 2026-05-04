"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

interface Props {
  onDetected: (barcode: string) => void;
  onClose: () => void;
}

export function BarcodeScanner({ onDetected, onClose }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const lastScanned = useRef<string>("");
  const lastTime = useRef<number>(0);
  const readerRef = useRef<import("@zxing/browser").BrowserMultiFormatReader | null>(null);

  useEffect(() => {
    let active = true;

    async function startScan() {
      try {
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        const reader = new BrowserMultiFormatReader();
        readerRef.current = reader;

        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
        });

        if (!active) { stream.getTracks().forEach((t) => t.stop()); return; }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setScanning(true);

        reader.decodeFromStream(stream, videoRef.current!, (result) => {
          if (!result) return;
          const code = result.getText();
          const now = Date.now();
          // Debounce: ignore same barcode within 1.5s
          if (code === lastScanned.current && now - lastTime.current < 1500) return;
          lastScanned.current = code;
          lastTime.current = now;
          onDetected(code);
        });
      } catch (err: unknown) {
        const e = err as Error;
        if (e.name === "NotAllowedError") {
          setError("Camera permission denied. Type the barcode manually.");
        } else if (e.name === "NotFoundError") {
          setError("No rear camera found. Type the barcode manually.");
        } else {
          setError("Camera unavailable. Type the barcode manually.");
        }
      }
    }

    startScan();

    return () => {
      active = false;
      if (readerRef.current) {
        try {
          const r = readerRef.current as unknown as { reset?: () => void; stopContinuousDecode?: () => void };
          r.stopContinuousDecode?.();
        } catch {}
      }
      if (videoRef.current?.srcObject) {
        (videoRef.current.srcObject as MediaStream).getTracks().forEach((t) => t.stop());
      }
    };
  }, [onDetected]);

  return (
    <div className="relative rounded-2xl overflow-hidden border hairline bg-ink-900 aspect-video max-h-56 w-full">
      {error ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center">
          <p className="text-bone-100 text-sm">{error}</p>
          <button type="button" onClick={onClose} className="text-xs underline text-muted">
            Close
          </button>
        </div>
      ) : (
        <>
          <video
            ref={videoRef}
            muted
            playsInline
            className="w-full h-full object-cover"
            aria-label="Barcode scanner viewfinder"
          />
          {/* Aim overlay */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-48 h-24 border-2 border-lime-400/70 rounded-lg">
              <div className="absolute top-0 left-0 h-4 w-4 border-t-2 border-l-2 border-lime-400 rounded-tl-lg" />
              <div className="absolute top-0 right-0 h-4 w-4 border-t-2 border-r-2 border-lime-400 rounded-tr-lg" />
              <div className="absolute bottom-0 left-0 h-4 w-4 border-b-2 border-l-2 border-lime-400 rounded-bl-lg" />
              <div className="absolute bottom-0 right-0 h-4 w-4 border-b-2 border-r-2 border-lime-400 rounded-br-lg" />
            </div>
          </div>
          {!scanning && (
            <div className="absolute inset-0 flex items-center justify-center">
              <p className="text-bone-100 text-sm animate-pulse">Starting camera…</p>
            </div>
          )}
        </>
      )}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close scanner"
        className="absolute top-2 right-2 h-8 w-8 rounded-full bg-ink-900/70 flex items-center justify-center text-bone-100"
      >
        <X className="h-4 w-4" />
      </button>
      <p className="absolute bottom-2 left-3 text-xs text-bone-100/60" aria-live="polite">
        {scanning ? "Point at barcode" : ""}
      </p>
    </div>
  );
}
