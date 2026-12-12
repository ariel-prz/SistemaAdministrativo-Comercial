/**
 * Esquemas Zod de promociones. Van aparte de schemas.ts para que cada módulo
 * tenga su propio archivo de contrato.
 */
import { z } from "zod";

/** Fecha ISO o vacío; vacío = sin límite. */
const optionalDate = z
  .union([z.iso.datetime({ offset: true }), z.iso.date(), z.literal(""), z.null()])
  .optional()
  .transform((v) => (v === undefined ? undefined : v ? new Date(v) : null));

export const promotionInputSchema = z.object({
  title: z.string().trim().min(3).max(80),
  description: z.string().trim().max(300).optional(),
  imageUrl: z.url({ protocol: /^https$/ }).nullable().optional(),
  active: z.boolean().optional(),
  startsAt: optionalDate,
  endsAt: optionalDate,
});

export const promotionPatchSchema = promotionInputSchema.partial();
