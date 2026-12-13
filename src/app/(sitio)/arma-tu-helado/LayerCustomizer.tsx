"use client";

import { useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { formatUSD } from "@/server/money";
import { IceCreamStage } from "./IceCreamStage";
import {
  buildSteps,
  fullFlavorLabel,
  layerShape,
  MAX_SCOOPS,
  parsePresetLayers,
  presetTotal,
  rotateFlavor,
  shortFlavorName,
  type LayerShape,
  type MenuPreset,
  type Option,
  type Vessel,
} from "./layers";

const EDGE = "#6B3A14";
const SWIPE_PX = 26;

type ScoopSlot = {
  uid: string;
  option: Option;
  dir: "next" | "prev" | null;
  rev: number;
};

type ToppingSlot = {
  uid: string;
  option: Option;
};

export function LayerCustomizer({
  preset,
  flavors,
  toppings,
  onBackToEntry,
  onBackToMenu,
}: {
  preset: MenuPreset;
  flavors: Option[];
  toppings: Option[];
  onBackToEntry: () => void;
  onBackToMenu: () => void;
}) {
  const parsed = useMemo(() => parsePresetLayers(preset, flavors, toppings), [preset, flavors, toppings]);
  const seq = useRef(100);
  const nextUid = (prefix: string) => `${prefix}-${++seq.current}`;

  const [scoopSlots, setScoopSlots] = useState<ScoopSlot[]>(() =>
    parsed.scoops.map((option, i) => ({ uid: `s-${i}`, option, dir: null, rev: 0 })),
  );
  const [toppingSlots, setToppingSlots] = useState<ToppingSlot[]>(() =>
    parsed.toppings.map((option, i) => ({ uid: `t-${i}`, option })),
  );
  const [pickerOpen, setPickerOpen] = useState(false);

  const scoops = useMemo(() => scoopSlots.map((s) => s.option), [scoopSlots]);
  const pickedToppings = useMemo(() => toppingSlots.map((t) => t.option), [toppingSlots]);
  const total = useMemo(() => presetTotal(parsed, scoops, pickedToppings), [parsed, scoops, pickedToppings]);
  const steps = useMemo(() => buildSteps(parsed.vessel, scoops, pickedToppings), [parsed.vessel, scoops, pickedToppings]);

  const isModified = useMemo(() => {
    if (scoops.length !== parsed.scoops.length || pickedToppings.length !== parsed.toppings.length) return true;
    const sameScoops = scoops.every((s, i) => s.id === parsed.scoops[i]?.id && s.name === parsed.scoops[i]?.name);
    const sameToppings = pickedToppings.every((t, i) => t.id === parsed.toppings[i]?.id && t.name === parsed.toppings[i]?.name);
    return !sameScoops || !sameToppings;
  }, [scoops, pickedToppings, parsed]);

  function resetToOriginal() {
    setScoopSlots(parsed.scoops.map((option) => ({ uid: nextUid("s"), option, dir: null, rev: 0 })));
    setToppingSlots(parsed.toppings.map((option) => ({ uid: nextUid("t"), option })));
  }

  function handleRotateScoop(uid: string, direction: -1 | 1) {
    if (flavors.length <= 1) return;
    setScoopSlots((prev) =>
      prev.map((slot) =>
        slot.uid === uid
          ? {
              ...slot,
              option: rotateFlavor(flavors, slot.option, direction),
              dir: direction === 1 ? "next" : "prev",
              rev: slot.rev + 1,
            }
          : slot,
      ),
    );
  }

  function handleRemoveScoop(uid: string) {
    setScoopSlots((prev) => (prev.length <= 1 ? prev : prev.filter((s) => s.uid !== uid)));
  }

  function handleAddScoop(flavor: Option) {
    setScoopSlots((prev) =>
      prev.length >= MAX_SCOOPS ? prev : [...prev, { uid: nextUid("s"), option: flavor, dir: "next", rev: 1 }],
    );
  }

  function handleRemoveTopping(uid: string) {
    setToppingSlots((prev) => {
      if (scoopSlots.length === 0 && prev.length <= 1) return prev;
      return prev.filter((t) => t.uid !== uid);
    });
  }

  function handleAddTopping(topping: Option) {
    setToppingSlots((prev) => {
      if (prev.some((t) => t.option.id === topping.id || t.option.name === topping.name)) return prev;
      return [...prev, { uid: nextUid("t"), option: topping }];
    });
  }

  const visualToppings = [...toppingSlots].reverse();
  const visualScoops = [...scoopSlots].map((slot, idx) => ({ slot, bolaNumber: idx + 1 })).reverse();
  const canRemoveTopping = scoopSlots.length > 0 || toppingSlots.length > 1;
  const allToppingsAdded = toppings.every((t) =>
    toppingSlots.some((x) => x.option.id === t.id || x.option.name === t.name),
  );
  const canAddMore = scoopSlots.length < MAX_SCOOPS || !allToppingsAdded;

  return (
    <div className="mt-6">
      {/* Barra superior de navegación */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="secondary" onClick={onBackToEntry}>
            <span aria-hidden>←</span> Volver al inicio
          </Button>
          <Button type="button" variant="ghost" onClick={onBackToMenu}>
            Elegir otro del menú
          </Button>
        </div>
        {isModified && (
          <button
            type="button"
            onClick={resetToOriginal}
            className="text-sm font-semibold text-rosa-700 underline-offset-4 hover:underline"
          >
            Restablecer receta original
          </button>
        )}
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.9fr)]">
        {/* Columna izquierda: Despiece interactivo por capas (Captura 2) */}
        <section
          aria-label={`Capas de ${preset.name}`}
          className="rounded-[var(--radius-card)] bg-[#FFF5F9] p-5 shadow-suave ring-1 ring-rosa-100/80 sm:p-7"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-cafe-100/70 pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-2xl font-semibold text-cafe-900">{preset.name}</h2>
                {isModified && (
                  <span className="rounded-full bg-rosa-100 px-2.5 py-0.5 text-xs font-semibold text-rosa-700">
                    Personalizado
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm text-cafe-500">
                Desliza cada bola hacia la izquierda o derecha (o usa ‹ ›) para cambiar de sabor.
              </p>
            </div>

            <button
              type="button"
              aria-expanded={pickerOpen}
              onClick={() => setPickerOpen((v) => !v)}
              className={cn(
                "inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition active:scale-[0.98]",
                pickerOpen
                  ? "bg-cafe-700 text-white"
                  : "bg-rosa-600 text-white shadow-suave hover:bg-rosa-700",
              )}
            >
              <span aria-hidden className="text-base leading-none">{pickerOpen ? "×" : "+"}</span>
              Añadir ingrediente
            </button>
          </div>

          {/* Bandeja desplegable para añadir bolas o toppings */}
          {pickerOpen && (
            <div
              role="region"
              aria-label="Selector para añadir ingredientes"
              className="layer-pop mt-4 rounded-2xl bg-white p-4 shadow-suave ring-1 ring-cafe-100"
            >
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-sans text-sm font-semibold text-cafe-900">
                    Bola de sabor ({scoopSlots.length} de {MAX_SCOOPS})
                  </h3>
                  {scoopSlots.length >= MAX_SCOOPS && (
                    <span className="text-xs font-semibold text-rosa-700">Máximo de 3 bolas</span>
                  )}
                </div>
                <ul className="mt-2.5 flex flex-wrap gap-2">
                  {flavors.map((f) => (
                    <li key={f.id}>
                      <button
                        type="button"
                        disabled={scoopSlots.length >= MAX_SCOOPS}
                        onClick={() => handleAddScoop(f)}
                        className="inline-flex h-9 items-center gap-2 rounded-full bg-crema px-3 text-xs font-semibold text-cafe-900 ring-1 ring-cafe-100 transition hover:bg-rosa-50 hover:ring-rosa-200 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45"
                      >
                        <span
                          aria-hidden
                          className="size-4 rounded-full ring-1 ring-black/15"
                          style={{ background: f.color }}
                        />
                        <span>+ {shortFlavorName(f.name)}</span>
                        <span className="text-cafe-500">+{formatUSD(f.priceCents)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-4 border-t border-cafe-100/70 pt-3.5">
                <h3 className="font-sans text-sm font-semibold text-cafe-900">Toppings</h3>
                <ul className="mt-2.5 flex flex-wrap gap-2">
                  {toppings.map((t) => {
                    const already = toppingSlots.some((x) => x.option.id === t.id || x.option.name === t.name);
                    return (
                      <li key={t.id}>
                        <button
                          type="button"
                          disabled={already}
                          onClick={() => handleAddTopping(t)}
                          className={cn(
                            "inline-flex h-9 items-center gap-2 rounded-full px-3 text-xs font-semibold ring-1 transition active:scale-[0.98]",
                            already
                              ? "bg-rosa-50/70 text-rosa-700 ring-rosa-200 opacity-75"
                              : "bg-crema text-cafe-900 ring-cafe-100 hover:bg-rosa-50 hover:ring-rosa-200",
                          )}
                        >
                          <span
                            aria-hidden
                            className="size-4 rounded-full ring-1 ring-black/15"
                            style={{ background: t.color }}
                          />
                          <span>{already ? `✓ ${t.name.toLocaleLowerCase("es")}` : `+ ${t.name.toLocaleLowerCase("es")}`}</span>
                          {!already && <span className="text-cafe-500">+{formatUSD(t.priceCents)}</span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {!canAddMore && (
                <p className="mt-3 text-xs text-cafe-500">
                  Ya tienes las 3 bolas y todos los toppings disponibles.
                </p>
              )}
            </div>
          )}

          {/* Pila vertical de capas desarmadas sobre la copa/cono */}
          <div className="mt-6 space-y-2.5 sm:space-y-3" role="list" aria-label="Capas del helado de arriba hacia abajo">
            {visualToppings.map((slot) => (
              <div
                key={slot.uid}
                role="listitem"
                className="layer-pop grid grid-cols-[8.75rem_2rem_minmax(0,1fr)_auto] items-center gap-2 sm:grid-cols-[11.5rem_3rem_minmax(0,1fr)_auto] sm:gap-3"
              >
                <div className="flex h-14 items-center justify-center sm:h-16">
                  <LayerPieceSvg shape={layerShape(slot.option.name, "topping")} fill={slot.option.color} />
                </div>
                <LayerConnector />
                <div className="min-w-0">
                  <p className="truncate text-base font-semibold text-cafe-900 sm:text-lg">{slot.option.name}</p>
                </div>
                {canRemoveTopping ? (
                  <RemoveLayerButton
                    label={`Quitar ${slot.option.name}`}
                    onClick={() => handleRemoveTopping(slot.uid)}
                  />
                ) : (
                  <span className="size-8" aria-hidden />
                )}
              </div>
            ))}

            {visualScoops.map(({ slot, bolaNumber }) => (
              <ScoopLayerRow
                key={slot.uid}
                slot={slot}
                bolaNumber={bolaNumber}
                flavors={flavors}
                canRemove={scoopSlots.length > 1}
                onRotate={(dir) => handleRotateScoop(slot.uid, dir)}
                onRemove={() => handleRemoveScoop(slot.uid)}
              />
            ))}

            {/* Base: Copa o Cono alineado en el mismo eje vertical que las piezas */}
            <div className="grid grid-cols-[8.75rem_2rem_minmax(0,1fr)_auto] items-center gap-2 pt-1 sm:grid-cols-[11.5rem_3rem_minmax(0,1fr)_auto] sm:gap-3">
              <div className="flex justify-center">
                <BaseVesselSvg vessel={parsed.vessel} />
              </div>
              <span aria-hidden />
              <p className="text-xs font-semibold tracking-wide text-cafe-500 uppercase">
                Base: {parsed.vessel === "cono" ? "Cono de galleta" : "Copa de cristal"}
              </p>
              <span className="size-8" aria-hidden />
            </div>
          </div>
        </section>

        {/* Columna derecha: Resumen dinámico + Escenario Timelapse conectado */}
        <div className="space-y-6 lg:sticky lg:top-28 lg:self-start">
          <section aria-label="Resumen de personalización" className="rounded-[var(--radius-card)] bg-white p-5 shadow-suave">
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <h2 className="font-sans text-lg font-semibold text-cafe-900">{preset.name}</h2>
                <p className="text-xs text-cafe-500">
                  {scoops.length} {scoops.length === 1 ? "bola" : "bolas"} · {pickedToppings.length}{" "}
                  {pickedToppings.length === 1 ? "topping" : "toppings"}
                </p>
              </div>
              <p data-testid="custom-total" className="text-2xl font-semibold text-rosa-700">
                {formatUSD(total)}
              </p>
            </div>
            <p className="mt-2 text-sm text-cafe-700">{steps.join(" · ")}</p>
            <p className="mt-3 text-xs text-cafe-500">
              Precio referencial con IVA incluido. Muéstralo en caja: el cajero confirma el precio final. No hacemos pedidos en línea.
            </p>
          </section>

          <IceCreamStage vessel={parsed.vessel} scoops={scoops} toppings={pickedToppings} compact />
        </div>
      </div>
    </div>
  );
}

function ScoopLayerRow({
  slot,
  bolaNumber,
  flavors,
  canRemove,
  onRotate,
  onRemove,
}: {
  slot: ScoopSlot;
  bolaNumber: number;
  flavors: Option[];
  canRemove: boolean;
  onRotate: (dir: -1 | 1) => void;
  onRemove: () => void;
}) {
  const [dragX, setDragX] = useState(0);
  const gesture = useRef<{ startX: number; startY: number; active: boolean; lastPointerAt: number }>({
    startX: 0,
    startY: 0,
    active: false,
    lastPointerAt: 0,
  });

  const label = fullFlavorLabel(slot.option.name);
  const activeIdx = flavors.findIndex(
    (f) => f.id === slot.option.id || shortFlavorName(f.name).toLowerCase() === shortFlavorName(slot.option.name).toLowerCase(),
  );

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    gesture.current = { startX: e.clientX, startY: e.clientY, active: true, lastPointerAt: Date.now() };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignorar en entornos de prueba con eventos sintéticos sin pointerId activo
    }
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!gesture.current.active) return;
    const dx = e.clientX - gesture.current.startX;
    if (Math.abs(dx) > 3) {
      setDragX(Math.max(-36, Math.min(36, dx * 0.65)));
    }
  }

  function finishGesture(clientX: number, clientY: number) {
    if (!gesture.current.active) return;
    const dx = clientX - gesture.current.startX;
    const dy = clientY - gesture.current.startY;
    gesture.current.active = false;
    setDragX(0);
    if (Math.abs(dx) >= SWIPE_PX && Math.abs(dx) >= Math.abs(dy) * 0.7) {
      onRotate(dx < 0 ? 1 : -1);
    }
  }

  function onPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignorar
    }
    finishGesture(e.clientX, e.clientY);
  }

  function onPointerCancel() {
    gesture.current.active = false;
    setDragX(0);
  }

  function onTouchStart(e: React.TouchEvent<HTMLDivElement>) {
    if (Date.now() - gesture.current.lastPointerAt < 250) return;
    const t = e.touches[0];
    if (!t) return;
    gesture.current = { startX: t.clientX, startY: t.clientY, active: true, lastPointerAt: 0 };
  }

  function onTouchMove(e: React.TouchEvent<HTMLDivElement>) {
    if (!gesture.current.active || Date.now() - gesture.current.lastPointerAt < 250) return;
    const t = e.touches[0];
    if (!t) return;
    const dx = t.clientX - gesture.current.startX;
    if (Math.abs(dx) > 3) setDragX(Math.max(-36, Math.min(36, dx * 0.65)));
  }

  function onTouchEnd(e: React.TouchEvent<HTMLDivElement>) {
    if (Date.now() - gesture.current.lastPointerAt < 250) return;
    const t = e.changedTouches[0];
    if (!t) {
      onPointerCancel();
      return;
    }
    finishGesture(t.clientX, t.clientY);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      onRotate(-1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      onRotate(1);
    }
  }

  return (
    <div
      role="listitem"
      className="layer-pop grid grid-cols-[8.75rem_2rem_minmax(0,1fr)_auto] items-center gap-2 sm:grid-cols-[11.5rem_3rem_minmax(0,1fr)_auto] sm:gap-3"
    >
      <div className="flex h-16 items-center justify-between sm:h-[4.25rem]">
        <button
          type="button"
          onClick={() => onRotate(-1)}
          aria-label={`Sabor anterior en bola ${bolaNumber}`}
          className="flex size-7 shrink-0 items-center justify-center rounded-full text-lg leading-none font-semibold text-cafe-500 transition hover:bg-white hover:text-rosa-700 active:scale-95 sm:size-8"
        >
          ‹
        </button>

        <div
          role="group"
          tabIndex={0}
          data-testid={`scoop-gesture-${bolaNumber}`}
          aria-label={`Bola ${bolaNumber}: ${label}. Desliza a izquierda o derecha o usa las flechas del teclado para cambiar el sabor.`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
          onKeyDown={onKeyDown}
          style={{ transform: dragX ? `translateX(${dragX}px)` : undefined }}
          className="flex min-w-0 flex-1 cursor-grab touch-pan-y items-center justify-center rounded-xl py-1 transition-transform duration-75 select-none active:cursor-grabbing"
        >
          <div
            key={slot.rev}
            className={cn(
              slot.dir === "next" && "scoop-enter-next",
              slot.dir === "prev" && "scoop-enter-prev",
            )}
          >
            <LayerPieceSvg shape="bola" fill={slot.option.color} />
          </div>
        </div>

        <button
          type="button"
          onClick={() => onRotate(1)}
          aria-label={`Siguiente sabor en bola ${bolaNumber}`}
          className="flex size-7 shrink-0 items-center justify-center rounded-full text-lg leading-none font-semibold text-cafe-500 transition hover:bg-white hover:text-rosa-700 active:scale-95 sm:size-8"
        >
          ›
        </button>
      </div>

      <LayerConnector />

      <div className="min-w-0">
        <p className="truncate text-base font-semibold text-cafe-900 sm:text-lg">{label}</p>
        {flavors.length > 1 && (
          <div className="mt-1 flex items-center gap-1" aria-hidden>
            {flavors.map((f, i) => (
              <span
                key={f.id}
                className={cn(
                  "h-1.5 rounded-full transition-all",
                  i === activeIdx ? "w-3.5 bg-rosa-600" : "w-1.5 bg-cafe-100",
                )}
              />
            ))}
          </div>
        )}
      </div>

      {canRemove ? (
        <RemoveLayerButton label={`Quitar bola ${bolaNumber}: ${label}`} onClick={onRemove} />
      ) : (
        <span className="size-8" aria-hidden />
      )}
    </div>
  );
}

function LayerConnector() {
  return (
    <div aria-hidden className="flex items-center gap-1">
      <span className="size-2 shrink-0 rounded-full bg-cafe-700/50" />
      <span className="flex-1 border-t-2 border-dashed border-cafe-700/35" />
    </div>
  );
}

function RemoveLayerButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white text-base leading-none font-semibold text-cafe-700 ring-1 ring-cafe-100 transition hover:bg-rosa-50 hover:text-rosa-700 hover:ring-rosa-200 active:scale-95"
    >
      −
    </button>
  );
}

function LayerPieceSvg({ shape, fill }: { shape: LayerShape; fill: string }) {
  const stroke = { stroke: EDGE, strokeOpacity: 0.42, strokeWidth: 2, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="-54 -34 108 58" aria-hidden className="h-12 w-24 overflow-visible sm:h-14 sm:w-28">
      {shape === "bola" && (
        <g>
          <path
            d="M-46 8 C-46 -34 46 -34 46 8 C38 15 30 6 22 13 C14 20 6 8 -2 15 C-10 21 -18 8 -26 15 C-34 20 -40 11 -46 8 Z"
            fill={fill}
            className="transition-colors duration-200"
            {...stroke}
          />
          <path
            d="M-28 -10 C-20 -20 -6 -22 6 -20"
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity="0.65"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </g>
      )}
      {shape === "crema" && (
        <g fill={fill} {...stroke}>
          <ellipse cx="0" cy="8" rx="48" ry="11" />
          <ellipse cx="0" cy="-2" rx="34" ry="10" />
          <path d="M-18 -8 C-16 -24 4 -28 0 -14 C12 -20 18 -10 18 -8 Z" />
        </g>
      )}
      {shape === "salsa" && (
        <path
          d="M-48 -8 C-48 -14 48 -14 48 -8 V2 C48 8 42 8 40 2 C38 18 30 18 30 4 C28 10 20 10 18 2 C16 20 6 20 6 4 C4 10 -6 10 -8 2 C-10 16 -20 16 -20 4 C-22 10 -30 10 -32 2 C-34 14 -44 14 -44 4 C-46 6 -48 4 -48 0 Z"
          fill={fill}
          {...stroke}
        />
      )}
      {shape === "trozos" && (
        <g fill={fill} {...stroke}>
          {[
            [-38, 0, -12],
            [-16, -6, 10],
            [6, 2, -6],
            [28, -4, 14],
            [-4, -16, 24],
          ].map(([x, y, r]) => (
            <rect key={`${x}${y}`} x={x - 9} y={y - 9} width="18" height="18" rx="4" transform={`rotate(${r} ${x} ${y})`} />
          ))}
        </g>
      )}
      {shape === "migas" && (
        <g fill={fill} {...stroke} strokeWidth={1.5}>
          {[-40, -26, -12, 2, 16, 30, 42, -32, -18, -4, 10, 24].map((x, i) => (
            <circle key={x} cx={x} cy={i < 7 ? 4 : -6} r={i % 3 === 0 ? 6 : 5} />
          ))}
        </g>
      )}
      {shape === "disco" && <ellipse cx="0" cy="0" rx="46" ry="12" fill={fill} {...stroke} />}
    </svg>
  );
}

function BaseVesselSvg({ vessel }: { vessel: Vessel }) {
  if (vessel === "cono") {
    return (
      <svg viewBox="52 350 136 164" aria-hidden className="h-28 w-24 sm:h-32 sm:w-28">
        <path
          d="M72 366 L168 366 L124 504 Q120 510 116 504 Z"
          fill="#E5A963"
          stroke={EDGE}
          strokeWidth="4.5"
          strokeLinejoin="round"
        />
        <path
          d="M84 382 L152 426 M79 406 L142 448 M94 446 L133 472 M156 382 L88 426 M161 406 L98 448 M146 446 L107 472"
          stroke="#B57836"
          strokeOpacity="0.65"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <rect x="68" y="356" width="104" height="14" rx="7" fill="#D5954E" stroke={EDGE} strokeWidth="4" />
      </svg>
    );
  }
  return (
    <svg viewBox="52 352 136 162" aria-hidden className="h-28 w-24 sm:h-32 sm:w-28">
      <path
        d="M60 360 H180 C180 418 154 452 120 452 C86 452 60 418 60 360 Z"
        fill="#FDEEF5"
        stroke={EDGE}
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <path d="M112 452 V494 M128 452 V494" stroke={EDGE} strokeWidth="5" />
      <path d="M78 506 C78 492 162 492 162 506 Z" fill={EDGE} />
      <path
        d="M72 376 C76 404 86 426 100 440"
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity="0.75"
        strokeWidth="5"
        strokeLinecap="round"
      />
    </svg>
  );
}

