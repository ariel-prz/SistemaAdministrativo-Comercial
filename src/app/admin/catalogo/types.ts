import type { CategoryKind, SupplyUnit } from "@/db/schema";

export type Category = { id: number; name: string; kind: CategoryKind; sort: number };
export type Product = {
  id: number;
  categoryId: number;
  name: string;
  description: string;
  priceCents: number;
  imageUrl: string | null;
  layerColor: string | null;
  active: boolean;
  featured: boolean;
};
export type Supply = { id: number; name: string; unit: SupplyUnit; stockQty: number; minQty: number; active: boolean };
export type RecipeItem = { supplyId: number; qty: number };
export type ProductInput = Omit<Product, "id">;
