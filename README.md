# La Rosinelda: sistema administrativo y sitio promocional

Proyecto para VibeThon 2026. Una sola app web responsive para La Rosinelda (heladería, cafetería y frutería de Ibarra, desde 1988): catálogo, punto de venta, pago simulado, facturación, inventario con recetas, panel de gestión, roles y sitio promocional.

**Demo en producción:** https://sistemaadministrativo-comercial.vercel.app (credenciales abajo, en [Credenciales demo](#credenciales-demo)).

## Módulos

| # | Módulo | Dónde | Quién |
| --- | --- | --- | --- |
| 1 | Catálogo con fotos (Vercel Blob) | `/admin/catalogo` | Admin; el cajero cambia precios |
| 2 | Punto de venta | `/pos` | Cajero y admin |
| 3 | Pago simulado (efectivo con vuelto, tarjeta, transferencia) | Botón "Cobrar" del POS | Cajero y admin |
| 4 | Facturación imprimible y anulación | `/admin/facturas` | Admin; el cajero consulta |
| 5 | Inventario con recetas (descuento automático por venta) | `/admin/inventario`, receta en cada producto | Admin; el cajero consulta |
| 6 | Panel de gestión | `/admin` | Admin |
| 7 | Roles admin y cajero | `/login`, `src/proxy.ts`, `requireRole` | Todos |
| 8 | Sitio promocional | `/`, `/menu`, `/menu/[producto]`, `/arma-tu-helado`; promociones en `/admin/promociones` | Público |

Extra: **Caja** (`/pos/caja`, cajero y admin): apertura con fondo de $100 editable, arqueo en vivo (fondo + efectivo recibido − vueltos; tarjeta y transferencia aparte) y cierre con el efectivo contado, que registra sobrante o faltante. Sin caja abierta el POS no vende. El admin ve el historial de cierres.

Extra: **Cocina** (`/pos/cocina`, cajero y admin): cada venta pagada del día aparece como pedido **Recibido**; desde ahí pasa a **En preparación** y luego a **Despachado**, solo hacia adelante. La pantalla se actualiza sola cada 5 segundos y resalta los pedidos nuevos. Si dos pantallas mueven el mismo pedido, la segunda recibe un aviso y se recarga. Una venta anulada sale de la cocina.

Extra: **Turnos con QR**. Cada venta recibe un turno del día ("Turno 23") que sale en el comprobante del POS y en la factura junto a un código QR. El QR abre `/pedido/<código>`, una página pública sin login que muestra Recibido, En preparación o ¡Listo! y se actualiza sola cada 5 segundos mientras cocina avanza el pedido. El código es el id de la venta cifrado con AES-256-GCM (clave derivada de `AUTH_SECRET`): no revela cuántas ventas hay, no se puede adivinar el de otro cliente y uno alterado responde 404. La página no muestra montos ni datos del cliente. `/pos/turnos` es la pantalla para el televisor del local: "Preparando" y "¡Listos para retirar!". No requiere migración: el turno se calcula contando las ventas del día (anuladas incluidas, para no renumerar).

Extra: **Helado del día** (Panel, admin). Tarjeta con el sabor más vendido y el menos vendido de los últimos 7 días, medido en gramos de cada insumo "Helado de …" gastados en ventas pagadas (≈ bolas de 90 g), con el ranking completo y una sugerencia de promoción para el menos vendido.

Extra: **Contabilidad** (`/admin/contabilidad`, solo admin): saldo actual en efectivo (incluye el fondo de caja) y en el banco. Las ventas entran solas al cerrar cada caja (efectivo a Efectivo; tarjeta y transferencia a Banco) junto con el sobrante o faltante. A mano se registran pagos a proveedores, impuestos, ingresos adicionales, saldos iniciales y depósitos entre efectivo y banco; un pago marcado "del cajón" baja lo que debería haber en la caja abierta. El libro no se edita: un error se corrige con un movimiento inverso.

