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

## Roles y seguridad

- Sesión en cookie httpOnly con JWT HS256 firmado con `AUTH_SECRET` (mínimo 32 caracteres), vigencia de 12 h.
- `src/proxy.ts` redirige pantallas: sin sesión a `/login`, y un rol sin permiso a su inicio.
- Cada ruta de API llama a `requireRole(...)`, que además confirma en la base que el usuario sigue activo. El proxy solo no basta.
- Mapa de permisos en `src/lib/access.ts`: el cajero entra a `/pos` y ve inventario y facturas en modo consulta. El admin entra a todo.

### Medidas de seguridad y cómo se prueban

`npm test` corre las pruebas de seguridad de `src/test/security/` contra los route handlers reales y una base libSQL temporal.

| Riesgo | Medida | Prueba |
| --- | --- | --- |
| Acceso sin permiso | `requireRole` en cada ruta; el rol se lee de la base, no del token | `authz.test.ts`: cada método de cada ruta contra anónimo (401), cajero (403 en rutas admin), usuario desactivado y admin. Falla si se agrega una ruta sin clasificarla |
| Token falsificado | JWT HS256 verificado con algoritmo fijo | Token con otra clave, `alg: none`, rol editado y token vencido: 401 |
| Precios manipulados | El servidor calcula precio, IVA y total desde la base e ignora lo que mande el cliente | `tampering.test.ts`: venta con `priceCents: 1` y `totalCents: 1` se factura al precio real |
| Descuentos regalados | Solo el admin puede enviar `discountCents`, nunca mayor al total | Cajero recibe 403 `discount_forbidden` |
| Entradas maliciosas | Zod con tipos enteros, topes y URLs solo `https`; Drizzle parametriza todo el SQL | SQL en nombres, ids raros, `javascript:` en imágenes, `__proto__`, JSON roto |
| Fuerza bruta en login | 5 fallos por correo+IP y 30 por IP cada 15 min (429 `too_many_attempts`) | `session.test.ts` |
| Robo de cookie | `httpOnly`, `SameSite=Lax`, `Secure` en producción, 12 h | Flags de la cookie y logout que la borra |
| CSRF | Además de `SameSite`, se rechaza toda escritura con `Origin` de otro sitio (403 `bad_origin`) | Origin ajeno, `null` y `sec-fetch-site: cross-site` |
| XSS y clickjacking | CSP, `X-Frame-Options: DENY`, `nosniff`, HSTS, `Referrer-Policy`; React escapa el texto | Headers de `next.config.ts` |
| Datos en caché | `Cache-Control: no-store` en `/api/*` | Headers |

Límites conocidos: el límite de login vive en memoria de cada instancia de Vercel (frena fuerza bruta casual, no un ataque distribuido); cerrar sesión borra la cookie pero un token copiado antes sigue válido hasta vencer o hasta que el usuario se desactive; la CSP usa `'unsafe-inline'` para los scripts de Next en vez de nonces.

## Arquitectura orientada a objetos

La lógica de negocio vive en clases, separada en tres capas. Cada capa solo conoce a la de abajo, y ninguna pantalla habla directo con la base.

```
Route handler (src/app/api/*)   valida con Zod, exige rol, llama a UN servicio
        │
Servicio (src/server/services)  orquesta el caso de uso y abre transacciones
        │
Repositorio (src/server/repositories)  interfaz + implementación Drizzle
        │
Dominio (src/domain)            clases puras: reglas, cálculos, validaciones
```

| Capa | Carpeta | Qué contiene |
| --- | --- | --- |
| Dominio | `src/domain/` | `Money`, `IvaRate`, `Product`, `Recipe`, `Supply`, `Cart`, `Customer`, `Invoice`, `LocalCalendar`, estrategias de pago y errores. Sin base de datos ni HTTP: se prueban solas. |
| Repositorios | `src/server/repositories/` | Una interfaz por agregado (`ProductRepository`, `SupplyRepository`...) y su clase `Drizzle*Repository`, que hereda de `DrizzleRepository`. `DrizzleUnitOfWork` agrupa varios repos en una transacción. |
| Servicios | `src/server/services/` | `CatalogService`, `InventoryService`, `SaleService`, `InvoiceService`, `DashboardService`, `SettingsService`, `AuthService`. Reciben sus dependencias por constructor. |
| Composición | `src/server/container.ts` | `getContainer()` crea repos y servicios una sola vez. Es el único lugar que conoce las clases concretas. |

### Diagrama de clases

