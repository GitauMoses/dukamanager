"use client";

import { useState, useRef } from "react";
import { v4 as uuidv4 } from "uuid";
import { useRouter } from "next/navigation";
import { Search, X, Plus, Minus, ShoppingCart, Camera, ChevronRight, RefreshCw } from "lucide-react";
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
type Tab = "products" | "cart";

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
  const [showCustomerPicker, setShowCustomerPicker] = useState(false);
  const [checkout, setCheckout] = useState(false);
  const [payMethod, setPayMethod] = useState<"cash" | "mpesa_pochi" | "split" | "credit">("cash");
  const [cashInput, setCashInput] = useState("");
  const [mpesaCode, setMpesaCode] = useState("");
  const [mpesaCash, setMpesaCash] = useState("");
  const [mpesaM, setMpesaM] = useState("");
  const [success, setSuccess] = useState<{ profit: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<Tab>("products");
  const [addedToast, setAddedToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [quickName, setQuickName] = useState("");
  const [quickPending, setQuickPending] = useState(false);

  const total = cart.reduce((s, i) => s + i.qty * i.priceCents, 0);

  const filtered = query.trim()
    ? products.filter(
        (p) =>
          p.name.toLowerCase().includes(query.toLowerCase()) ||
          p.sku.toLowerCase().includes(query.toLowerCase()) ||
          (p.barcode && p.barcode.includes(query))
      )
    : [];

  const recentIds = cart.map((i) => i.id);
  const quick = products
    .filter((p) => !recentIds.includes(p.id) && p.stockQty > 0)
    .slice(0, 12);

  function showToast(name: string) {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setAddedToast(name);
    toastTimer.current = setTimeout(() => setAddedToast(null), 2000);
  }

  function addToCart(product: Product, fromScan = false) {
    setCart((prev) => {
      const existing = prev.find((i) => i.id === product.id);
      if (existing) return prev.map((i) => i.id === product.id ? { ...i, qty: i.qty + 1 } : i);
      return [...prev, { ...product, qty: 1 }];
    });
    setQuery("");
    if (fromScan) showToast(product.name);
  }

  function handleBarcodeDetected(barcode: string) {
    const product = products.find((p) => p.barcode === barcode);
    setScannerOpen(false);
    if (product) {
      addToCart(product, true);
      try { new Audio("/tick.mp3").play(); } catch {}
    } else {
      setQuery(barcode);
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
    setCheckout(false);
    setSuccess(null);
    setError(null);
    setCashInput("");
    setMpesaCode("");
    setMobileTab("products");
  }

  async function handleConfirm() {
    if (cart.length === 0) return;
    if (payMethod === "credit" && !selectedCustomer) {
      setError("Select a customer for credit sales");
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
      setTimeout(clearCart, 3000);
      return;
    }

    // ── Optimistic: show success immediately so the cashier can move on ──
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
          // Real error — revert optimistic update
          clearTimeout(autoClose);
          setSuccess(null);
          setCheckout(true);
          setError(msg);
        }
      });
  }

  const change = payMethod === "cash" ? Math.round(Number(cashInput) * 100) - total : 0;
  const filteredCustomers = customerQuery
    ? customers.filter(
        (c) =>
          c.name.toLowerCase().includes(customerQuery.toLowerCase()) ||
          (c.alias && c.alias.toLowerCase().includes(customerQuery.toLowerCase()))
      )
    : customers.slice(0, 10);

  // ────────────────────────────────────────────────────────────
  // SUCCESS SCREEN
  // ────────────────────────────────────────────────────────────
  if (success) {
    return (
      <div className="flex flex-col items-center justify-center gap-5 py-20 text-center">
        <div className="h-20 w-20 rounded-full accent-bg flex items-center justify-center text-3xl">✓</div>
        <div>
          <p className="display text-4xl tracking-tightest">{formatKES(success.total)}</p>
          {success.profit > 0 && (
            <p className="text-sm text-lime-700 dark:text-lime-400 mt-1">
              +{formatKES(success.profit)} profit
            </p>
          )}
        </div>
        <Button variant="ghost" size="lg" onClick={clearCart}>New sale →</Button>
      </div>
    );
  }

  // ────────────────────────────────────────────────────────────
  // CHECKOUT PANEL (full-screen on mobile when checkout is open)
  // ────────────────────────────────────────────────────────────
  if (checkout) {
    return (
      <div className="space-y-6 pt-4 max-w-lg mx-auto">
        {/* Back + total */}
        <div className="flex items-center gap-4">
          <button type="button" onClick={() => setCheckout(false)} className="h-10 w-10 flex items-center justify-center rounded-full border hairline">
            ←
          </button>
          <div>
            <p className="text-xs text-muted uppercase tracking-[0.18em]">Total</p>
            <p className="display num text-3xl tracking-tightest">{formatKES(total)}</p>
          </div>
        </div>

        {/* Payment method */}
        <div className="grid grid-cols-2 gap-2">
          {(["cash", "mpesa_pochi", "split", "credit"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setPayMethod(m)}
              className={`rounded-2xl px-4 py-3.5 text-sm font-medium border transition-colors ${payMethod === m ? "accent-bg border-transparent" : "hairline hover:surface"}`}
            >
              {m === "mpesa_pochi" ? "M-PESA Pochi" : m === "split" ? "Cash + M-PESA" : m === "credit" ? "Credit" : "Cash"}
            </button>
          ))}
        </div>

        {payMethod === "cash" && (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <p className="text-xs text-muted uppercase tracking-[0.18em]">Amount received (KES)</p>
              <Input
                type="number"
                inputMode="decimal"
                value={cashInput}
                onChange={(e) => setCashInput(e.target.value)}
                autoFocus
                placeholder="0"
                className="text-2xl h-14"
              />
            </div>
            {cashInput && (
              <p className={`num text-base font-medium ${change >= 0 ? "text-lime-700 dark:text-lime-400" : "text-clay-500"}`}>
                Change: {formatKES(Math.max(0, change))}{change < 0 ? " (short)" : ""}
              </p>
            )}
          </div>
        )}

        {payMethod === "mpesa_pochi" && (
          <div className="space-y-3">
            <div className="rounded-2xl border hairline p-5 text-center">
              <p className="text-xs text-muted uppercase tracking-[0.18em] mb-2">Send to Pochi</p>
              <p className="font-mono text-2xl font-bold">{pochiNumber || "—"}</p>
              <p className="num text-xl mt-1">{formatKES(total)}</p>
            </div>
            <div className="space-y-1.5">
              <p className="text-xs text-muted uppercase tracking-[0.18em]">M-PESA code (optional)</p>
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
              <p className="text-xs text-muted uppercase tracking-[0.18em]">Cash (KES)</p>
              <Input type="number" inputMode="decimal" value={mpesaCash} onChange={(e) => setMpesaCash(e.target.value)} placeholder="0" />
            </div>
            <div className="space-y-1.5">
              <p className="text-xs text-muted uppercase tracking-[0.18em]">M-PESA (KES)</p>
              <Input type="number" inputMode="decimal" value={mpesaM} onChange={(e) => setMpesaM(e.target.value)} placeholder="0" />
            </div>
            {mpesaCash && mpesaM && (
              <div className="col-span-2">
                {Math.round((Number(mpesaCash) + Number(mpesaM)) * 100) !== total ? (
                  <p className="text-sm text-clay-500">Sum {formatKES(Math.round((Number(mpesaCash) + Number(mpesaM)) * 100))} ≠ {formatKES(total)}</p>
                ) : (
                  <p className="text-sm text-lime-700 dark:text-lime-400">✓ Amounts match</p>
                )}
              </div>
            )}
          </div>
        )}

        {payMethod === "credit" && (
          <div className="space-y-3">
            {selectedCustomer ? (
              <div className="rounded-2xl border hairline p-4 flex items-center justify-between">
                <div>
                  <p className="font-medium">{selectedCustomer.name}</p>
                  <p className="text-xs text-muted">Credit customer</p>
                </div>
                <button type="button" onClick={() => setSelectedCustomer(null)} className="text-xs text-muted underline">Change</button>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Search existing */}
                <div className="rounded-2xl border hairline overflow-hidden">
                  <div className="p-3 hairline-b">
                    <input
                      value={customerQuery}
                      onChange={(e) => setCustomerQuery(e.target.value)}
                      placeholder="Search existing customer…"
                      className="w-full bg-transparent text-sm focus:outline-none"
                    />
                  </div>
                  <div className="max-h-40 overflow-y-auto">
                    {filteredCustomers.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => { setSelectedCustomer(c); setCustomerQuery(""); }}
                        className="w-full text-left px-4 py-3 text-sm hairline-b hover:surface transition-colors last:border-0"
                      >
                        {c.name}{c.alias ? ` (${c.alias})` : ""}
                      </button>
                    ))}
                  </div>
                </div>
                {/* Or quick-add */}
                <p className="text-xs text-muted text-center">— or add new —</p>
                <div className="flex gap-2">
                  <Input value={quickName} onChange={(e) => setQuickName(e.target.value)} placeholder="New customer name" className="flex-1" />
                  <Button
                    type="button"
                    disabled={!quickName.trim() || quickPending}
                    onClick={async () => {
                      if (!quickName.trim()) return;
                      setQuickPending(true);
                      try {
                        const c = await quickCreateCustomer(quickName.trim());
                        setSelectedCustomer(c as Customer);
                        setQuickName("");
                      } finally { setQuickPending(false); }
                    }}
                  >
                    {quickPending ? "…" : "Add"}
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {error && <p className="text-sm text-clay-500 bg-clay-50 dark:bg-clay-950 rounded-xl p-3">{error}</p>}

        <Button size="xl" className="w-full" onClick={handleConfirm}>
          Confirm sale — {formatKES(total)} →
        </Button>

        {/* Cart summary (read-only reminder) */}
        <div className="hairline-t pt-4 space-y-1">
          {cart.map((i) => (
            <div key={i.id} className="flex justify-between text-sm text-muted">
              <span>{i.qty}× {i.name}</span>
              <span className="num">{formatKES(i.qty * i.priceCents)}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ────────────────────────────────────────────────────────────
  // MAIN SELL SCREEN
  // ────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col h-[calc(100dvh-7rem)]">

      {/* ── Mobile tabs ── */}
      <div className="flex md:hidden border-b hairline mb-0 flex-shrink-0">
        <button
          type="button"
          onClick={() => setMobileTab("products")}
          className={`flex-1 py-3.5 text-sm font-medium transition-colors ${mobileTab === "products" ? "border-b-2 border-[var(--fg)]" : "text-muted"}`}
        >
          Products
        </button>
        <button
          type="button"
          onClick={() => setMobileTab("cart")}
          className={`flex-1 py-3.5 text-sm font-medium transition-colors relative ${mobileTab === "cart" ? "border-b-2 border-[var(--fg)]" : "text-muted"}`}
        >
          Cart
          {cart.length > 0 && (
            <span className="ml-1.5 inline-flex items-center justify-center h-5 w-5 rounded-full accent-bg text-xs font-bold">
              {cart.length}
            </span>
          )}
        </button>
      </div>

      {/* ── Desktop: side by side / Mobile: tab panels ── */}
      <div className="flex flex-1 overflow-hidden md:gap-8 pt-4">

        {/* LEFT — Products panel */}
        <div className={`${mobileTab === "cart" ? "hidden" : "flex"} md:flex flex-col gap-4 w-full md:w-1/2 overflow-y-auto pb-24 md:pb-4`}>

          {/* Search + scanner */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search products or barcode…"
                className="w-full bg-transparent border hairline rounded-full pl-9 pr-4 py-3 text-sm focus:outline-none focus:border-[var(--fg)]"
              />
              {query && (
                <button type="button" onClick={() => setQuery("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted">
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setScannerOpen((v) => !v)}
              className={`h-11 w-11 flex items-center justify-center rounded-full border hairline transition-colors flex-shrink-0 ${scannerOpen ? "accent-bg" : "hover:surface"}`}
              aria-label="Toggle scanner"
            >
              <Camera className="h-4.5 w-4.5" />
            </button>
            {onRequestRefresh && (
              <button
                type="button"
                onClick={onRequestRefresh}
                disabled={refreshing}
                className="h-11 w-11 flex items-center justify-center rounded-full border hairline transition-colors flex-shrink-0 hover:surface disabled:opacity-50"
                aria-label="Refresh products"
              >
                <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
              </button>
            )}
          </div>

          {scannerOpen && (
            <BarcodeScanner onDetected={handleBarcodeDetected} onClose={() => setScannerOpen(false)} />
          )}

          {/* Search results */}
          {query && filtered.length > 0 && (
            <div className="surface rounded-2xl overflow-hidden border hairline">
              {filtered.slice(0, 12).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => addToCart(p)}
                  className="w-full flex items-center justify-between px-4 py-4 hairline-b text-left hover:bg-[var(--bg)] active:bg-[var(--bg-elev)] transition-colors last:border-0"
                >
                  <div>
                    <p className="text-sm font-medium">{p.name}</p>
                    <p className="text-xs text-muted mt-0.5">{p.category} · {p.stockQty} in stock</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="num text-sm font-medium">{formatKES(p.priceCents)}</span>
                    <Plus className="h-4 w-4 text-muted" />
                  </div>
                </button>
              ))}
            </div>
          )}
          {query && filtered.length === 0 && (
            <p className="text-sm text-muted text-center py-4">No products match "{query}"</p>
          )}

          {/* Quick-add chips */}
          {!query && (
            <div className="flex flex-wrap gap-2">
              {quick.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => addToCart(p)}
                  className="flex items-center gap-1.5 rounded-full border hairline px-3.5 py-2.5 text-sm active:scale-95 hover:surface transition-all"
                >
                  <span>{p.name}</span>
                  <span className="num text-muted text-xs">{formatKES(p.priceCents)}</span>
                </button>
              ))}
            </div>
          )}

          {/* Customer */}
          <div className="relative mt-2">
            <button
              type="button"
              onClick={() => setShowCustomerPicker((v) => !v)}
              className="flex items-center gap-2 text-sm text-muted hover:text-[var(--fg)] transition-colors py-1"
            >
              <span>{selectedCustomer ? `👤 ${selectedCustomer.name}` : "Walk-in customer"}</span>
              <span className="text-xs underline">change</span>
            </button>
            {showCustomerPicker && (
              <div className="absolute z-20 top-9 left-0 w-80 surface border hairline rounded-2xl overflow-hidden shadow-xl">
                <div className="p-3 hairline-b">
                  <input
                    autoFocus
                    value={customerQuery}
                    onChange={(e) => setCustomerQuery(e.target.value)}
                    placeholder="Search customers…"
                    className="w-full bg-transparent text-sm px-2 py-1 focus:outline-none"
                  />
                </div>
                <div className="max-h-56 overflow-y-auto">
                  <button
                    type="button"
                    onClick={() => { setSelectedCustomer(null); setShowCustomerPicker(false); }}
                    className="w-full text-left px-4 py-3.5 text-sm hairline-b hover:bg-[var(--bg)] transition-colors text-muted"
                  >
                    Walk-in (no customer)
                  </button>
                  {filteredCustomers.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => { setSelectedCustomer(c); setShowCustomerPicker(false); setCustomerQuery(""); }}
                      className="w-full text-left px-4 py-3.5 text-sm hairline-b hover:bg-[var(--bg)] transition-colors last:border-0"
                    >
                      <p className="font-medium">{c.name}</p>
                      {c.alias && <p className="text-xs text-muted">{c.alias}</p>}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT — Cart panel */}
        <div className={`${mobileTab === "products" ? "hidden" : "flex"} md:flex flex-col w-full md:w-1/2 overflow-y-auto pb-32 md:pb-4`}>
          {cart.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-3 text-muted py-16">
              <ShoppingCart className="h-12 w-12 opacity-20" />
              <p className="text-sm">Cart is empty</p>
              <button type="button" className="md:hidden text-sm underline text-muted" onClick={() => setMobileTab("products")}>
                Add products →
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs uppercase tracking-[0.18em] text-muted">{cart.length} item{cart.length !== 1 ? "s" : ""}</p>
                <button type="button" onClick={clearCart} className="text-xs text-muted hover:text-clay-500">Clear all</button>
              </div>
              <div className="hairline-t">
                {cart.map((item) => (
                  <div key={item.id} className="flex items-center gap-3 hairline-b py-3.5">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{item.name}</p>
                      <p className="text-xs text-muted num">{formatKES(item.priceCents)} each</p>
                    </div>
                    {/* Qty controls — big touch targets */}
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, -1)}
                        className="h-10 w-10 rounded-full border hairline flex items-center justify-center hover:surface active:scale-95"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="num w-7 text-center text-base font-medium">{item.qty}</span>
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, 1)}
                        className="h-10 w-10 rounded-full border hairline flex items-center justify-center hover:surface active:scale-95"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <span className="num text-sm font-medium w-20 text-right">{formatKES(item.qty * item.priceCents)}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* ── Sticky bottom bar (mobile: products tab when cart has items) ── */}
      {mobileTab === "products" && cart.length > 0 && (
        <div className="md:hidden fixed bottom-16 left-0 right-0 px-4 pb-2 z-30">
          <button
            type="button"
            onClick={() => setMobileTab("cart")}
            className="w-full flex items-center justify-between accent-bg rounded-2xl px-5 py-4 shadow-lg"
          >
            <div className="flex items-center gap-3">
              <span className="h-6 w-6 rounded-full bg-black/20 flex items-center justify-center text-xs font-bold">
                {cart.length}
              </span>
              <span className="text-sm font-medium">View cart</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="num font-semibold">{formatKES(total)}</span>
              <ChevronRight className="h-4 w-4" />
            </div>
          </button>
        </div>
      )}

      {/* ── Checkout bar (cart tab, desktop always) ── */}
      {cart.length > 0 && (mobileTab === "cart" || true) && (
        <div className={`${mobileTab === "products" ? "hidden md:flex" : "flex"} md:hidden fixed bottom-16 left-0 right-0 px-4 pb-2 z-30`}>
          <button
            type="button"
            onClick={() => setCheckout(true)}
            className="w-full flex items-center justify-between bg-[var(--fg)] text-[var(--bg)] rounded-2xl px-5 py-4 shadow-lg"
          >
            <span className="text-sm font-medium">Checkout</span>
            <div className="flex items-center gap-2">
              <span className="num font-semibold">{formatKES(total)}</span>
              <ChevronRight className="h-4 w-4" />
            </div>
          </button>
        </div>
      )}

      {/* ── Product added toast ── */}
      {addedToast && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[9998] flex items-center gap-3 bg-[var(--fg)] text-[var(--bg)] px-5 py-3 rounded-full shadow-xl text-sm font-medium animate-in fade-in slide-in-from-top-2 duration-200">
          <span className="text-[#d4f227] font-bold text-base">✓</span>
          <span>{addedToast} added to cart</span>
        </div>
      )}

      {/* Desktop checkout bar */}
      {cart.length > 0 && !checkout && (
        <div className="hidden md:flex items-center justify-between pt-4 border-t hairline mt-auto flex-shrink-0">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-muted">Total</p>
            <p className="display num text-4xl tracking-tightest">{formatKES(total)}</p>
          </div>
          <Button size="xl" onClick={() => setCheckout(true)}>Checkout →</Button>
        </div>
      )}
    </div>
  );
}
