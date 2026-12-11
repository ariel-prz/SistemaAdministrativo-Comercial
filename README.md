# La Rosinelda: sistema administrativo y sitio promocional

Proyecto para VibeThon 2026. Una sola app web responsive para La Rosinelda (heladería, cafetería y frutería de Ibarra, desde 1988): catálogo, punto de venta, pago simulado, facturación, inventario con recetas, panel de gestión, roles y sitio promocional.

> README en construcción. Se completa al cierre del sábado con mapa de la base, uso de IA, pasos de prueba y URL de producción.

## Stack

| Capa | Elección |
| --- | --- |
| Framework | Next.js 16 (App Router, TypeScript) en Vercel |
| API | Route Handlers en `src/app/api/*` |
| Base de datos | Turso (libSQL) con Drizzle ORM |
| Imágenes | Vercel Blob |
| Validación | Zod |
| Sesión | Cookie httpOnly con JWT (`jose`) y `bcryptjs` |
| UI | Tailwind CSS |
| Tests | Vitest |

## Reglas de dinero

- Todo importe es un entero en centavos (`*_cents`). Solo se formatea a dólares en pantalla.
- Los precios del catálogo **incluyen IVA**. El IVA se desglosa del total: `subtotal = round(total × 10000 / (10000 + iva_bps))`, `iva = total − subtotal`. Así cuadran al centavo.
- El IVA se guarda en puntos básicos en `settings.iva_bps` (1500 = 15 %) y es configurable.
- Lógica en `src/server/money.ts`, probada en `src/server/money.test.ts`.

## Base de datos

14 tablas en `src/db/schema.ts`: `settings`, `users`, `categories`, `products`, `supplies`, `recipes`, `stock_movements`, `customers`, `sales`, `sale_items`, `payment_attempts`, `invoices`, `counters`, `promotions`. Restricciones `CHECK` en la base impiden stock negativo, montos descuadrados y estados inválidos.

## Correr en local

```bash
npm install
cp .env.example .env.local     # completa las variables
npm run db:migrate             # crea las tablas
npm run db:seed                # datos demo (usa -- --reset para reiniciar)
npm run db:check               # prueba transacción y rollback contra la base
npm test                       # tests de dinero e IVA
npm run dev
```

Para una base local sin Turso: `TURSO_DATABASE_URL=file:local.db`.

## Credenciales demo

| Rol | Correo | Contraseña |
| --- | --- | --- |
| Administrador | admin@rosinelda.demo | Rosinelda2026! |
| Cajero | cajero@rosinelda.demo | Cajero2026! |

Los productos, precios e insumos del seed son datos de demostración.
