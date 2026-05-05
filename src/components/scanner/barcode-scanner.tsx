"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

interface Props {
  onDetected: (barcode: string) => void;
  onClose: () => void;
}

// Unique ID per mount so duplicate-ID bugs never happen
let counter = 0;

export function BarcodeScanner({ onDetected, onClose }: Props) {
  const divId = useRef(`duka-scanner-${++counter}`);
  const scannerRef = useRef<import("html5-qrcode").Html5Qrcode | null>(null);
  const stoppedRef = useRef(false);

  const [status, setStatus] = useState<"starting" | "scanning" | "error">("starting");
  const [errorMsg, setErrorMsg] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  const stopScanner = useCallback(async () => {
    if (stoppedRef.current) return;
    stoppedRef.current = true;
    try {
      if (scannerRef.current) {
        const s = scannerRef.current.getState(); // 2=SCANNING 3=PAUSED
        if (s === 2 || s === 3) await scannerRef.current.stop();
        scannerRef.current.clear();
      }
    } catch {}
  }, []);

  const handleClose = useCallback(async () => {
    await stopScanner();
    onClose();
  }, [stopScanner, onClose]);

  const handleConfirm = useCallback(() => {
    if (!pending) return;
    onDetected(pending);
    setPending(null);
    stopScanner();
  }, [pending, onDetected, stopScanner]);

  const handleRetry = useCallback(async () => {
    setPending(null);
    try { await scannerRef.current?.resume(); } catch {}
  }, []);

  useEffect(() => {
    if (!mounted) return;
    let alive = true;
    stoppedRef.current = false;

    async function start() {
      // Wait for the portal div to appear in DOM
      await new Promise(r => setTimeout(r, 100));
      if (!alive) return;

      const el = document.getElementById(divId.current);
      if (!el) { setStatus("error"); setErrorMsg("Scanner failed to initialise."); return; }

      try {
        const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import("html5-qrcode");
        if (!alive) return;

        const scanner = new Html5Qrcode(divId.current, { verbose: false,
          formatsToSupport: [
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.UPC_E,
            Html5QrcodeSupportedFormats.CODE_128,
            Html5QrcodeSupportedFormats.CODE_39,
            Html5QrcodeSupportedFormats.QR_CODE,
          ],
        });
        scannerRef.current = scanner;

        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 260, height: 100 }, aspectRatio: 1.777 },
          (code) => {
            if (!alive || stoppedRef.current) return;
            scanner.pause(true);
            setPending(code);
          },
          undefined,
        );

        if (!alive) { stopScanner(); return; }
        setStatus("scanning");
      } catch (err: unknown) {
        if (!alive) return;
        const e = err as Error;
        setStatus("error");
        const msg = e.message ?? "";
        if (msg.includes("ermission") || e.name === "NotAllowedError") {
          setErrorMsg("Camera permission denied. Allow camera access and reload.");
        } else if (e.name === "NotFoundError" || msg.includes("No cameras")) {
          setErrorMsg("No camera found on this device.");
        } else {
          setErrorMsg("Camera unavailable — try typing the barcode instead.");
        }
      }
    }

    start();
    return () => { alive = false; stopScanner(); };
  }, [mounted, stopScanner]);

  // ── the actual overlay UI ──────────────────────────────────────────────────
  const overlay = (
    <div
      className="fixed inset-0 z-[9999] flex flex-col bg-black"
      style={{ isolation: "isolate" }}
    >
      {/*
        html5-qrcode RENDERS ITS OWN <video> into this div.
        We just need it to fill the screen — suppress the library's
        default header/footer with CSS.
      */}
      <div
        id={divId.current}
        style={{
          position: "absolute", inset: 0, width: "100%", height: "100%",
          lineHeight: 0,
          // Kill html5-qrcode's injected header/status text
        }}
      />

      {/* Hide html5-qrcode's own UI chrome globally while this scanner lives */}
      <style>{`
        #${divId.current} > img { display: none !important; }
        #${divId.current} video { width: 100% !important; height: 100% !important; object-fit: cover !important; position: absolute; inset: 0; }
        #${divId.current} > div:last-child { display: none !important; }
      `}</style>

      {/* Aim box (purely decorative — drawn over the video) */}
      {status === "scanning" && !pending && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
          {/* dim surround */}
          <div className="absolute inset-0 bg-black/40" />
          {/* aim rect */}
          <div className="relative z-10" style={{ width: 280, height: 110 }}>
            <div className="absolute inset-0 shadow-[0_0_0_100vmax_rgba(0,0,0,0.55)]" />
            <span className="absolute top-0 left-0 h-8 w-8 border-t-[3px] border-l-[3px] border-[#d4f227] rounded-tl" />
            <span className="absolute top-0 right-0 h-8 w-8 border-t-[3px] border-r-[3px] border-[#d4f227] rounded-tr" />
            <span className="absolute bottom-0 left-0 h-8 w-8 border-b-[3px] border-l-[3px] border-[#d4f227] rounded-bl" />
            <span className="absolute bottom-0 right-0 h-8 w-8 border-b-[3px] border-r-[3px] border-[#d4f227] rounded-br" />
            <span className="absolute inset-x-2 h-0.5 bg-[#d4f227] animate-scan rounded-full shadow-[0_0_8px_2px_rgba(212,242,39,0.6)]" />
          </div>
          <p className="absolute bottom-10 text-white/70 text-sm">Point the barcode at the box</p>
        </div>
      )}

      {/* Starting */}
      {status === "starting" && !pending && (
        <div className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none">
          <p className="text-white animate-pulse bg-black/60 px-5 py-2 rounded-full text-sm">Starting camera…</p>
        </div>
      )}

      {/* Error */}
      {status === "error" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 p-8 text-center z-10">
          <p className="text-white text-sm leading-relaxed">{errorMsg}</p>
          <button type="button" onClick={handleClose} className="text-sm underline text-white/60">Close</button>
        </div>
      )}

      {/* ── Confirm overlay ── */}
      {pending && (
        <div className="absolute inset-0 flex flex-col items-center justify-center z-20 bg-black/80 gap-6 px-8">
          <div className="flex flex-col items-center gap-2">
            <p className="text-white/60 text-xs uppercase tracking-widest">Scanned barcode</p>
            <p className="font-mono text-3xl font-bold text-white tracking-wider text-center">{pending}</p>
          </div>
          <div className="flex gap-3 w-full max-w-xs">
            <button
              type="button"
              onClick={handleConfirm}
              className="flex-1 py-4 rounded-2xl font-semibold text-lg text-black active:scale-95 transition-transform"
              style={{ backgroundColor: "#d4f227" }}
            >
              ✓ Use this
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
        className="absolute top-4 right-4 z-30 h-12 w-12 rounded-full bg-black/60 backdrop-blur-sm flex items-center justify-center text-white"
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );

  if (!mounted) return null;

  // Always portal to body — works on both mobile and desktop
  return createPortal(overlay, document.body);
}