Extra: **Programa de puntos** (`/admin/puntos`, admin; el cajero consulta el avance de cada cliente): sin registro ni app para el cliente. Cada factura pagada con cédula o RUC suma lo gastado a ese cliente (Consumidor final y facturas anuladas no cuentan). Cada vez que lo acumulado llega a la meta (USD 20 por defecto, editable en la misma pantalla) gana un helado gratis; el admin registra la entrega con **Canjear**. En el POS, al escribir la cédula del cliente, el cajero ve cuánto le falta o si ya tiene un helado disponible, y el nombre se completa solo si ya compró antes. Nada se guarda como saldo: se calcula desde las facturas, así una anulación descuenta sola.

Extra: `/admin/ajustes` cambia el IVA (con vista previa del desglose) y los datos del local que salen en la factura.

### Micro-interacción del Vibe Pack: "Arma tu helado"

En `/arma-tu-helado` el visitante elige cono o vaso, hasta tres sabores y sus toppings. Cada capa cae y rebota al agregarse, y el botón "Ver el timelapse" vuelve a armar el helado capa por capa con su paso actual ("Capa 3 de 6: Helado de mora"). Los colores salen de `products.layer_color`, así que un sabor nuevo del catálogo aparece solo. Respeta `prefers-reduced-motion`. No hace pedidos en línea: el precio es referencial y se cobra en caja.

### Página de cada producto: `/menu/[producto]`

Cada producto activo tiene su página (ej. `/menu/copa-rosinelda`; el slug sale del nombre). Muestra precio, un video corto o la foto, la receta del inventario como una copa SVG que se llena capa por capa al hacer scroll (solo CSS, sin JavaScript; los empaques como el vaso no se muestran), una galería y productos de la misma categoría. Lleva canónica, Open Graph y datos estructurados `Product` + `BreadcrumbList` (y `VideoObject` si hay video con póster). `sitemap.xml` y `robots.txt` las incluyen.

Fotos y videos se agregan sin tocar código: **Catálogo → Página** en cada producto. El primer video sale arriba; lo demás va a la galería. Para muchos a la vez, **Catálogo → Videos en lote**: se eligen todos los archivos juntos, cada uno nombrado con el slug del producto (`copa-mix.mp4` y su póster `copa-mix.webp`); los productos que ya tienen video se saltan.

**Video sin castigar la carga.** La página pinta primero la imagen fija (optimizada por `next/image`); el video no se descarga hasta que está cerca de la pantalla, se pausa fuera de ella, no arranca solo con `prefers-reduced-motion` y siempre tiene botón de pausa. Súbelo ya comprimido: el video de muestra pasó de 2,95 MB a 238 KB con

```bash
ffmpeg -i entrada.mp4 -an -vf scale=-2:720 -c:v libx264 -crf 28 -preset slow -pix_fmt yuv420p -movflags +faststart salida.mp4
```

Colores de marca usados: rosa `#E81F76` (primario), café `#6B3A14` (texto) y amarillo `#F5CE3E` (acento).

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

21 tablas en `src/db/schema.ts`, migraciones en `drizzle/`: `settings`, `users`, `categories`, `products`, `product_media`, `supplies`, `recipes`, `stock_movements`, `customers`, `sales`, `sale_items`, `payment_attempts`, `invoices`, `counters`, `promotions`, `cash_sessions` (turnos de caja; `sales.cash_session_id` liga cada venta a su turno), `ledger_entries` (libro de efectivo y banco, solo agregar), `kitchen_orders` (estado en cocina de cada venta; sin fila = recibido), `loyalty_redemptions` (helados gratis entregados por el programa de puntos; auditada), más `audit_log` y `audit_context` (ver Auditoría). Restricciones `CHECK` en la base impiden stock negativo, montos descuadrados y estados inválidos.

