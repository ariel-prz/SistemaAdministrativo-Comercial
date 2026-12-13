"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ConeIcon } from "@/components/icons/ConeIcon";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { Modal } from "@/components/ui/Modal";
import { ApiError, apiFetch } from "@/lib/api-client";
import { formatUSD } from "@/server/money";
import { OpenCashForm } from "./caja/OpenCashForm";
import { formatTime, type CurrentCash } from "./caja/types";
import { PaymentPanel } from "./PaymentPanel";
import { Receipt } from "./Receipt";
import type { CartItem, CheckoutResult, PaymentInput, PosCategory, PosProduct, Quote, Shortage } from "./types";

type Stage = "cart" | "pay" | "done";

export function PosTerminal() {
  const [categories, setCategories] = useState<PosCategory[]>([]);
  const [products, setProducts] = useState<PosProduct[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filter, setFilter] = useState<number | "all">("all");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [shortages, setShortages] = useState<Shortage[]>([]);
  const [stage, setStage] = useState<Stage>("cart");
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [result, setResult] = useState<CheckoutResult | null>(null);
  const [bump, setBump] = useState<number | null>(null);
  const quoteSeq = useRef(0);
  // Sin caja abierta no se vende: undefined = cargando.
  const [cash, setCash] = useState<CurrentCash | undefined>(undefined);

  const loadCash = useCallback(async () => {
    try {
      setCash(await apiFetch<CurrentCash>("/api/cash-sessions/current"));
    } catch (e) {
      setLoadError(e instanceof ApiError ? e.message : "No se pudo consultar la caja");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadCash();
  }, [loadCash]);

  const load = useCallback(async () => {
    try {
      const [c, p] = await Promise.all([
        apiFetch<{ categories: PosCategory[] }>("/api/categories"),
        apiFetch<{ products: PosProduct[] }>("/api/products?active=1"),
      ]);
      setCategories([...c.categories].sort((a, b) => a.sort - b.sort));
      setProducts(p.products.filter((x) => x.active));
      setLoadError(null);
    } catch (e) {
      setLoadError(e instanceof ApiError ? e.message : "No se pudo cargar el catálogo");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  // Los totales con IVA siempre los calcula el servidor; se piden con una pausa corta.
  useEffect(() => {
    if (cart.length === 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setQuote(null);
      setQuoteError(null);
      setShortages([]);
      return;
    }
    const seq = ++quoteSeq.current;
    const t = setTimeout(async () => {
      try {
        const q = await apiFetch<Quote>("/api/checkout/quote", { method: "POST", json: { items: cart } });
        if (seq === quoteSeq.current) {
          setQuote(q);
          setQuoteError(null);
          setShortages([]);
        }
      } catch (e) {
        if (seq !== quoteSeq.current) return;
        setQuote(null);
        if (e instanceof ApiError && e.code === "insufficient_stock") {
          setShortages(((e.details as { shortages?: Shortage[] })?.shortages ?? []) as Shortage[]);
          setQuoteError(e.message);
        } else setQuoteError(e instanceof ApiError ? e.message : "No se pudo calcular el total");
      }
    }, 250);
    return () => clearTimeout(t);
  }, [cart]);

  const byId = useMemo(() => new Map((products ?? []).map((p) => [p.id, p])), [products]);
  const visible = (products ?? []).filter((p) => filter === "all" || p.categoryId === filter);
  const localGross = cart.reduce((acc, i) => acc + (byId.get(i.productId)?.priceCents ?? 0) * i.qty, 0);
  const count = cart.reduce((a, i) => a + i.qty, 0);

  function add(id: number) {
    setCart((c) => (c.some((i) => i.productId === id) ? c.map((i) => (i.productId === id ? { ...i, qty: i.qty + 1 } : i)) : [...c, { productId: id, qty: 1 }]));
    setBump(id);
    setTimeout(() => setBump((b) => (b === id ? null : b)), 220);
  }
  function setQty(id: number, qty: number) {
    setCart((c) => (qty <= 0 ? c.filter((i) => i.productId !== id) : c.map((i) => (i.productId === id ? { ...i, qty } : i))));
  }

  async function pay(payment: PaymentInput, customer: { idNumber: string; name: string } | null) {
    setPaying(true);
    setPayError(null);
    try {
      const r = await apiFetch<CheckoutResult>("/api/checkout", {
        method: "POST",
        json: { items: cart, payment, ...(customer ? { customer } : {}) },
      });
      setResult(r);
      setStage("done");
    } catch (e) {
      if (e instanceof ApiError && e.code === "insufficient_stock") {
        setShortages(((e.details as { shortages?: Shortage[] })?.shortages ?? []) as Shortage[]);
        setStage("cart");
      }
      if (e instanceof ApiError && e.code === "caja_cerrada") {
        // Alguien cerró la caja: el carrito se conserva y se pide abrirla de nuevo.
        setStage("cart");
        void loadCash();
      }
      setPayError(e instanceof ApiError ? e.message : "No se pudo procesar el pago");
    } finally {
      setPaying(false);
    }
  }

  function reset() {
    setCart([]);
    setResult(null);
    setPayError(null);
    setStage("cart");
  }

  const total = quote?.totals.totalCents ?? localGross;
  const canPay = cart.length > 0 && quote !== null && !quoteError;

  if (cash && !cash.session) {
    return (
      <div className="mx-auto max-w-xl space-y-4 py-6">
        <h1 className="text-3xl font-semibold">Punto de venta</h1>
        <OpenCashForm compact defaultFloatCents={cash.defaultOpeningFloatCents} onOpened={(session) => setCash({ ...cash, session })} />
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] xl:grid-cols-[minmax(0,1fr)_26rem]">
      <section aria-label="Productos" className="min-w-0">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-3xl font-semibold">Punto de venta</h1>
          {cash?.session && (
            <Link
              href="/pos/caja"
              className="flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-cafe-700 ring-1 ring-cafe-100 hover:bg-rosa-50"
            >
              <span className="size-2 rounded-full bg-emerald-500" aria-hidden />
              Caja abierta · {formatTime(cash.session.openedAt)}
              <span className="text-rosa-600">Cerrar caja</span>
            </Link>
          )}
        </div>
        <div role="tablist" aria-label="Categorías" className="mt-4 flex gap-2 overflow-x-auto pb-1">
          {[{ id: "all" as const, name: "Todos" }, ...categories].map((c) => (
            <button
              key={c.id}
              role="tab"
              aria-selected={filter === c.id}
              onClick={() => setFilter(c.id)}
              className={cn(
                "h-11 shrink-0 rounded-full px-5 text-sm font-semibold transition",
                filter === c.id ? "bg-cafe-700 text-white" : "bg-white text-cafe-700 ring-1 ring-cafe-100 hover:bg-cafe-50",
              )}
            >
              {c.name}
            </button>
          ))}
        </div>

        {loadError && (
          <div className="mt-6 flex items-center justify-between rounded-xl bg-rosa-50 px-4 py-3 text-sm text-rosa-700">
            {loadError}
            <Button variant="secondary" onClick={() => void load()}>
              Reintentar
            </Button>
          </div>
        )}

        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-4">
          {products === null && !loadError && Array.from({ length: 8 }, (_, i) => <li key={i} className="h-44 animate-pulse rounded-2xl bg-white" />)}
          {visible.map((p) => {
            const inCart = cart.find((i) => i.productId === p.id)?.qty ?? 0;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => add(p.id)}
                  aria-label={`Agregar ${p.name}, ${formatUSD(p.priceCents)}`}
                  className={cn(
                    "relative flex h-full w-full flex-col overflow-hidden rounded-2xl bg-white text-left shadow-suave ring-rosa-500 transition active:scale-[0.97]",
                    inCart > 0 && "ring-2",
                    bump === p.id && "scale-[0.97]",
                  )}
                >
                  <div className="relative aspect-[4/3] w-full bg-rosa-50">
                    {p.imageUrl ? (
                      <Image src={p.imageUrl} alt="" fill sizes="(min-width:1536px) 15vw, (min-width:640px) 22vw, 45vw" className="object-cover" />
                    ) : (
                      <div className="grid h-full place-items-center">
                        <ConeIcon className="size-14 opacity-80" />
                      </div>
                    )}
                    {inCart > 0 && (
                      <span className="absolute top-2 right-2 grid min-w-7 place-items-center rounded-full bg-rosa-600 px-2 py-0.5 text-sm font-bold text-white">
                        {inCart}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col justify-between gap-1 p-3">
                    <span className="leading-tight font-semibold text-cafe-900">{p.name}</span>
                    <span className="font-display text-lg text-rosa-600">{formatUSD(p.priceCents)}</span>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <aside aria-label="Pedido" className="lg:sticky lg:top-20 lg:self-start xl:top-6">
        <div className="rounded-[var(--radius-card)] bg-white p-5 shadow-suave">
          <div className="flex items-baseline justify-between">
            <h2 className="text-xl font-semibold">Pedido</h2>
            <span className="text-sm text-cafe-500">{count === 1 ? "1 producto" : `${count} productos`}</span>
          </div>

          {cart.length === 0 ? (
            <div className="py-10 text-center text-cafe-500">
              <ConeIcon className="mx-auto mb-3 size-14 opacity-60" />
              Toca un producto para empezar.
            </div>
          ) : (
            <ul className="mt-4 max-h-[45dvh] divide-y divide-cafe-100 overflow-y-auto">
              {cart.map((i) => {
                const p = byId.get(i.productId);
                const short = shortages.length > 0;
                return (
                  <li key={i.productId} className="flex items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{p?.name}</p>
                      <p className="text-sm text-cafe-500 tabular-nums">{formatUSD((p?.priceCents ?? 0) * i.qty)}</p>
                    </div>
                    <div className={cn("flex items-center rounded-full ring-1", short ? "ring-rojo-500" : "ring-cafe-100")}>
                      <button
                        type="button"
                        aria-label={`Quitar uno de ${p?.name}`}
                        onClick={() => setQty(i.productId, i.qty - 1)}
                        className="grid size-11 place-items-center rounded-full text-xl text-cafe-700 hover:bg-cafe-50"
                      >
                        −
                      </button>
                      <span className="w-7 text-center font-semibold tabular-nums" aria-live="polite">
                        {i.qty}
                      </span>
                      <button
                        type="button"
                        aria-label={`Agregar uno de ${p?.name}`}
                        onClick={() => setQty(i.productId, i.qty + 1)}
                        className="grid size-11 place-items-center rounded-full text-xl text-cafe-700 hover:bg-cafe-50"
                      >
                        +
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {quoteError && (
            <div className="mt-3 rounded-xl bg-rosa-50 px-4 py-3 text-sm text-rosa-700" role="alert">
              <p className="font-semibold">{quoteError}</p>
              {shortages.length > 0 && (
                <ul className="mt-1 list-disc pl-5">
                  {shortages.map((s) => (
                    <li key={s.supplyId}>
                      {s.name}: faltan {s.required - s.available} (hay {s.available})
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <dl className="mt-4 space-y-1 border-t border-cafe-100 pt-4 text-sm">
            <div className="flex justify-between text-cafe-500">
              <dt>Subtotal sin IVA</dt>
              <dd className="tabular-nums">{quote ? formatUSD(quote.totals.subtotalCents) : "—"}</dd>
            </div>
            <div className="flex justify-between text-cafe-500">
              <dt>IVA {quote ? (quote.totals.ivaLabel ?? `${quote.totals.ivaBps / 100} %`) : ""}</dt>
              <dd className="tabular-nums">{quote ? formatUSD(quote.totals.ivaCents) : "—"}</dd>
            </div>
            <div className="flex items-baseline justify-between pt-2">
              <dt className="text-base font-semibold">Total</dt>
              <dd className="font-display text-3xl text-cafe-700 tabular-nums">{formatUSD(total)}</dd>
            </div>
          </dl>

          <div className="mt-4 flex gap-2">
            {cart.length > 0 && (
              <Button variant="ghost" size="lg" onClick={() => setCart([])}>
                Vaciar
              </Button>
            )}
            <Button size="lg" className="flex-1" disabled={!canPay} onClick={() => setStage("pay")}>
              Cobrar
            </Button>
          </div>
        </div>
      </aside>

      <Modal open={stage === "pay"} onClose={() => !paying && setStage("cart")} title="Cobrar">
        {stage === "pay" && quote && (
          <PaymentPanel totalCents={quote.totals.totalCents} busy={paying} error={payError} onPay={pay} onCancel={() => setStage("cart")} />
        )}
      </Modal>
      <Modal open={stage === "done"} onClose={reset} title="Listo">
        {result && <Receipt result={result} onNew={reset} />}
      </Modal>
    </div>
  );
}
