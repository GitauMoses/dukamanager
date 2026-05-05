"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

interface Props {
  onDetected: (barcode: string) => void;
  onClose: () => void;
}

const SCANNER_DIV_ID = "duka-barcode-scanner-region";

export function BarcodeScanner({ onDetected, onClose }: Props) {
  const [status, setStatus] = useState<"starting" | "scanning" | "error">("starting");
  const [errorMsg, setErrorMsg] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const scannerRef = useRef<InstanceType<typeof import("html5-qrcode").Html5Qrcode> | null>(null);
  const stoppedRef = useRef(false);

  useEffect(() => { setMounted(true); }, []);

  const stopScanner = useCallback(async () => {
    if (stoppedRef.current) return;
    stoppedRef.current = true;
    try {
      if (scannerRef.current) {
        const state = scannerRef.current.getState();
        // state 2 = SCANNING, state 3 = PAUSED
        if (state === 2 || state === 3) {
          await scannerRef.current.stop();
        }
        scannerRef.current.clear();
      }
    } catch {}
  }, []);

  useEffect(() => {
    let alive = true;
    stoppedRef.current = false;

    async function start() {
      try {
        const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import("html5-qrcode");
        if (!alive) return;

        const formats = [
          Html5QrcodeSupportedFormats.EAN_13,
          Html5QrcodeSupportedFormats.EAN_8,
          Html5QrcodeSupportedFormats.UPC_A,
          Html5QrcodeSupportedFormats.UPC_E,
          Html5QrcodeSupportedFormats.CODE_128,
          Html5QrcodeSupportedFormats.CODE_39,
          Html5QrcodeSupportedFormats.QR_CODE,
          Html5QrcodeSupportedFormats.DATA_MATRIX,
        ];

        const scanner = new Html5Qrcode(SCANNER_DIV_ID, {
          formatsToSupport: formats,
          verbose: false,
        });
        scannerRef.current = scanner;

        await scanner.start(
          { facingMode: "environment" },
          {
            fps: 10,
            qrbox: { width: 280, height: 120 }, // wide box for EAN barcodes
            aspectRatio: 1.7,
            disableFlip: false,
          },
          (decodedText) => {
            if (!alive || stoppedRef.current) return;
            // Pause scanning while user confirms
            scanner.pause(true);
            setPending(decodedText);
          },
          undefined // error callback — suppress frame errors
        );

        if (!alive) { stopScanner(); return; }
        setStatus("scanning");
      } catch (err: unknown) {
        if (!alive) return;
        const e = err as Error;
        setStatus("error");
        if (e.message?.includes("Permission") || e.message?.includes("permission") || e.name === "NotAllowedError") {
          setErrorMsg("Camera permission denied. Allow camera access in your browser settings and reload.");
        } else if (e.name === "NotFoundError" || e.message?.includes("No cameras")) {
          setErrorMsg("No camera found on this device.");
        } else {
          setErrorMsg(`Camera error: ${e.message ?? "unknown"}`);
        }
      }
    }

    // Small delay to ensure the div is in the DOM
    const t = setTimeout(start, 80);

    return () => {
      alive = false;
      clearTimeout(t);
      stopScanner();
    };
  }, [stopScanner]);

  const handleConfirm = useCallback(() => {
    if (pending) {
      onDetected(pending);
      setPending(null);
      stopScanner();
    }
  }, [pending, onDetected, stopScanner]);

  const handleRetry = useCallback(async () => {
    setPending(null);
    try {
      await scannerRef.current?.resume();
    } catch {}
  }, []);

  const handleClose = useCallback(async () => {
    await stopScanner();
    onClose();
  }, [stopScanner, onClose]);

  const scannerContent = (
    <div
      className="fixed inset-0 z-[9999] bg-black flex flex-col"
      style={{ isolation: "isolate" }}
    >
      {/* The div html5-qrcode mounts its video into */}
      <div
        id={SCANNER_DIV_ID}
        className="absolute inset-0 w-full h-full [&_video]:w-full [&_video]:h-full [&_video]:object-cover [&_img]:hidden"
        style={{ lineHeight: 0 }}
      />

      {/* Confirm overlay */}
      {pending && (
        <div className="absolute inset-0 flex flex-col items-center justify-center z-20 bg-black/75 gap-6 px-8">
          <p className="text-white/60 text-xs uppercase tracking-widest">Scanned barcode</p>
          <p className="font-mono text-3xl font-bold text-white tracking-wider text-center break-all">
            {pending}
          </p>
          <div className="flex gap-3 w-full max-w-xs">
            <button
              type="button"
              onClick={handleConfirm}
              className="flex-1 py-4 rounded-2xl font-semibold text-base text-black active:scale-95 transition-transform"
              style={{ backgroundColor: "#d4f227" }}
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
      )}

      {/* Status overlays */}
      {status === "starting" && !pending && (
        <div className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none">
          <p className="text-white text-base animate-pulse bg-black/50 px-4 py-2 rounded-full">
            Starting camera…
          </p>
        </div>
      )}

      {status === "scanning" && !pending && (
        <div className="absolute bottom-8 inset-x-0 flex justify-center z-10 pointer-events-none">
          <p className="text-white/70 text-sm bg-black/50 px-4 py-2 rounded-full">
            Hold steady · align barcode with the box
          </p>
        </div>
      )}

      {status === "error" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-8 text-center z-10 bg-black/90">
          <p className="text-white text-sm leading-relaxed">{errorMsg}</p>
          <button type="button" onClick={handleClose} className="text-sm underline text-white/60 mt-2">
            Close
          </button>
        </div>
      )}

      {/* Close button */}
      <button
        type="button"
        onClick={handleClose}
        className="absolute top-4 right-4 z-30 h-12 w-12 rounded-full bg-black/60 backdrop-blur flex items-center justify-center text-white"
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );

  // Mobile: portal to body (bypasses all stacking contexts)
  // Desktop: inline panel
  return (
    <>
      {/* Mobile fullscreen via portal */}
      {mounted && typeof document !== "undefined" && (
        <div className="md:hidden">
          {createPortal(scannerContent, document.body)}
        </div>
      )}

      {/* Desktop: inline */}
      <div className="hidden md:block relative rounded-2xl overflow-hidden border hairline bg-black w-full" style={{ aspectRatio: "16/9", maxHeight: 300 }}>
        <div
          id={SCANNER_DIV_ID}
          className="absolute inset-0 w-full h-full [&_video]:w-full [&_video]:h-full [&_video]:object-cover [&_img]:hidden"
          style={{ lineHeight: 0 }}
        />
        {pending && (
          <div className="absolute inset-0 flex flex-col items-center justify-center z-20 bg-black/80 gap-4">
            <p className="text-white/60 text-xs uppercase tracking-widest">Scanned</p>
            <p className="font-mono text-2xl font-bold text-white text-center">{pending}</p>
            <div className="flex gap-2">
              <button type="button" onClick={handleConfirm} className="px-5 py-2.5 rounded-xl font-semibold text-sm text-black" style={{ backgroundColor: "#d4f227" }}>✓ Use this</button>
              <button type="button" onClick={handleRetry} className="px-5 py-2.5 rounded-xl border border-white/30 text-white text-sm">↺ Retry</button>
            </div>
          </div>
        )}
        {status === "starting" && !pending && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/60">
            <p className="text-white text-sm animate-pulse">Starting camera…</p>
          </div>
        )}
        {status === "error" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center bg-black">
            <p className="text-white/90 text-sm">{errorMsg}</p>
            <button type="button" onClick={handleClose} className="text-xs underline text-white/50">Close</button>
          </div>
        )}
        <button type="button" onClick={handleClose} className="absolute top-2.5 right-2.5 z-30 h-8 w-8 rounded-full bg-black/60 flex items-center justify-center text-white">
          <X className="h-4 w-4" />
        </button>
      </div>
    </>
  );
}