```mermaid
erDiagram
  categories ||--o{ products : agrupa
  products ||--o{ product_media : "se muestra con"
  products ||--o{ recipes : "se prepara con"
  supplies ||--o{ recipes : "se usa en"
  supplies ||--o{ stock_movements : registra
  users ||--o{ sales : cobra
  customers ||--o{ sales : compra
  sales ||--|{ sale_items : contiene
  products ||--o{ sale_items : vendido
  sales ||--o{ payment_attempts : intenta
  sales ||--|| invoices : factura
  customers ||--o{ invoices : "a nombre de"
  customers ||--o{ loyalty_redemptions : "canjea"
  sales ||--o{ stock_movements : descuenta
  invoices ||--o{ stock_movements : "devuelve al anular"
  users ||--o{ stock_movements : hace

  categories {
    int id PK
    text name
    text kind "sabor, cono, copa, topping, bebida"
  }
  products {
    int id PK
    int category_id FK
    text name
    int price_cents "con IVA"
    text image_url "Vercel Blob"
    text layer_color "Arma tu helado"
    bool active
    bool featured
  }
  product_media {
    int id PK
    int product_id FK
    text kind "imagen | video"
    text url "Vercel Blob"
    text poster_url
    int sort
  }
  supplies {
    int id PK
    text name
    text unit "g, ml, unidad"
    int stock_qty "CHECK >= 0"
    int min_qty
  }
  recipes {
    int product_id FK
    int supply_id FK
    int qty
  }
  stock_movements {
    int id PK
    int supply_id FK
    text type "ingreso, venta, ajuste, anulacion"
    int qty
    int sale_id FK
    int invoice_id FK
  }
  users {
    int id PK
    text email
    text role "admin, cajero"
    bool active
  }
  customers {
    int id PK
    text id_number "cédula o RUC"
    text name
  }
  sales {
    int id PK
    int user_id FK
    int customer_id FK
    text status "pagada, anulada"
    int subtotal_cents
    int iva_bps
    int iva_cents
    int total_cents
  }
  sale_items {
    int id PK
    int sale_id FK
    int product_id FK
    text name_snapshot
    int unit_price_cents
    int qty
  }
  payment_attempts {
    int id PK
    int sale_id FK
    text method
    text status "aprobado, rechazado"
    int amount_cents
  }
  invoices {
    int id PK
    int number "correlativo"
    int sale_id FK
    int total_cents
    text status
    text void_reason
  }
  promotions {
    int id PK
    text title
    bool active
    int starts_at
    int ends_at
  }
```

`settings` guarda el IVA (`iva_bps`) y los datos del local en pares clave y valor; `counters` da el número correlativo de factura dentro de la misma transacción.

**Cómo es atómica una venta:** el pago simulado se resuelve primero; si se aprueba, una sola transacción de escritura crea la venta, sus líneas, el pago, la factura con su número, descuenta cada insumo de la receta con una guarda `stock_qty >= qty` y registra los movimientos. Si un insumo no alcanza, todo se deshace y la API responde 409 con lo que falta. Un pago rechazado queda guardado en `payment_attempts` sin tocar stock.


## Auditoría

Toda escritura en las tablas con dinero o control (`products`, `sales`, `invoices`, `supplies`, `settings`, `users`, `recipes`, `customers`, `categories`, `cash_sessions`, `ledger_entries`) deja una fila en `audit_log` con quién, cuándo, desde qué IP, valores antes y después (JSON) y motivo. La capturan 33 triggers de la base, así que no se puede saltar desde el código; la pantalla es `/admin/auditoria` (solo admin) y la API `GET /api/audit` y `GET /api/audit/reconciliation`.

1. `api()` abre un alcance por petición (`RequestScope`, AsyncLocalStorage) con la IP; `requireRole()` le pone el usuario.
2. `DrizzleUnitOfWork.run()` escribe ese contexto como primera sentencia de la transacción en `audit_context` (una sola fila) y lo borra antes del commit. Es seguro porque Turso serializa las transacciones de escritura.
3. Los triggers `AFTER INSERT/UPDATE/DELETE` copian `OLD`/`NEW` con `json_object` y el contexto a `audit_log`. Si la transacción falla, el rollback se lleva datos y auditoría juntos.
4. Otros 3 triggers impiden `UPDATE`, `DELETE` y `REPLACE` sobre `audit_log`. Ambas tablas son `STRICT`.

