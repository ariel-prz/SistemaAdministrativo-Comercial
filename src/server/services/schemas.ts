/**
 * Esquemas Zod de entrada para los route handlers. Validan forma y tipos;
 * las reglas de negocio viven en las clases de dominio y los servicios.
 */
import { z } from "zod";
import { AUDIT_OPS, CATEGORY_KINDS, KITCHEN_STATUSES, SUPPLY_UNITS } from "@/db/schema";

// Topes de cordura: nada de esta heladería se acerca, y evitan desbordes y montos absurdos.
const MAX_CENTS = 100_000_000; // USD 1 000 000
const MAX_QTY = 1_000_000_000;
const id = z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const cents = z.number().int().nonnegative().max(MAX_CENTS);
const qty = z.number().int().positive().max(MAX_QTY);

export const paymentInputSchema = z.discriminatedUnion("method", [
  z.object({ method: z.literal("efectivo"), tenderedCents: cents }),
  z.object({ method: z.literal("tarjeta"), cardLast4: z.string().regex(/^\d{4}$/) }),
  z.object({ method: z.literal("transferencia"), reference: z.string().max(40) }),
]);

export const checkoutSchema = z.object({
  items: z.array(z.object({ productId: id, qty: qty.max(99) })).min(1).max(50),
  discountCents: cents.optional(),
  customer: z
    .object({
      idNumber: z.string().regex(/^(\d{10}|\d{13})$/),
      name: z.string().trim().min(1).max(120),
      email: z.email().max(200).optional().nullable(),
    })
    .optional(),
  payment: paymentInputSchema,
});

export const productInputSchema = z.object({
  categoryId: id,
  name: z.string().trim().min(1).max(80),
  description: z.string().max(500).optional(),
  priceCents: cents,
  // Solo https: bloquea javascript:, data: y http en lo que luego va a un <img>.
  imageUrl: z.url({ protocol: /^https$/ }).max(500).nullable().optional(),
  layerColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  featured: z.boolean().optional(),
  active: z.boolean().optional(),
});
export const productPatchSchema = productInputSchema.partial();
/** Lo único que un cajero puede cambiar de un producto. strict: rechaza cualquier otro campo. */
export const productPriceSchema = z.object({ priceCents: cents }).strict();

// Los medios salen solo de nuestro Blob store: así next/image y la CSP (media-src) los aceptan.
const blobUrl = z
  .url({ protocol: /^https$/ })
  .max(500)
  .refine((u) => new URL(u).hostname.endsWith(".public.blob.vercel-storage.com"), "Sube el archivo desde el panel");
/** Foto o video de la página pública. Solo los videos llevan póster. */
export const productMediaSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("imagen"), url: blobUrl, alt: z.string().trim().max(160).optional() }),
  z.object({ kind: z.literal("video"), url: blobUrl, posterUrl: blobUrl.nullable().optional(), alt: z.string().trim().max(160).optional() }),
]);

export const recipeSchema = z.object({
  items: z.array(z.object({ supplyId: id, qty })).max(30),
});

export const supplyInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  unit: z.enum(SUPPLY_UNITS),
  stockQty: z.number().int().nonnegative().max(MAX_QTY).optional(),
  minQty: z.number().int().nonnegative().max(MAX_QTY).optional(),
});

export const supplyPatchSchema = supplyInputSchema
  .omit({ stockQty: true })
  .partial()
  .extend({ active: z.boolean().optional() });

export const stockEntrySchema = z.object({ qty, note: z.string().max(200).optional() });
export const stockAdjustSchema = z.object({
  delta: z.number().int().min(-MAX_QTY).max(MAX_QTY).refine((n) => n !== 0, "El ajuste no puede ser 0"),
  note: z.string().trim().min(3).max(200),
});

export const voidInvoiceSchema = z.object({ reason: z.string().trim().min(5).max(200) });
export const businessSchema = z.object({
  name: z.string().trim().min(2).max(80),
  tagline: z.string().trim().max(120),
  address: z.string().trim().min(5).max(160),
  // RUC de Ecuador: 13 dígitos que terminan en 001.
  ruc: z.string().regex(/^\d{10}001$/, "El RUC tiene 13 dígitos y termina en 001"),
});
export const ivaSchema = z.object({ ivaBps: z.number().int().min(0).max(10_000) });
export const categoryKindSchema = z.enum(CATEGORY_KINDS);
export const categoryInputSchema = z.object({ name: z.string().trim().min(1).max(40), kind: categoryKindSchema });
export const idParam = id;

/** Filtros de GET /api/audit. `withReason=1` deja solo anulaciones y ajustes con motivo. */
export const auditQuerySchema = z.object({
  entity: z.string().regex(/^[a-z_]{1,40}$/).optional(),
  recordId: z.string().max(80).optional(),
  userId: id.optional(),
  op: z.enum(AUDIT_OPS).optional(),
  origin: z.enum(["api", "seed", "consola", "sin_contexto"]).optional(),
  withReason: z.enum(["1", "true"]).transform(() => true).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  beforeId: id.optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
});

/** Apertura de caja: sin monto se usa el fondo por defecto ($100). */
export const openCashSchema = z.object({ openingFloatCents: cents.optional() }).strict();
export const closeCashSchema = z
  .object({ countedCashCents: cents, note: z.string().trim().max(500).optional() })
  .strict();

const ledgerAccount = z.enum(["efectivo", "banco"]);
const ledgerDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Usa el formato AAAA-MM-DD").optional();
const ledgerText = z.string().trim().min(3).max(200);
/** Movimiento manual de contabilidad: el monto va en positivo; el tipo decide si entra o sale. */
export const ledgerMovementSchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.enum(["saldo_inicial", "ingreso_adicional", "pago_proveedor", "impuesto"]),
      account: ledgerAccount,
      amountCents: cents.refine((v) => v > 0, "El monto debe ser mayor que cero"),
      description: ledgerText,
      date: ledgerDate,
      fromDrawer: z.boolean().optional(),
    })
    .strict(),
  z
    .object({
      kind: z.literal("transferencia"),
      from: ledgerAccount,
      amountCents: cents.refine((v) => v > 0, "El monto debe ser mayor que cero"),
      description: ledgerText,
      date: ledgerDate,
      fromDrawer: z.boolean().optional(),
    })
    .strict(),
]);
export const ledgerReverseSchema = z.object({ reason: z.string().trim().min(5).max(150) }).strict();
export const ledgerQuerySchema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  account: ledgerAccount.optional(),
  limit: z.coerce.number().int().min(1).max(1000).optional(),
});

/** Avance en cocina: el estado que mostraba la pantalla. El servidor decide el siguiente. */
export const kitchenAdvanceSchema = z.object({ from: z.enum(KITCHEN_STATUSES) }).strict();

/** Meta del programa de puntos en centavos (USD 1 a USD 1 000). */
export const loyaltyThresholdSchema = z.object({ thresholdCents: z.number().int().min(100).max(100_000) }).strict();
export const loyaltyRedeemSchema = z.object({ customerId: id, note: z.string().trim().max(200).optional().nullable() }).strict();
export const idNumberParam = z.string().regex(/^(\d{10}|\d{13})$/);
