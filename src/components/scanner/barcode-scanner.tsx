"use client";

import { useRef, useState, useCallback, useEffect } from "react";
import { createPortal } from "react-dom";
import { Camera, X } from "lucide-react";

interface Props {
  onDetected: (barcode: string) => void;
  onClose: () => void;
}

declare global {
  // eslint-disable-next-line no-var
  var BarcodeDetector: {
    new(opts?: { formats?: string[] }): {
      detect(source: HTMLImageElement | HTMLVideoElement | ImageBitmap): Promise<{ rawValue: string }[]>;
    };
    getSupportedFormats(): Promise<string[]>;
  };
}

const FORMATS = [
  "ean_13", "ean_8", "upc_a", "upc_e",
  "code_128", "code_39", "qr_code", "data_matrix",
];

// ─── Mobile: capture photo with native camera, decode with BarcodeDetector ───
function MobileScanner({ onDetected, onClose }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<"idle" | "decoding" | "notfound" | "nosupport">("idle");
  const [preview, setPreview] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    // Check BarcodeDetector support
    if (!("BarcodeDetector" in window)) setState("nosupport");
  }, []);

  const handleFile = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const url = URL.createObjectURL(file);
    setPreview(url);
    setState("decoding");

    try {
      let supportedFormats = FORMATS;
      try {
        const sup = await globalThis.BarcodeDetector.getSupportedFormats();
        supportedFormats = FORMATS.filter(f => sup.includes(f));
      } catch {}

      const detector = new globalThis.BarcodeDetector({ formats: supportedFormats });

      // Decode from ImageBitmap for best quality
      const bitmap = await createImageBitmap(file);
      const results = await detector.detect(bitmap);
      bitmap.close();

      if (results.length > 0) {
        URL.revokeObjectURL(url);
        onDetected(results[0].rawValue);
      } else {
        setState("notfound");
      }
    } catch {
      setState("notfound");
    }
  }, [onDetected]);

  const retake = useCallback(() => {
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    setState("idle");
    // Reset input so same file triggers onChange again
    if (inputRef.current) inputRef.current.value = "";
    setTimeout(() => inputRef.current?.click(), 50);
  }, [preview]);

  if (!mounted) return null;

  const overlay = (
    <div
      className="fixed inset-0 z-[9999] flex flex-col bg-[#0a0f0a]"
      style={{ isolation: "isolate" }}
    >
      {/* Hidden native camera input */}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFile}
      />

      {/* Content */}
      <div className="flex-1 flex flex-col items-center justify-center gap-8 px-8 text-center">

        {/* Idle — prompt user to open camera */}
        {state === "idle" && (
          <>
            <div className="h-24 w-24 rounded-full bg-white/10 flex items-center justify-center">
              <Camera className="h-10 w-10 text-white" />
            </div>
            <div className="space-y-2">
              <p className="text-white font-semibold text-lg">Scan barcode</p>
              <p className="text-white/60 text-sm leading-relaxed">
                Opens your camera. Point at the barcode, take a photo — we'll read it instantly.
              </p>
            </div>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="w-full max-w-xs py-4 rounded-2xl font-bold text-lg text-white active:scale-95 transition-transform"
              style={{ backgroundColor: "#c94f1e" }}
            >
              Open camera
            </button>
          </>
        )}

        {/* Decoding */}
        {state === "decoding" && (
          <>
            {preview && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="Scanning" className="w-full max-w-xs rounded-2xl object-contain max-h-64" />
            )}
            <p className="text-white animate-pulse text-base">Reading barcode…</p>
          </>
        )}

        {/* Not found */}
        {state === "notfound" && (
          <>
            {preview && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="No barcode found" className="w-full max-w-xs rounded-2xl object-contain max-h-64 opacity-60" />
            )}
            <div className="space-y-2">
              <p className="text-white font-semibold">No barcode found</p>
              <p className="text-white/60 text-sm">Make sure the barcode fills the frame and is in focus</p>
            </div>
            <div className="flex gap-3 w-full max-w-xs">
              <button
                type="button"
                onClick={retake}
                className="flex-1 py-4 rounded-2xl font-bold text-lg text-white"
                style={{ backgroundColor: "#c94f1e" }}
              >
                Try again
              </button>
            </div>
          </>
        )}

        {/* No BarcodeDetector support */}
        {state === "nosupport" && (
          <div className="space-y-4">
            <p className="text-white font-semibold">Scanner not supported</p>
            <p className="text-white/60 text-sm leading-relaxed">
              Use Chrome on Android for barcode scanning, or type the barcode number manually.
            </p>
            <button type="button" onClick={onClose} className="text-sm underline text-white/50 mt-4">
              Close
            </button>
          </div>
        )}
      </div>

      {/* Close */}
      <button
        type="button"
        onClick={onClose}
        className="absolute top-4 right-4 z-30 h-12 w-12 rounded-full bg-white/10 flex items-center justify-center text-white"
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );

  return createPortal(overlay, document.body);
}