```mermaid
classDiagram
  direction LR

  class Money {
    +cents: number
    +of(cents)$ Money
    +parse(text)$ Money
    +add(m) Money
    +subtract(m) Money
    +times(qty) Money
    +format() string
  }
  class IvaRate {
    +bps: number
    +split(total) subtotal, iva
    +label() string
  }
  class Product {
    +id, name, price: Money
    +active: boolean
    +assertSellable()
  }
  class Recipe {
    +productId
    +ingredients
    +requirementsFor(units)
  }
  class Supply {
    +stockQty, minQty
    +isLow() boolean
    +canCover(qty) boolean
  }
  class Cart {
    +add(product, qty)
    +totals(ivaRate, discount) SaleTotals
    +supplyRequirements(recipes)
  }
  class Invoice {
    +number, status
    +displayNumber: string
    +void(reason, by)
  }
  class PaymentProcessor {
    <<abstract>>
    +method
    +process(amount, input)* PaymentResult
  }
  class CashPayment
  class CardPayment
  class TransferPayment
  class PaymentSimulator {
    +process(amount, input) PaymentResult
  }
  class PaymentResult {
    +status, amount, details
    +approved()$
    +rejected()$
  }
  class DomainError {
    <<abstract>>
    +status: number
    +code: string
  }
  class ValidationError
  class ConflictError
  class InsufficientStockError
  class PaymentRejectedError

  Cart o-- Product
  Cart ..> Recipe
  Cart ..> IvaRate
  Product *-- Money
  PaymentProcessor <|-- CashPayment
  PaymentProcessor <|-- CardPayment
  PaymentProcessor <|-- TransferPayment
  PaymentSimulator o-- PaymentProcessor
  PaymentProcessor ..> PaymentResult
  DomainError <|-- ValidationError
  DomainError <|-- ConflictError
  DomainError <|-- PaymentRejectedError
  ConflictError <|-- InsufficientStockError

  class UnitOfWork {
    <<interface>>
    +run(work) T
  }
  class Repositories {
    <<interface>>
    products, recipes, supplies, sales,
    invoices, payments, stockMovements ...
  }
  class DrizzleRepository {
    <<abstract>>
    #db: Executor
  }
  class SaleService {
    +quote(items)
    +checkout(cmd) CheckoutReceipt
  }
  class InvoiceService {
    +list(), getDetail(id)
    +void(id, reason, user)
  }
  class InventoryService {
    +registerEntry(), adjust(), history()
  }
  class CatalogService {
    +listActive(), create(), update()
    +setRecipe(productId, items)
  }
  class DashboardService {
    +summary()
  }

  DrizzleRepository <|-- DrizzleProductRepository
  DrizzleRepository <|-- DrizzleSupplyRepository
  DrizzleRepository <|-- DrizzleInvoiceRepository
  SaleService --> Repositories
  SaleService --> UnitOfWork
  SaleService --> PaymentSimulator
  SaleService ..> Cart
  InvoiceService --> UnitOfWork
  InvoiceService ..> Invoice
  InventoryService --> UnitOfWork
  CatalogService --> Repositories
  DashboardService --> Repositories
```

### Principios aplicados

| Principio | Dónde se ve |
| --- | --- |
| Encapsulamiento | `Money` no se puede crear negativo ni con decimales; `Invoice.void()` es la única forma de anular y lanza si ya estaba anulada. |
| Herencia | Repositorios Drizzle heredan de `DrizzleRepository`; errores heredan de `DomainError` (status y code propios). |
| Polimorfismo (Strategy) | `PaymentSimulator` llama `process()` sin saber si es efectivo, tarjeta o transferencia. Un método nuevo es una subclase más. |
| Inversión de dependencias | Los servicios dependen de interfaces (`ProductRepository`, `UnitOfWork`), no de Drizzle. Los tests cambian la implementación sin tocar el servicio. |
| Responsabilidad única | Route handler: HTTP. Servicio: caso de uso. Repositorio: SQL. Dominio: reglas. |
| Unidad de trabajo | `DrizzleUnitOfWork.run()` da repos ligados a una transacción: la venta escribe venta, pago, stock, movimientos y factura juntos o nada. |

Sin framework de inyección de dependencias: `container.ts` construye todo a mano, que alcanza para este tamaño.

### Cómo agregar un módulo

1. Clase de dominio en `src/domain/` si hay reglas propias, con su test.
2. Interfaz y clase `Drizzle*Repository` en `src/server/repositories/`, registrada en `Repositories`.
3. Servicio en `src/server/services/` que recibe `Repositories` (y `UnitOfWork` si escribe en varias tablas).
4. Registrarlo en `buildContainer()`.
5. Route handler: `api(async (req) => { await requireRole(...); schema.parse(...); return NextResponse.json(await getContainer().x.y()) })`.

### Errores de la API

Siempre `{ error: { code, message, details? } }`. Los mensajes están en español y se pueden mostrar tal cual.

| HTTP | code | Cuándo |
| --- | --- | --- |
| 400 | `validation` | Datos inválidos (Zod o reglas de dominio) |
| 401 / 403 | `unauthenticated` / `forbidden` | Sin sesión o rol no permitido |
| 403 | `discount_forbidden` / `bad_origin` | Cajero intentó descontar / escritura desde otro sitio |
| 402 | `payment_rejected` | Pago simulado rechazado; `details.attemptId` |
| 404 | `not_found` | Producto, insumo o factura inexistente |
| 409 | `insufficient_stock` | `details.shortages` con insumo, requerido y disponible |
| 409 | `conflict` | Factura ya anulada |
| 429 | `too_many_attempts` | Demasiados intentos de login; `details.retryAfterSeconds` |

## Correr en local

```bash
npm install
cp .env.example .env.local     # completa las variables
npm run db:migrate             # crea las tablas
npm run db:seed                # datos demo (usa -- --reset para reiniciar)
npm run db:check               # prueba transacción y rollback contra la base
npm test                       # dominio, servicios, dinero e IVA y pruebas de seguridad
npm run dev
```

Para una base local sin Turso: `TURSO_DATABASE_URL=file:local.db`.

## Credenciales demo

| Rol | Correo | Contraseña |
| --- | --- | --- |
| Administrador | admin@rosinelda.demo | Rosinelda2026! |
| Cajero | cajero@rosinelda.demo | Cajero2026! |

Los productos, precios e insumos del seed son datos de demostración.
