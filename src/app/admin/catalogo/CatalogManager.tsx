"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { Modal } from "@/components/ui/Modal";
import { Switch } from "@/components/ui/Switch";
import { ConeIcon } from "@/components/icons/ConeIcon";
import { ApiError, apiFetch } from "@/lib/api-client";
import { Slug } from "@/domain/Slug";
import { formatUSD } from "@/server/money";
import { BulkVideoLoader } from "./BulkVideoLoader";
import { MediaManager } from "./MediaManager";
import { PriceForm } from "./PriceForm";
import { ProductForm } from "./ProductForm";
import { RecipeEditor } from "./RecipeEditor";
import type { Category, Product, Supply } from "./types";

type Dialog =
  | { type: "edit"; product: Product | null }
  | { type: "recipe"; product: Product }
  | { type: "price"; product: Product }
  | { type: "media"; product: Product }
  | { type: "bulk" }
  | null;

/** canEdit = admin. El cajero ve el catálogo y solo puede cambiar precios. */
export function CatalogManager({ canEdit }: { canEdit: boolean }) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[] | null>(null);
  const [supplies, setSupplies] = useState<Supply[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<number | "all">("all");
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [c, p, s] = await Promise.all([
        apiFetch<{ categories: Category[] }>("/api/categories"),
        apiFetch<{ products: Product[] }>("/api/products"),
        canEdit ? apiFetch<{ supplies: Supply[] }>("/api/supplies") : Promise.resolve({ supplies: [] as Supply[] }),
      ]);
      setCategories([...c.categories].sort((a, b) => a.sort - b.sort));
      setProducts(p.products);
      setSupplies(s.supplies);
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No se pudo cargar el catálogo");
    }
  }, [canEdit]);

  useEffect(() => {
    // Carga inicial de datos desde la API al montar.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  // Mismos slugs que el sitio público: se asignan sobre los productos activos.
  const slugs = useMemo(() => Slug.assign((products ?? []).filter((p) => p.active)), [products]);
  const bySlug = useMemo(
    () => new Map((products ?? []).flatMap((p) => (slugs.has(p.id) ? [[slugs.get(p.id)!, { id: p.id, name: p.name }] as const] : []))),
    [products, slugs],
  );
  const catName = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);
  const visible = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("es");
    return (products ?? []).filter(
      (p) => (filter === "all" || p.categoryId === filter) && (!q || p.name.toLocaleLowerCase("es").includes(q)),
    );
  }, [products, filter, query]);

  async function patch(p: Product, change: Partial<Product>) {
    const before = products;
    setProducts((list) => list?.map((x) => (x.id === p.id ? { ...x, ...change } : x)) ?? null);
    try {
      await apiFetch(`/api/products/${p.id}`, { method: "PATCH", json: change });
    } catch (e) {
      setProducts(before);
      setToast(e instanceof ApiError ? e.message : "No se pudo guardar");
    }
  }

  function saved(p: Product) {
    setProducts((list) => {
      const l = list ?? [];
      return l.some((x) => x.id === p.id) ? l.map((x) => (x.id === p.id ? p : x)) : [p, ...l];
    });
    setDialog(null);
    setToast("Producto guardado");
  }

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">Catálogo</h1>
          <p className="mt-1 text-cafe-500">
            {products ? `${products.filter((p) => p.active).length} activos de ${products.length}` : "Cargando…"} · precios con IVA incluido
            {!canEdit && " · puedes cambiar precios"}
          </p>
        </div>
        {canEdit && (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setDialog({ type: "bulk" })} disabled={!products?.length}>
              Videos en lote
            </Button>
            <Button onClick={() => setDialog({ type: "edit", product: null })} disabled={!categories.length}>
              + Nuevo producto
            </Button>
          </div>
        )}
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div role="tablist" aria-label="Categorías" className="flex min-w-0 flex-1 gap-2 overflow-x-auto pb-1">
          {[{ id: "all" as const, name: "Todos" }, ...categories].map((c) => (
            <button
              key={c.id}
              role="tab"
              aria-selected={filter === c.id}
              onClick={() => setFilter(c.id)}
              className={cn(
                "shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition",
                filter === c.id ? "bg-cafe-700 text-white" : "bg-white text-cafe-700 ring-1 ring-cafe-100 hover:bg-cafe-50",
              )}
            >
              {c.name}
            </button>
          ))}
        </div>
        <input
          type="search"
          placeholder="Buscar producto"
          aria-label="Buscar producto"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-10 rounded-full border border-cafe-100 bg-white px-4 text-sm focus:border-rosa-500 focus:outline-none sm:w-56 sm:shrink-0 lg:w-64"
        />
      </div>

      {error && (
        <div className="mt-6 flex items-center justify-between rounded-xl bg-rosa-50 px-4 py-3 text-sm text-rosa-700">
          {error}
          <Button variant="secondary" onClick={() => void load()}>
            Reintentar
          </Button>
        </div>
      )}

      <ul className="mt-6 grid gap-4 sm:grid-cols-2 md:grid-cols-3 2xl:grid-cols-4">
        {products === null && !error &&
          Array.from({ length: 6 }, (_, i) => <li key={i} className="h-72 animate-pulse rounded-[var(--radius-card)] bg-white" />)}
        {products !== null && visible.length === 0 && (
          <li className="col-span-full rounded-[var(--radius-card)] border border-dashed border-cafe-100 bg-white p-10 text-center text-cafe-500">
            No hay productos con ese filtro.
          </li>
        )}
        {visible.map((p) => (
          <li
            key={p.id}
            className={cn(
              "group overflow-hidden rounded-[var(--radius-card)] bg-white shadow-suave transition hover:-translate-y-0.5",
              !p.active && "opacity-60",
            )}
          >
            <div className="relative aspect-[4/3] bg-rosa-50">
              {p.imageUrl ? (
                <Image src={p.imageUrl} alt={p.name} fill sizes="(min-width:1280px) 30vw, (min-width:640px) 45vw, 100vw" className="object-cover" />
              ) : (
                <div className="grid h-full place-items-center">
                  <ConeIcon className="size-20 opacity-80" />
                </div>
              )}
              {p.featured && (
                <span className="absolute top-3 left-3 rounded-full bg-amarillo-400 px-3 py-1 text-xs font-bold text-cafe-900">Destacado</span>
              )}
              {p.layerColor && (
                <span className="absolute top-3 right-3 size-6 rounded-full ring-2 ring-white" style={{ background: p.layerColor }} title="Color de capa" />
              )}
            </div>
            <div className="space-y-3 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm text-cafe-500">{catName.get(p.categoryId)}</p>
                  <h2 className="font-sans text-lg leading-tight font-semibold text-cafe-900">{p.name}</h2>
                </div>
                <p className="font-display text-xl text-rosa-600">{formatUSD(p.priceCents)}</p>
              </div>
              {canEdit ? (
              <div className="space-y-2 border-t border-cafe-100 pt-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-sm text-cafe-700">
                    <Switch checked={p.active} onChange={(v) => void patch(p, { active: v })} label={`Activo: ${p.name}`} />
                    {p.active ? "Activo" : "Inactivo"}
                  </label>
                  <Button variant="secondary" onClick={() => setDialog({ type: "edit", product: p })}>
                    Editar
                  </Button>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <Button variant="ghost" onClick={() => setDialog({ type: "recipe", product: p })}>
                    Receta
                  </Button>
                  <Button variant="ghost" onClick={() => setDialog({ type: "media", product: p })}>
                    Página
                  </Button>
                  <Button variant="ghost" onClick={() => setDialog({ type: "price", product: p })}>
                    Precio
                  </Button>
                </div>
              </div>
              ) : (
                <div className="flex items-center justify-between gap-2 border-t border-cafe-100 pt-3">
                  <span className="text-sm text-cafe-500">{p.active ? "Activo" : "Inactivo"}</span>
                  <Button variant="secondary" onClick={() => setDialog({ type: "price", product: p })}>
                    Cambiar precio
                  </Button>
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>

      <Modal
        open={dialog?.type === "edit"}
        onClose={() => setDialog(null)}
        title={dialog?.type === "edit" && dialog.product ? `Editar ${dialog.product.name}` : "Nuevo producto"}
        className="w-[min(100%-2rem,48rem)]"
      >
        {dialog?.type === "edit" && (
          <ProductForm product={dialog.product} categories={categories} onSaved={saved} onCancel={() => setDialog(null)} />
        )}
      </Modal>
      <Modal
        open={dialog?.type === "price"}
        onClose={() => setDialog(null)}
        title={dialog?.type === "price" ? `Precio: ${dialog.product.name}` : "Precio"}
      >
        {dialog?.type === "price" && (
          <PriceForm
            product={dialog.product}
            onSaved={(p) => {
              saved(p);
              setToast("Precio actualizado");
            }}
            onCancel={() => setDialog(null)}
          />
        )}
      </Modal>
      <Modal open={dialog?.type === "recipe"} onClose={() => setDialog(null)} title={dialog?.type === "recipe" ? `Receta: ${dialog.product.name}` : "Receta"}>
        {dialog?.type === "recipe" && (
          <RecipeEditor
            product={dialog.product}
            supplies={supplies}
            onDone={() => {
              setDialog(null);
              setToast("Receta guardada");
            }}
          />
        )}
      </Modal>

      <Modal
        open={dialog?.type === "media"}
        onClose={() => setDialog(null)}
        title={dialog?.type === "media" ? `Página pública: ${dialog.product.name}` : "Página pública"}
        className="w-[min(100%-2rem,48rem)]"
      >
        {dialog?.type === "media" && <MediaManager product={dialog.product} slug={slugs.get(dialog.product.id) ?? null} />}
      </Modal>

      <Modal open={dialog?.type === "bulk"} onClose={() => setDialog(null)} title="Videos en lote" className="w-[min(100%-2rem,40rem)]">
        {dialog?.type === "bulk" && <BulkVideoLoader products={bySlug} onDone={() => setToast("Carga de videos terminada")} />}
      </Modal>

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 flex justify-center">
        {toast && <p className="animate-[pop_160ms_ease-out] rounded-full bg-cafe-900 px-5 py-3 text-sm font-semibold text-white shadow-xl">{toast}</p>}
      </div>
    </section>
  );
}