Modo tolerante: una escritura que no pasa por `UnitOfWork` (consola, script) se guarda igual con `origin = 'sin_contexto'`; nunca bloquea una venta. El seed se registra como `origin = 'seed'`. `password_hash` nunca entra al rastro (solo `password_changed`). Los triggers se generan con `npx tsx scripts/gen-audit-triggers.ts`; pruebas en `src/test/security/audit.test.ts`.

## Roles y seguridad

- Sesión en cookie httpOnly con JWT HS256 firmado con `AUTH_SECRET` (mínimo 32 caracteres), vigencia de 12 h.
- `src/proxy.ts` redirige pantallas: sin sesión a `/login`, y un rol sin permiso a su inicio.
- Cada ruta de API llama a `requireRole(...)`, que además confirma en la base que el usuario sigue activo. El proxy solo no basta.
- Mapa de permisos en `src/lib/access.ts`: el cajero entra a `/pos`, ve inventario y facturas en modo consulta y en Catálogo solo puede cambiar precios (`PATCH /api/products/:id/price`, que rechaza cualquier otro campo). El admin entra a todo.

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
    +run(work, reason?) T
  }
  class AuditActorSource {
    <<interface>>
    +current() AuditActor
  }
  class RequestScope {
    +run(ip, fn)
    +setUser(user)
  }
  class AuditService {
    +list(filter)
    +reconciliation()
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
    +listMedia(), addMedia(), removeMedia()
  }
  class ProductMedia {
    +kind imagen|video
    +url, posterUrl, alt, sort
    +isVideo, thumbnailUrl
  }
  class Slug {
    +from(text)$ string
    +assign(items)$ Map
  }
  class ProductPageService {
    +listWithSlugs()
    +bySlug(slug) ProductPage
  }
  class DashboardService {
    +summary()
  }
  class Promotion {
    +active, startsAt, endsAt
    +isCurrent(now) boolean
    +status(now)
  }
  class CashSession {
    +openingFloat, status
    +summarize(totals)
    +close(totals, count)
    +expectedCash(float, totals)$
  }
  class LedgerEntry {
    +account efectivo|banco, kind, amountCents
    +manual(input)$, transfer(input)$
    +reversal(input)
  }
  class LedgerService {
    +record(cmd), reverse(id, reason)
    +overview(filter)
  }
  class CashSessionService {
    +current(), open(cmd), close(cmd)
    +listRecent()
  }
  class KitchenOrder {
    +next(status)$
    +advance(current, seen)$
  }
  class KitchenService {
    +today(), advance(cmd)
    +ticket(saleId), track(code)
  }
  class TrackingCodec {
    +encode(saleId), decode(code)
  }
  class LoyaltyAccount {
    +earned, available
    +remainingCents
    +assertCanRedeem()
  }
  class LoyaltyService {
    +overview(), lookup(idNumber)
    +setThreshold(cents), redeem(cmd)
  }
  class PromotionService {
    +listCurrent(), listAll()
    +create(), update(), remove()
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
  PromotionService --> Repositories
  PromotionService ..> Promotion
  CatalogService ..> ProductMedia
  ProductPageService --> Repositories
  ProductPageService ..> Slug
  ProductPageService ..> ProductMedia
  DashboardService --> Repositories
  AuditActorSource <|.. RequestScope
  UnitOfWork <|.. DrizzleUnitOfWork
  DrizzleUnitOfWork --> AuditActorSource
  AuditService --> Repositories
  CashSessionService --> UnitOfWork
  CashSessionService ..> CashSession
  SaleService ..> CashSession
  CashSessionService ..> LedgerEntry
  LedgerService --> UnitOfWork
  LedgerService ..> LedgerEntry
  KitchenService --> UnitOfWork
  KitchenService ..> KitchenOrder
  KitchenService --> TrackingCodec
  LoyaltyService --> UnitOfWork
  LoyaltyService ..> LoyaltyAccount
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
3. Servicio en `src/server/services/` que recibe `Repositories` y `UnitOfWork`. Toda escritura va dentro de `uow.run()`, aunque sea una sola tabla: así la auditoría registra al usuario.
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
| 409 | `caja_cerrada` / `caja_abierta` | Vender o cerrar sin caja abierta / abrir con otra caja ya abierta |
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

## Cómo probarlo (5 minutos)

1. Abre la [portada](https://sistemaadministrativo-comercial.vercel.app): promociones vigentes y favoritos salen de la base. Entra a **Arma tu helado**, elige tres sabores y toppings y toca **Ver el timelapse**.
2. Entra como **cajero** en `/login`. El POS pide abrir la caja: deja el fondo de $100 (o cámbialo) y toca **Abrir**. Agrega una Copa Rosinelda y dos conos, toca **Cobrar**:
   - tarjeta terminada en `0000`: el pago se rechaza y no se crea venta;
   - efectivo con un billete de $20: aprobado, muestra el vuelto y la factura.
3. En **Caja** mira el arqueo en vivo, escribe el efectivo contado y cierra: muestra si cuadra, sobra o falta. Vuelve a abrir la caja para seguir vendiendo. En **Cocina** aparece la venta como Recibido: toca **Empezar a preparar** y luego **Marcar despachado**. Como admin, en **Contabilidad** registra los saldos iniciales y un pago a proveedor "del cajón": el arqueo de la caja abierta lo descuenta, y al cerrar las ventas aparecen solas en el libro.
4. Intenta abrir `/admin/catalogo` como cajero: te devuelve al POS. Inventario y facturas se ven sin botones de edición.
5. Cierra sesión y entra como **admin**. En `/admin` el panel ya muestra la venta. En **Facturas** abre la factura, imprímela y anúlala con un motivo: el stock vuelve.
6. En **Inventario** el historial del insumo muestra la venta y la anulación. Haz un ajuste negativo grande en "Café molido" y aparece la alerta de stock bajo, también en el panel.
7. En **Catálogo** edita un precio o sube una foto, y cambia la receta. Toca **Página** para subir un video corto y ábrelo con **Ver página**: la copa se llena con la receta al hacer scroll. En **Promociones** crea una con fechas y mírala en la portada. En **Ajustes** cambia el IVA a 12 % y cotiza en el POS: el total no cambia, cambia el desglose.
8. En **Puntos** baja la meta a $5. En el POS cobra dos veces con datos del cliente (cédula ficticia `1700000001`): la segunda vez el aviso dice que con esa compra gana un helado. En **Puntos** el cliente aparece con 🍦 disponible: tócalo, **Canjear helado gratis** y confirma.

## Pruebas automáticas

`npm test` corre 240+ pruebas con Vitest, sin mocks de base: dinero e IVA al centavo, clases de dominio, servicios contra una base libSQL temporal con la migración real (venta atómica, rollback, anulación, promociones), y la matriz de seguridad de `src/test/security/`. Antes de cada PR también se corrieron `tsc`, `eslint`, `next build` y un recorrido en navegador con Playwright de cada módulo en escritorio y celular.

## Uso de IA

El proyecto se hizo con IA de forma declarada, como pide el reto:

- **Claude (Claude Code)** escribió el código en hilos separados por tarea: plan y arquitectura, construcción por bloques (un PR por bloque con commits pequeños), capa orientada a objetos y pruebas de seguridad. Cada hilo corrió pruebas, build y capturas en navegador antes de abrir su PR.
- **Ariel** definió el alcance, tomó las decisiones de negocio (precios con IVA incluido, horario, qué productos mostrar, la micro-interacción), revisó y fusionó cada PR, configuró Turso, Vercel y Blob, y grabó el pitch.
- Los colores y el logo vienen del manual de marca de La Rosinelda (Vibe Pack); las fuentes son alternativas libres a Myriad Pro y Harrington.

## Credenciales demo

| Rol | Correo | Contraseña |
| --- | --- | --- |
| Administrador | admin@rosinelda.demo | Rosinelda2026! |
| Cajero | cajero@rosinelda.demo | Cajero2026! |

Los productos, precios e insumos del seed son datos de demostración.