// ─── Desktop: live getUserMedia viewfinder (works great on PC) ───────────────
function DesktopScanner({ onDetected, onClose }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const [status, setStatus] = useState<"starting" | "scanning" | "error">("starting");
  const [errorMsg, setErrorMsg] = useState("");

  const stopStream = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach(t => t.stop());
  }, []);

  useEffect(() => {
    let alive = true;
    let lastCode = "";
    let consecutive = 0;
    let totalScans = 0;

    async function start() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
        });
        if (!alive) { stream.getTracks().forEach(t => t.stop()); return; }
        streamRef.current = stream;
        if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play(); }
        if (!alive) return;
        setStatus("scanning");

        if (!("BarcodeDetector" in window)) { setStatus("error"); setErrorMsg("BarcodeDetector not supported in this browser. Use Chrome."); return; }

        let supported = FORMATS;
        try { const s = await globalThis.BarcodeDetector.getSupportedFormats(); supported = FORMATS.filter(f => s.includes(f)); } catch {}
        const detector = new globalThis.BarcodeDetector({ formats: supported });
        let lastAt = 0;

        const tick = async () => {
          if (!alive) return;
          const now = Date.now();
          const vid = videoRef.current;
          if (vid && vid.readyState >= 2 && now - lastAt > 150) {
            lastAt = now;
            try {
              const res = await detector.detect(vid);
              if (res.length > 0) {
                const code = res[0].rawValue;
                totalScans++;
                if (code === lastCode) consecutive++; else { lastCode = code; consecutive = 1; }
                if (consecutive >= 2) { cancelAnimationFrame(rafRef.current); stopStream(); onDetected(code); return; }
              }
            } catch {}
          }
          if (alive) rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      } catch (err: unknown) {
        if (!alive) return;
        const e = err as Error;
        setStatus("error");
        setErrorMsg(e.name === "NotAllowedError" ? "Camera permission denied." : `Camera error: ${e.message}`);
      }
    }

    start();
    return () => { alive = false; stopStream(); };
  }, [onDetected, stopStream]);

  return (
    <div className="relative rounded-2xl overflow-hidden border hairline bg-black w-full" style={{ aspectRatio: "16/9", maxHeight: 300 }}>
      <video ref={videoRef} muted playsInline autoPlay className="w-full h-full object-cover" />
      {status === "scanning" && (
        <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
          <div className="absolute inset-0 bg-black/20" />
          <div className="relative z-10" style={{ width: 300, height: 100 }}>
            <div className="absolute inset-0 shadow-[0_0_0_9999px_rgba(0,0,0,0.4)]" />
            <span className="absolute top-0 left-0 h-6 w-6 border-t-[3px] border-l-[3px] border-[#c94f1e] rounded-tl" />
            <span className="absolute top-0 right-0 h-6 w-6 border-t-[3px] border-r-[3px] border-[#c94f1e] rounded-tr" />
            <span className="absolute bottom-0 left-0 h-6 w-6 border-b-[3px] border-l-[3px] border-[#c94f1e] rounded-bl" />
            <span className="absolute bottom-0 right-0 h-6 w-6 border-b-[3px] border-r-[3px] border-[#c94f1e] rounded-br" />
            <span className="absolute inset-x-2 h-0.5 bg-[#c94f1e] animate-scan rounded-full" />
          </div>
          <p className="absolute bottom-3 text-xs text-white/60">Align barcode with the box</p>
        </div>
      )}
      {status === "starting" && <div className="absolute inset-0 flex items-center justify-center bg-black/70"><p className="text-white text-sm animate-pulse">Starting camera…</p></div>}
      {status === "error" && <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center bg-black"><p className="text-white/90 text-sm">{errorMsg}</p><button type="button" onClick={onClose} className="text-xs underline text-white/50">Close</button></div>}
      <button type="button" onClick={() => { stopStream(); onClose(); }} className="absolute top-2.5 right-2.5 z-30 h-8 w-8 rounded-full bg-black/60 flex items-center justify-center text-white"><X className="h-4 w-4" /></button>
    </div>
  );
}

// ─── Public component: picks the right scanner based on device ────────────────
export function BarcodeScanner({ onDetected, onClose }: Props) {
  const [isMobile, setIsMobile] = useState<boolean | null>(null);

  useEffect(() => {
    // Mobile = touch device with a small screen or Android/iOS UA
    setIsMobile(
      window.matchMedia("(max-width: 767px)").matches ||
      /Android|iPhone|iPad/i.test(navigator.userAgent)
    );
  }, []);

  if (isMobile === null) return null; // SSR / before hydration

  if (isMobile) return <MobileScanner onDetected={onDetected} onClose={onClose} />;
  return <DesktopScanner onDetected={onDetected} onClose={onClose} />;
}
