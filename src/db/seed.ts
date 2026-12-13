/**
 * Datos iniciales de demo. Es la ÚNICA fuente de datos iniciales: nada se escribe a mano en el código.
 *
 *   npm run db:seed            # falla si la base ya tiene usuarios
 *   npm run db:seed -- --reset # borra todo y vuelve a sembrar
 *
 * Todo corre en una sola transacción de escritura: si algo falla, la base queda como estaba.
 * Productos, precios, insumos y recetas son DATOS DE DEMO; reemplazar por el menú real.
 */
import { config } from "dotenv";
import type { CategoryKind, SupplyUnit } from "./schema";

config({ path: ".env.local" });

const DAY = 24 * 60 * 60 * 1000;

async function main() {
  const reset = process.argv.includes("--reset");
  const bcrypt = (await import("bcryptjs")).default;
  const { db, getLibsql } = await import("./client");
  const s = await import("./schema");
  const { count, eq } = await import("drizzle-orm");
  const { writeAuditContext, clearAuditContext } = await import("../server/repositories/AuditContext");

  const [{ n: existingUsers }] = await db.select({ n: count() }).from(s.users);
  if (existingUsers > 0 && !reset) {
    console.error("La base ya tiene datos. Usa `npm run db:seed -- --reset` para borrarla y volver a sembrar.");
    process.exit(1);
  }

  const adminPassword = process.env.SEED_ADMIN_PASSWORD || "Rosinelda2026!";
  const cajeroPassword = process.env.SEED_CAJERO_PASSWORD || "Cajero2026!";
  const [adminHash, cajeroHash] = await Promise.all([
    bcrypt.hash(adminPassword, 10),
    bcrypt.hash(cajeroPassword, 10),
  ]);

  await db.transaction(async (tx) => {
    // La auditoría registra esta carga como origen "seed", sin usuario.
    await writeAuditContext(tx, { userId: null, userName: null, role: null, ip: null, origin: "seed" }, reset ? "db:seed --reset" : "db:seed");
    if (reset) {
      // Orden inverso a las claves foráneas.
      for (const table of [
        s.stockMovements,
        s.paymentAttempts,
        s.invoices,
        s.kitchenOrders,
        s.saleItems,
        s.sales,
        s.ledgerEntries,
        s.cashSessions,
        s.recipes,
        s.products,
        s.categories,
        s.supplies,
        s.promotions,
        s.customers,
        s.users,
        s.counters,
        s.settings,
      ]) {
        await tx.delete(table);
      }
    }

    await tx.insert(s.settings).values([
      { key: "iva_bps", value: "1500" },
      { key: "business_name", value: "La Rosinelda" },
      { key: "business_tagline", value: "Heladería, cafetería y frutería desde 1988" },
      { key: "business_address", value: "Bartolomé García 345 y Av. Teodoro Gómez, Ibarra" },
      { key: "business_ruc", value: "1099999999001" }, // ficticio
    ]);
    await tx.insert(s.counters).values({ name: "invoice", value: 0 });

    const [admin] = await tx
      .insert(s.users)
      .values([
        { name: "Administrador Demo", email: "admin@rosinelda.demo", passwordHash: adminHash, role: "admin" },
        { name: "Cajero Demo", email: "cajero@rosinelda.demo", passwordHash: cajeroHash, role: "cajero" },
      ])
      .returning({ id: s.users.id });

    await tx.insert(s.customers).values({ idNumber: "9999999999", name: "Consumidor final" });

    const cats = await tx
      .insert(s.categories)
      .values([
        { name: "Helados de fruta", kind: "sabor", sort: 1 },
        { name: "Conos", kind: "cono", sort: 2 },
        { name: "Copas", kind: "copa", sort: 3 },
        { name: "Toppings", kind: "topping", sort: 4 },
        { name: "Bebidas", kind: "bebida", sort: 5 },
      ])
      .returning();
    const cat = Object.fromEntries(cats.map((c) => [c.kind, c.id])) as Record<CategoryKind, number>;

    // [nombre, unidad, stock inicial, mínimo]
    const supplyRows: [string, SupplyUnit, number, number][] = [
      ["Helado de mora", "g", 20000, 3000],
      ["Helado de guanábana", "g", 15000, 3000],
      ["Helado de naranjilla", "g", 15000, 3000],
      ["Helado de taxo", "g", 12000, 3000],
      ["Helado de coco", "g", 12000, 3000],
      ["Cono de galleta", "unidad", 300, 50],
      ["Vaso desechable", "unidad", 400, 60],
      ["Crema chantilly", "g", 5000, 1000],
      ["Salsa de chocolate", "ml", 3000, 500],
      ["Granola", "g", 3000, 500],
      ["Fruta picada", "g", 6000, 1500],
      ["Leche", "ml", 20000, 4000],
      ["Café molido", "g", 2000, 300],
      ["Pulpa de mora", "g", 8000, 1500],
    ];
    const sup = await tx
      .insert(s.supplies)
      .values(supplyRows.map(([name, unit, stockQty, minQty]) => ({ name, unit, stockQty, minQty })))
      .returning();
    const supplyId = (name: string) => {
      const row = sup.find((x) => x.name === name);
      if (!row) throw new Error(`Insumo no encontrado: ${name}`);
      return row.id;
    };

    await tx.insert(s.stockMovements).values(
      sup.map((x) => ({
        supplyId: x.id,
        type: "ingreso" as const,
        qty: x.stockQty,
        userId: admin.id,
        note: "Stock inicial (seed)",
      })),
    );

    type ProductSeed = {
      name: string;
      kind: CategoryKind;
      priceCents: number; // incluye IVA
      description: string;
      featured?: boolean;
      layerColor?: string;
      recipe: [supply: string, qty: number][];
    };
    // Colores de capa para "Arma tu helado" (aproximados al color de cada fruta).
    const flavorColors: Record<string, string> = {
      mora: "#8E2A5B",
      guanábana: "#F4F1E6",
      naranjilla: "#F2A93B",
      taxo: "#F5CE3E",
      coco: "#FFFDF7",
    };
    const flavors = Object.keys(flavorColors);
    const productSeeds: ProductSeed[] = [
      ...flavors.map((f, i) => ({
        name: `Helado de ${f}`,
        kind: "sabor" as const,
        priceCents: 150,
        description: `Una bola de helado de ${f}, hecho a mano con fruta natural.`,
        featured: i < 2,
        layerColor: flavorColors[f],
        recipe: [
          [`Helado de ${f}`, 90],
          ["Vaso desechable", 1],
        ] as [string, number][],
      })),
      {
        name: "Cono simple de mora",
        kind: "cono",
        priceCents: 175,
        description: "Una bola de helado de mora en cono de galleta.",
        recipe: [["Helado de mora", 90], ["Cono de galleta", 1]],
      },
      {
        name: "Cono doble mora y guanábana",
        kind: "cono",
        priceCents: 275,
        description: "Dos bolas: mora y guanábana, en cono de galleta.",
        featured: true,
        recipe: [["Helado de mora", 90], ["Helado de guanábana", 90], ["Cono de galleta", 1]],
      },
      {
        name: "Copa Rosinelda",
        kind: "copa",
        priceCents: 450,
        description: "Tres sabores de fruta con crema, salsa de chocolate y fruta picada.",
        featured: true,
        recipe: [
          ["Helado de mora", 90],
          ["Helado de guanábana", 90],
          ["Helado de naranjilla", 90],
          ["Crema chantilly", 30],
          ["Salsa de chocolate", 20],
          ["Fruta picada", 60],
          ["Vaso desechable", 1],
        ],
      },
      {
        name: "Copa de frutas",
        kind: "copa",
        priceCents: 350,
        description: "Fruta fresca picada con crema y granola.",
        recipe: [["Fruta picada", 200], ["Crema chantilly", 30], ["Granola", 20], ["Vaso desechable", 1]],
      },
      { name: "Extra crema", kind: "topping", priceCents: 50, description: "Porción de crema chantilly.", layerColor: "#FFF6EA", recipe: [["Crema chantilly", 30]] },
      { name: "Extra salsa de chocolate", kind: "topping", priceCents: 50, description: "Porción de salsa de chocolate.", layerColor: "#4A2511", recipe: [["Salsa de chocolate", 20]] },
      { name: "Extra granola", kind: "topping", priceCents: 50, description: "Porción de granola.", layerColor: "#C89B5A", recipe: [["Granola", 20]] },
      { name: "Café pasado", kind: "bebida", priceCents: 125, description: "Café de la casa.", recipe: [["Café molido", 15], ["Vaso desechable", 1]] },
      {
        name: "Batido de mora",
        kind: "bebida",
        priceCents: 275,
        description: "Leche batida con helado de mora.",
        recipe: [["Leche", 250], ["Helado de mora", 90], ["Vaso desechable", 1]],
      },
      { name: "Jugo de mora", kind: "bebida", priceCents: 200, description: "Jugo natural de mora.", recipe: [["Pulpa de mora", 150], ["Vaso desechable", 1]] },
    ];

    for (const p of productSeeds) {
      const [prod] = await tx
        .insert(s.products)
        .values({
          categoryId: cat[p.kind],
          name: p.name,
          description: p.description,
          priceCents: p.priceCents,
          featured: p.featured ?? false,
          layerColor: p.layerColor ?? null,
        })
        .returning({ id: s.products.id });
      await tx
        .insert(s.recipes)
        .values(p.recipe.map(([supply, qty]) => ({ productId: prod.id, supplyId: supplyId(supply), qty })));
    }

    const now = Date.now();
    await tx.insert(s.promotions).values([
      {
        title: "Martes de conos 2x1",
        description: "Todos los martes, lleva dos conos simples por el precio de uno.",
        startsAt: new Date(now),
        endsAt: new Date(now + 30 * DAY),
      },
      {
        title: "Copa Rosinelda + café",
        description: "Acompaña tu Copa Rosinelda con un café pasado a precio especial.",
        startsAt: new Date(now),
        endsAt: new Date(now + 30 * DAY),
      },
    ]);

    // Comprobación dentro de la transacción: el contador existe y empieza en 0.
    const [counter] = await tx.select().from(s.counters).where(eq(s.counters.name, "invoice"));
    if (counter?.value !== 0) throw new Error("Contador de facturas no inicializado");
    await clearAuditContext(tx);
  });

  const summary = await Promise.all(
    (["users", "categories", "products", "supplies", "recipes", "stockMovements", "promotions"] as const).map(
      async (k) => `${k}: ${(await db.select({ n: count() }).from(s[k]))[0].n}`,
    ),
  );
  console.log(`Seed listo.\n  ${summary.join("\n  ")}`);
  console.log(`\nCredenciales demo:\n  admin@rosinelda.demo / ${adminPassword}\n  cajero@rosinelda.demo / ${cajeroPassword}`);
  getLibsql().close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
