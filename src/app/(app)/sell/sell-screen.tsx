"use client";

import { useState, useRef, useCallback } from "react";
import { v4 as uuidv4 } from "uuid";
import { useRouter } from "next/navigation";
import { Search, X, Camera, ShoppingCart, Minus, Plus, ChevronRight, RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatKES } from "@/lib/money";
import { createSale } from "./actions";
import { getDeviceLabel } from "@/lib/device";
import type { Product } from "@/lib/catalog";
import type { Customer } from "@/lib/customers";
import { BarcodeScanner } from "@/components/scanner/barcode-scanner";
import { enqueueSale } from "@/lib/offline/queue";
import { syncPendingSales } from "@/lib/offline/sync";
import { quickCreateCustomer } from "../customers/actions";

type CartItem = Product & { qty: number };

export function SellScreen({
  products,
  customers,
  pochiNumber,
  onRequestRefresh,
  refreshing,
}: {
  products: Product[];
  customers: Customer[];
  pochiNumber: string;
  onRequestRefresh?: () => void;
  refreshing?: boolean;
}) {
  const router = useRouter();
  const [cart, setCart] = useState<CartItem[]>([]);
  const [query, setQuery] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [customerQuery, setCustomerQuery] = useState("");
  const [cartOpen, setCartOpen] = useState(false);
  const [checkout, setCheckout] = useState(false);
  const [payMethod, setPayMethod] = useState<"cash" | "mpesa_pochi" | "split" | "credit">("cash");
  const [cashInput, setCashInput] = useState("");
  const [mpesaCode, setMpesaCode] = useState("");
  const [mpesaCash, setMpesaCash] = useState("");
  const [mpesaM, setMpesaM] = useState("");
  const [success, setSuccess] = useState<{ profit: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [poppedId, setPoppedId] = useState<string | null>(null);
  const [quickName, setQuickName] = useState("");
  const [quickPending, setQuickPending] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const total = cart.reduce((s, i) => s + i.qty * i.priceCents, 0);
  const cartCount = cart.reduce((s, i) => s + i.qty, 0);

  // Filtered products for search
  const filtered = query.trim()
    ? products.filter(
        (p) =>
          p.name.toLowerCase().includes(query.toLowerCase()) ||
          p.sku.toLowerCase().includes(query.toLowerCase()) ||
          (p.barcode && p.barcode.includes(query))
      )
    : products.filter((p) => p.stockQty > 0);

  const cartMap = Object.fromEntries(cart.map((i) => [i.id, i.qty]));

  function popEffect(id: string) {
    setPoppedId(id);
    setTimeout(() => setPoppedId(null), 200);
  }

  function addToCart(product: Product) {
    popEffect(product.id);
    setCart((prev) => {
      const existing = prev.find((i) => i.id === product.id);
      if (existing) return prev.map((i) => i.id === product.id ? { ...i, qty: i.qty + 1 } : i);
      return [...prev, { ...product, qty: 1 }];
    });
    setQuery("");
  }

  function handleBarcodeDetected(barcode: string) {
    const product = products.find((p) => p.barcode === barcode);
    setScannerOpen(false);
    if (product) {
      addToCart(product);
      try { new Audio("/tick.mp3").play(); } catch {}
    } else {
      setQuery(barcode);
      searchRef.current?.focus();
    }
  }

  function updateQty(id: string, delta: number) {
    setCart((prev) =>
      prev
        .map((i) => i.id === id ? { ...i, qty: Math.max(0, i.qty + delta) } : i)
        .filter((i) => i.qty > 0)
    );
  }

  function clearCart() {
    setCart([]);
    setCartOpen(false);
    setCheckout(false);
    setSuccess(null);
    setError(null);
    setCashInput("");
    setMpesaCode("");
    setSelectedCustomer(null);
  }

  const filteredCustomers = customerQuery
    ? customers.filter(
        (c) =>
          c.name.toLowerCase().includes(customerQuery.toLowerCase()) ||
          (c.alias && c.alias.toLowerCase().includes(customerQuery.toLowerCase()))
      )
    : customers.slice(0, 10);

  async function handleConfirm() {
    if (cart.length === 0) return;
    if (payMethod === "credit" && !selectedCustomer) {
      setError("Chagua mteja kwa mkopo · Select a customer for credit");
      return;
    }
    const salePayload = {
      clientId: uuidv4(),
      customerId: selectedCustomer?.id ?? null,
      items: cart.map((i) => ({
        productId: i.id,
        qty: i.qty,
        unitPriceCents: i.priceCents,
        unitCostCents: i.costCents,
      })),
      paymentMethod: payMethod,
      cashAmountCents: payMethod === "cash" ? total : payMethod === "split" ? Math.round(Number(mpesaCash) * 100) : 0,
      mpesaAmountCents: payMethod === "split" ? Math.round(Number(mpesaM) * 100) : (payMethod === "mpesa_pochi" ? total : 0),
      mpesaCode: mpesaCode || null,
      deviceLabel: getDeviceLabel(),
    };

    if (!navigator.onLine) {
      await enqueueSale(salePayload.clientId, salePayload);
      window.dispatchEvent(new CustomEvent("duka:sync-change"));
      setSuccess({ profit: 0, total });
      setTimeout(clearCart, 3500);
      return;
    }

    setSuccess({ profit: 0, total });
    const autoClose = setTimeout(clearCart, 4000);

    createSale(salePayload)
      .then((result) => {
        setSuccess({ profit: result.profitCents ?? 0, total: result.totalCents ?? 0 });
        router.refresh();
        syncPendingSales().catch(console.error);
      })
      .catch((err: unknown) => {
        const msg = (err as Error).message ?? "Failed";
        if (msg.includes("fetch") || msg.includes("network") || msg.includes("Network")) {
          enqueueSale(salePayload.clientId, salePayload).catch(console.error);
          window.dispatchEvent(new CustomEvent("duka:sync-change"));
        } else {
          clearTimeout(autoClose);
          setSuccess(null);
          setError(msg);
        }
      });
  }

  const change = payMethod === "cash" ? Math.round(Number(cashInput) * 100) - total : 0;

  // ────────────────────────────────────────────────────────────────
  // SUCCESS SCREEN
  // ────────────────────────────────────────────────────────────────
  if (success) {
    return (
      <div className="flex flex-col items-center justify-center gap-6 py-24 text-center">
        <div className="h-24 w-24 rounded-full green-bg flex items-center justify-center text-4xl shadow-lg">
          ✓
        </div>
        <div>
          <p className="text-[13px] uppercase tracking-[0.2em] text-[var(--fg-muted)] mb-1">Imeuzwa · Sold</p>
          <p className="font-bold text-5xl num">{formatKES(success.total)}</p>
          {success.profit > 0 && (
            <p className="text-sm mt-1" style={{ color: "var(--green)" }}>
              +{formatKES(success.profit)} faida · profit
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={clearCart}
          className="mt-2 px-8 py-4 rounded-2xl accent-bg text-base font-semibold shadow active:scale-95 transition-transform"
        >
          Uzo Mpya · New Sale
        </button>
      </div>
    );
  }

  // ────────────────────────────────────────────────────────────────
  // CHECKOUT SCREEN
  // ────────────────────────────────────────────────────────────────
  if (checkout) {
    return (
      <div className="max-w-lg mx-auto space-y-5 pt-2">
        <button
          type="button"
          onClick={() => { setCheckout(false); setError(null); }}
          className="flex items-center gap-2 text-sm text-[var(--fg-muted)] active:opacity-70"
        >
          ← Rudi · Back
        </button>

        {/* Total */}
        <div className="rounded-2xl p-5 accent-bg text-center shadow-md">
          <p className="text-sm opacity-80 uppercase tracking-[0.18em] mb-1">Jumla · Total</p>
          <p className="font-bold text-5xl num">{formatKES(total)}</p>
        </div>

        {/* Payment method */}
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[var(--fg-muted)] mb-2">Malipo · Payment</p>
          <div className="grid grid-cols-2 gap-2">
            {(["cash", "mpesa_pochi", "split", "credit"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setPayMethod(m)}
                className={`rounded-2xl px-4 py-4 text-sm font-semibold border transition-all active:scale-95 ${
                  payMethod === m
                    ? "accent-bg border-transparent shadow-sm"
                    : "hairline hover:surface"
                }`}
              >
                {m === "mpesa_pochi" ? "M-PESA Pochi" : m === "split" ? "Cash + M-PESA" : m === "credit" ? "Mkopo · Credit" : "Pesa · Cash"}
              </button>
            ))}
          </div>
        </div>

        {payMethod === "cash" && (
          <div className="space-y-3">
            <p className="text-xs uppercase tracking-[0.18em] text-[var(--fg-muted)]">Pesa uliyopokea · Amount received (KES)</p>
            <Input
              type="number"
              inputMode="decimal"
              value={cashInput}
              onChange={(e) => setCashInput(e.target.value)}
              autoFocus
              placeholder="0"
              className="text-2xl h-14"
            />
            {cashInput && (
              <div className={`rounded-xl px-4 py-3 text-base font-semibold num ${
                change >= 0
                  ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "bg-red-50 dark:bg-red-950/30 text-red-600"
              }`}>
                {change >= 0
                  ? `Chenji: ${formatKES(change)}`
                  : `Pungufu: ${formatKES(Math.abs(change))}`}
              </div>
            )}
          </div>
        )}

        {payMethod === "mpesa_pochi" && (
          <div className="space-y-3">
            <div className="rounded-2xl border hairline p-5 text-center surface">
              <p className="text-xs text-[var(--fg-muted)] uppercase tracking-[0.15em] mb-2">Tuma Pochi</p>
              <p className="font-mono text-3xl font-bold num">{pochiNumber || "—"}</p>
              <p className="num text-xl mt-1 font-semibold">{formatKES(total)}</p>
            </div>
            <div className="space-y-1.5">
              <p className="text-xs text-[var(--fg-muted)] uppercase tracking-[0.18em]">Nambari M-PESA (optional)</p>
              <Input
                value={mpesaCode}
                onChange={(e) => setMpesaCode(e.target.value.toUpperCase())}
                placeholder="e.g. RCX1A2B3C4"
              />
            </div>
          </div>
        )}

        {payMethod === "split" && (
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <p className="text-xs text-[var(--fg-muted)] uppercase tracking-[0.18em]">Cash (KES)</p>
              <Input type="number" inputMode="decimal" value={mpesaCash} onChange={(e) => setMpesaCash(e.target.value)} placeholder="0" />
            </div>
            <div className="space-y-1.5">
              <p className="text-xs text-[var(--fg-muted)] uppercase tracking-[0.18em]">M-PESA (KES)</p>
              <Input type="number" inputMode="decimal" value={mpesaM} onChange={(e) => setMpesaM(e.target.value)} placeholder="0" />
            </div>
            {mpesaCash && mpesaM && (
              <div className="col-span-2 rounded-xl px-4 py-3 text-sm font-medium surface">
                {Math.round((Number(mpesaCash) + Number(mpesaM)) * 100) !== total
                  ? <span className="text-red-500">Jumla {formatKES(Math.round((Number(mpesaCash) + Number(mpesaM)) * 100))} ≠ {formatKES(total)}</span>
                  : <span style={{ color: "var(--green)" }}>✓ Sawa · Amounts match</span>
                }
              </div>
            )}
          </div>
        )}

        {payMethod === "credit" && (
          <div className="space-y-3">
            {selectedCustomer ? (
              <div className="rounded-2xl border hairline p-4 flex items-center justify-between surface">
                <div>
                  <p className="font-semibold">{selectedCustomer.name}</p>
                  <p className="text-xs text-[var(--fg-muted)]">Mkopo · Credit customer</p>
                </div>
                <button type="button" onClick={() => setSelectedCustomer(null)} className="text-xs text-[var(--fg-muted)] underline">Badili</button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="rounded-2xl border hairline overflow-hidden">
                  <div className="p-3 hairline-b">
                    <input
                      value={customerQuery}
                      onChange={(e) => setCustomerQuery(e.target.value)}
                      placeholder="Tafuta mteja · Search customer…"
                      className="w-full bg-transparent text-sm focus:outline-none"
                    />
                  </div>
                  <div className="max-h-40 overflow-y-auto">
                    {filteredCustomers.map((c) => (
                      <button key={c.id} type="button"
                        onClick={() => { setSelectedCustomer(c); setCustomerQuery(""); }}
                        className="w-full text-left px-4 py-3 text-sm hairline-b hover:surface transition-colors last:border-0">
                        {c.name}{c.alias ? ` (${c.alias})` : ""}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="text-xs text-[var(--fg-muted)] text-center">— au ongeza mpya —</p>
                <div className="flex gap-2">
                  <Input value={quickName} onChange={(e) => setQuickName(e.target.value)} placeholder="Jina la mteja mpya" className="flex-1" />
                  <Button type="button" disabled={!quickName.trim() || quickPending}
                    onClick={async () => {
                      if (!quickName.trim()) return;
                      setQuickPending(true);
                      try {
                        const c = await quickCreateCustomer(quickName.trim());
                        setSelectedCustomer(c as Customer);
                        setQuickName("");
                      } finally { setQuickPending(false); }
                    }}>
                    {quickPending ? "…" : "Ongeza"}
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {error && (
          <div className="rounded-xl px-4 py-3 text-sm font-medium bg-red-50 dark:bg-red-950/30 text-red-600">
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={handleConfirm}
          className="w-full accent-bg rounded-2xl py-5 text-lg font-bold shadow-lg active:scale-[0.98] transition-transform"
        >
          Thibitisha · Confirm — {formatKES(total)}
        </button>

        {/* Cart summary */}
        <div className="hairline-t pt-4 space-y-1.5">
          <p className="text-xs uppercase tracking-[0.18em] text-[var(--fg-muted)] mb-2">Bidhaa · Items</p>
          {cart.map((i) => (
            <div key={i.id} className="flex justify-between text-sm">
              <span className="text-[var(--fg-muted)]">{i.qty}× {i.name}</span>
              <span className="num font-medium">{formatKES(i.qty * i.priceCents)}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ────────────────────────────────────────────────────────────────
  // MAIN SELL SCREEN — product grid
  // ────────────────────────────────────────────────────────────────
  return (
    <div className="relative">

      {/* ── Search bar ── */}
      <div className="flex items-center gap-2 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--fg-muted)] pointer-events-none" />
          <input
            ref={searchRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tafuta bidhaa · Search…"
            className="w-full surface border hairline rounded-2xl pl-10 pr-10 py-3.5 text-sm focus:outline-none focus:border-[var(--accent)] transition-colors"
          />
          {query && (
            <button type="button" onClick={() => setQuery("")}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--fg-muted)]">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => setScannerOpen((v) => !v)}
          className={`h-12 w-12 flex items-center justify-center rounded-2xl border hairline transition-all active:scale-90 flex-shrink-0 ${scannerOpen ? "accent-bg" : "surface hover:border-[var(--accent)]"}`}
          aria-label="Scanner"
        >
          <Camera className={`h-5 w-5 ${scannerOpen ? "text-[var(--accent-fg)]" : ""}`} />
        </button>
        {onRequestRefresh && (
          <button
            type="button"
            onClick={onRequestRefresh}
            disabled={refreshing}
            className="h-12 w-12 flex items-center justify-center rounded-2xl border hairline surface transition-all active:scale-90 flex-shrink-0 disabled:opacity-40"
            aria-label="Refresh"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          </button>
        )}
      </div>

      {scannerOpen && (
        <div className="mb-4">
          <BarcodeScanner onDetected={handleBarcodeDetected} onClose={() => setScannerOpen(false)} />
        </div>
      )}

      {/* ── No results ── */}
      {query && filtered.length === 0 && (
        <p className="text-center text-sm text-[var(--fg-muted)] py-8">
          Hakuna bidhaa · No products match "{query}"
        </p>
      )}

      {/* ── Product grid ── */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 pb-32">
        {filtered.map((p) => {
          const inCart = cartMap[p.id] ?? 0;
          const outOfStock = p.stockQty <= 0;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => !outOfStock && addToCart(p)}
              disabled={outOfStock}
              className={`relative flex flex-col justify-between rounded-2xl border text-left transition-all active:scale-[0.96] select-none p-4 min-h-[110px]
                ${poppedId === p.id ? "card-pop" : ""}
                ${outOfStock
                  ? "opacity-40 cursor-not-allowed hairline surface"
                  : inCart > 0
                    ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                    : "hairline surface hover:border-[var(--accent)]/50"
                }`}
            >
              {/* Cart badge */}
              {inCart > 0 && (
                <span className="absolute top-2.5 right-2.5 h-6 w-6 accent-bg rounded-full flex items-center justify-center text-xs font-bold shadow-sm">
                  {inCart}
                </span>
              )}

              <div className="flex-1">
                <p className={`font-semibold text-sm leading-snug pr-7 ${inCart > 0 ? "text-[var(--accent)]" : ""}`}>
                  {p.name}
                </p>
                <p className="text-[11px] text-[var(--fg-muted)] mt-0.5">{p.category}</p>
              </div>

              <div className="mt-3 flex items-end justify-between">
                <p className={`num text-base font-bold ${inCart > 0 ? "text-[var(--accent)]" : ""}`}>
                  {formatKES(p.priceCents)}
                </p>
                {outOfStock ? (
                  <span className="text-[10px] uppercase tracking-wide text-[var(--fg-muted)]">Imeisha</span>
                ) : (
                  <span className="text-[10px] text-[var(--fg-muted)]">{p.stockQty} left</span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* ── Floating cart bar ── */}
      {cart.length > 0 && !cartOpen && (
        <div className="fixed bottom-16 left-0 right-0 px-4 pb-2 z-30">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="w-full accent-bg rounded-2xl flex items-center justify-between px-5 py-4 shadow-xl active:scale-[0.98] transition-transform"
          >
            <div className="flex items-center gap-3">
              <span className="h-7 w-7 rounded-full bg-black/20 flex items-center justify-center text-xs font-bold">
                {cartCount}
              </span>
              <span className="font-semibold">Angalia Kikapu · View Cart</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="num font-bold">{formatKES(total)}</span>
              <ChevronRight className="h-4 w-4" />
            </div>
          </button>
        </div>
      )}

      {/* ── Cart bottom sheet ── */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setCartOpen(false)}
          />

          {/* Sheet */}
          <div
            className="relative rounded-t-3xl border-t border-l border-r hairline slide-up overflow-hidden"
            style={{ background: "var(--bg-elev)", maxHeight: "85dvh" }}
          >
            {/* Drag handle */}
            <div className="flex justify-center pt-3 pb-1">
              <div className="h-1 w-10 rounded-full bg-[var(--hairline)]" />
            </div>

            <div className="flex items-center justify-between px-5 py-3 border-b hairline">
              <div>
                <p className="font-semibold text-base">Kikapu · Cart</p>
                <p className="text-xs text-[var(--fg-muted)]">{cartCount} bidhaa · {cartCount} item{cartCount !== 1 ? "s" : ""}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={clearCart}
                  className="h-9 w-9 flex items-center justify-center rounded-xl border hairline text-[var(--fg-muted)] active:bg-red-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setCartOpen(false)}
                  className="h-9 w-9 flex items-center justify-center rounded-xl border hairline text-[var(--fg-muted)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Cart items */}
            <div className="overflow-y-auto px-4" style={{ maxHeight: "calc(85dvh - 200px)" }}>
              {cart.map((item) => (
                <div key={item.id} className="flex items-center gap-3 py-3.5 hairline-b last:border-0">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{item.name}</p>
                    <p className="text-xs text-[var(--fg-muted)] num">{formatKES(item.priceCents)} kila moja</p>
                  </div>
                  {/* Qty controls */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateQty(item.id, -1)}
                      className="h-9 w-9 rounded-full border hairline flex items-center justify-center active:scale-90 surface"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="num w-7 text-center font-bold text-base">{item.qty}</span>
                    <button
                      type="button"
                      onClick={() => updateQty(item.id, 1)}
                      className="h-9 w-9 rounded-full border hairline flex items-center justify-center active:scale-90 surface"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <span className="num text-sm font-semibold w-16 text-right">{formatKES(item.qty * item.priceCents)}</span>
                </div>
              ))}
            </div>

            {/* Checkout button */}
            <div className="px-4 pt-3 pb-4 border-t hairline" style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom))" }}>
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm text-[var(--fg-muted)]">Jumla · Total</p>
                <p className="num font-bold text-xl">{formatKES(total)}</p>
              </div>
              <button
                type="button"
                onClick={() => { setCartOpen(false); setCheckout(true); }}
                className="w-full accent-bg rounded-2xl py-4 text-base font-bold shadow active:scale-[0.98] transition-transform"
              >
                Lipia · Checkout →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
