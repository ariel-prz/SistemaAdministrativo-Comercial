"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { Field } from "@/components/ui/Field";
import { apiFetch } from "@/lib/api-client";
import { formatUSD, MoneyError, parseToCents } from "@/server/money";
import type { PaymentInput } from "./types";

const METHODS = [
  { id: "efectivo", label: "Efectivo" },
  { id: "tarjeta", label: "Tarjeta" },
  { id: "transferencia", label: "Transferencia" },
] as const;

type Customer = { idNumber: string; name: string; email?: string } | null;
type Loyalty = { name: string; available: number; remainingCents: number; spentCents: number } | null;

/** Programa de puntos: al escribir una cédula/RUC válida, trae su avance y su nombre si ya compró antes. */
function useLoyalty(idNumber: string) {
  const [state, setState] = useState<{ idNumber: string; account: Loyalty } | null>(null);
  const valid = /^(\d{10}|\d{13})$/.test(idNumber) && idNumber !== "9999999999";
  useEffect(() => {
    if (!valid) return;
    let cancelled = false;
    const t = setTimeout(() => {
      apiFetch<{ account: Loyalty }>(`/api/loyalty/lookup?idNumber=${idNumber}`)
        .then((r) => !cancelled && setState({ idNumber, account: r.account }))
        .catch(() => {}); // el aviso es opcional: nunca bloquea el cobro
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [idNumber, valid]);
  return valid && state?.idNumber === idNumber ? state : null;
}

/** Billetes sugeridos por encima del total, para cobrar con un toque. */
function quickAmounts(total: number): number[] {
  const bills = [100, 500, 1000, 2000, 5000];
  const out = new Set<number>([total]);
  for (const b of bills) {
    const up = Math.ceil(total / b) * b;
    if (up > total) out.add(up);
    if (out.size >= 4) break;
  }
  return [...out].sort((a, b) => a - b);
}

export function PaymentPanel({
  totalCents,
  busy,
  error,
  onPay,
  onCancel,
}: {
  totalCents: number;
  busy: boolean;
  error: string | null;
  onPay: (payment: PaymentInput, customer: Customer) => void;
  onCancel: () => void;
}) {
  const [method, setMethod] = useState<PaymentInput["method"]>("efectivo");
  const [tendered, setTendered] = useState((totalCents / 100).toFixed(2));
  const [last4, setLast4] = useState("");
  const [reference, setReference] = useState("");
  const [withCustomer, setWithCustomer] = useState(false);
  const [idNumber, setIdNumber] = useState("");
  const [name, setName] = useState("");
  const [local, setLocal] = useState<string | null>(null);
  const loyalty = useLoyalty(withCustomer ? idNumber : "");
  // Cliente conocido: completa el nombre si el cajero aún no escribió uno.
  // Solo reemplaza un nombre vacío o uno que puso el autocompletado (si cambian la cédula).
  const autoName = useRef<{ idNumber: string; name: string } | null>(null);
  useEffect(() => {
    if (!loyalty || autoName.current?.idNumber === loyalty.idNumber) return;
    const untouched = !name.trim() || name === autoName.current?.name;
    if (!untouched) return;
    const next = loyalty.account?.name ?? "";
    autoName.current = { idNumber: loyalty.idNumber, name: next };
    setName(next);
  }, [loyalty, name]);

  let tenderedCents: number | null = null;
  try {
    tenderedCents = parseToCents(tendered);
  } catch (e) {
    if (!(e instanceof MoneyError)) throw e;
  }
  const change = tenderedCents !== null ? tenderedCents - totalCents : null;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setLocal(null);
    let payment: PaymentInput;
    if (method === "efectivo") {
      if (tenderedCents === null || tenderedCents < totalCents) return setLocal("El monto recibido no cubre el total");
      payment = { method, tenderedCents };
    } else if (method === "tarjeta") {
      if (!/^\d{4}$/.test(last4)) return setLocal("Escribe los 4 últimos dígitos de la tarjeta");
      payment = { method, cardLast4: last4 };
    } else {
      if (!/^\d{6,}$/.test(reference)) return setLocal("La referencia debe tener al menos 6 dígitos");
      payment = { method, reference };
    }
    let customer: Customer = null;
    if (withCustomer) {
      if (!/^\d{10}(\d{3})?$/.test(idNumber)) return setLocal("Cédula de 10 dígitos o RUC de 13");
      if (!name.trim()) return setLocal("Escribe el nombre del cliente");
      customer = { idNumber, name: name.trim() };
    }
    onPay(payment, customer);
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <div className="rounded-2xl bg-rosa-50 px-5 py-4 text-center">
        <p className="text-sm text-cafe-500">Total a cobrar</p>
        <p className="font-display text-4xl text-rosa-700">{formatUSD(totalCents)}</p>
      </div>

      <div role="radiogroup" aria-label="Método de pago" className="grid grid-cols-3 gap-2">
        {METHODS.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={method === m.id}
            onClick={() => {
              setMethod(m.id);
              setLocal(null);
            }}
            className={cn(
              "h-14 rounded-xl text-sm font-semibold transition",
              method === m.id ? "bg-cafe-700 text-white shadow-suave" : "bg-white text-cafe-700 ring-1 ring-cafe-100 hover:bg-cafe-50",
            )}
          >
            {m.label}
          </button>
        ))}
      </div>

      {method === "efectivo" && (
        <div className="space-y-3">
          <Field label="Recibido (USD)" value={tendered} onChange={(e) => setTendered(e.target.value)} inputMode="decimal" autoFocus />
          <div className="flex flex-wrap gap-2">
            {quickAmounts(totalCents).map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => setTendered((a / 100).toFixed(2))}
                className="h-11 rounded-full bg-white px-4 text-sm font-semibold text-cafe-700 ring-1 ring-cafe-100 hover:bg-amarillo-100"
              >
                {a === totalCents ? "Exacto" : formatUSD(a)}
              </button>
            ))}
          </div>
          <p className={cn("text-lg font-semibold", change !== null && change >= 0 ? "text-cafe-700" : "text-rojo-500")}>
            Vuelto: {change !== null && change >= 0 ? formatUSD(change) : "falta dinero"}
          </p>
        </div>
      )}
      {method === "tarjeta" && (
        <div className="space-y-2">
          <Field
            label="Últimos 4 dígitos"
            value={last4}
            onChange={(e) => setLast4(e.target.value.replace(/\D/g, "").slice(0, 4))}
            inputMode="numeric"
            placeholder="1234"
            autoFocus
          />
          <p className="text-sm text-cafe-500">Pago simulado: una tarjeta que termina en 0000 se rechaza.</p>
        </div>
      )}
      {method === "transferencia" && (
        <div className="space-y-2">
          <Field
            label="Número de referencia"
            value={reference}
            onChange={(e) => setReference(e.target.value.replace(/\D/g, "").slice(0, 20))}
            inputMode="numeric"
            placeholder="Al menos 6 dígitos"
            autoFocus
          />
        </div>
      )}

      <details open={withCustomer} onToggle={(e) => setWithCustomer((e.target as HTMLDetailsElement).open)} className="rounded-xl bg-white ring-1 ring-cafe-100">
        <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-cafe-700">
          {withCustomer ? "Factura con datos del cliente" : "Consumidor final (toca para agregar datos)"}
        </summary>
        <div className="space-y-3 px-4 pb-4">
          <Field label="Cédula o RUC" value={idNumber} onChange={(e) => setIdNumber(e.target.value.replace(/\D/g, "").slice(0, 13))} inputMode="numeric" />
          <Field label="Nombre" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
          {loyalty && <LoyaltyHint account={loyalty.account} totalCents={totalCents} />}
        </div>
      </details>

      <div aria-live="assertive">
        {(local ?? error) && <p className="rounded-xl bg-rosa-50 px-4 py-3 text-sm font-medium text-rosa-700">{local ?? error}</p>}
      </div>

      <div className="flex gap-3">
        <Button type="button" variant="ghost" size="lg" onClick={onCancel} disabled={busy}>
          Volver
        </Button>
        <Button type="submit" size="lg" className="flex-1" disabled={busy}>
          {busy ? "Procesando pago…" : `Cobrar ${formatUSD(totalCents)}`}
        </Button>
      </div>
    </form>
  );
}

/** Aviso del programa de puntos para el cajero. */
function LoyaltyHint({ account, totalCents }: { account: Loyalty; totalCents: number }) {
  let text: string;
  let strong = false;
  if (!account) {
    text = "Cliente nuevo: con esta factura empieza a sumar para su helado gratis.";
  } else if (account.available > 0) {
    strong = true;
    text = `¡Tiene ${account.available === 1 ? "un helado gratis disponible" : `${account.available} helados gratis disponibles`}! El administrador registra la entrega en Puntos.`;
  } else if (totalCents >= account.remainingCents) {
    strong = true;
    text = "¡Con esta compra gana un helado gratis!";
  } else {
    text = `Le faltan ${formatUSD(account.remainingCents)} para su helado gratis (después de esta compra, ${formatUSD(account.remainingCents - totalCents)}).`;
  }
  return (
    <p
      aria-live="polite"
      className={cn(
        "flex items-start gap-2 rounded-xl px-4 py-3 text-sm",
        strong ? "bg-amarillo-100 font-semibold text-cafe-900 ring-1 ring-amarillo-400" : "bg-crema text-cafe-700",
      )}
    >
      <span aria-hidden>🍦</span>
      <span>{text}</span>
    </p>
  );
}
