---
trigger: always_on
---

# Reglas del proyecto Rosinelda

Sistema administrativo y sitio promocional de La Rosinelda (heladería, Ibarra). Entrega para VibeThon 2026. Responde en español. Este repo es PÚBLICO. Las prohibiciones críticas (base de producción, git, secretos) están en `AGENTS.md` y mandan sobre todo lo demás.

## Stack

- Next.js 16 (App Router, Route Handlers). Antes de usar una API de Next, lee `node_modules/next/dist/docs/` (ver `AGENTS.md`).
- Turso (libSQL) + Drizzle. Esquema en `src/db/schema.ts`, migraciones en `drizzle/`.
- Vercel (prod: sistemaadministrativo-comercial.vercel.app) y Vercel Blob para imágenes. Tokens solo como variables de entorno.
- Auth con cookie `jose`, validación con Zod, pruebas con Vitest. Sin shadcn: componentes propios en `src/components/ui`.

## Dinero e impuestos

- Todo el dinero en centavos enteros (`src/server/money.ts`). Nunca floats para montos.
- Los precios del catálogo INCLUYEN IVA. Desglose: `subtotal = round(total*10000/(10000+iva_bps))`. IVA configurable, 15 % por defecto.
- Una venta se crea solo después de un pago aprobado, en una sola transacción.
- El checkout exige una sesión de caja abierta (409 `caja_cerrada`).

## Arquitectura (POO por capas)

`src/domain` (clases puras) → `src/server/repositories` (interfaz `XRepository` + `DrizzleXRepository`) → `src/server/services` (inyección por constructor) → `src/server/container.ts` (`getContainer()`) → route handlers delgados: `api()` + `requireRole` + esquema Zod de `services/schemas.ts` + una llamada a servicio.

- Errores: subclases de `DomainError` con status, code y details. La API responde `{error:{code,message,details}}`. Códigos: validation 400, unauthenticated 401, forbidden 403, payment_rejected 402, not_found 404, insufficient_stock 409, conflict 409.
- Toda escritura de un servicio va dentro de `uow.run(...)`, aunque toque una sola tabla. Si no, la auditoría la registra como `sin_contexto`.
- Si agregas clases, actualiza el diagrama Mermaid del README.

## Seguridad

- Cada método nuevo de un `route.ts` debe agregarse a la tabla `CASES` de `src/test/security/authz.test.ts` (public/auth/staff/admin). Las rutas no públicas llaman `requireRole`.
- Solo admin puede enviar `discountCents`. Imágenes solo por https.
- Un origen externo nuevo (imágenes, scripts) se agrega al CSP en `next.config.ts`.
- `/admin/auditoria` y `/api/audit` son solo admin. Nunca registrar `password_hash`.

## Base de datos y migraciones

- El deploy de Vercel NO migra. Una migración nueva la aplica el dueño a Turso, con respaldo previo, ANTES de mergear el PR que la usa. El agente nunca migra producción.
- Las tablas auditadas tienen triggers. Si agregas columnas a una, crea una migración nueva que regenere sus triggers con `npx tsx scripts/gen-audit-triggers.ts --recreate <tablas>`. Nunca corras el script sin `--recreate` sobre una BD ya migrada: reescribe `0002`.
- Prueba local (nunca contra `.env.local`, que es producción): `TURSO_DATABASE_URL=file:/tmp/rosinelda-test.db` delante de `npm run db:migrate`, `npm run db:seed` y `npm run dev`.

## Git y PRs

- No hagas push a `main`. Trabaja en una rama `antigravity/<tema>` y abre un PR. Puede haber sesiones de Claude trabajando en paralelo en ramas `claude/*`: haz `git pull` antes de empezar y no toques ramas ajenas.
- Commits pequeños y progresivos (se evalúa el historial). Los PR se mergean con merge commit, nunca squash.
- Corre `npm test` y `npm run build` antes de abrir el PR.

## Nunca subir al repo

- Secretos, tokens, `.env*` (salvo `.env.example`).
- Respaldos de la BD (`respaldo-*.sql`) ni datos reales de clientes.
- RUC, cédulas o datos personales reales de nadie, incluido el dueño del repo. Usa datos de prueba ficticios.

## Marca y UI

- Colores: rosa `#E81F76` (primario), café `#6B3A14` (texto), amarillo `#F5CE3E` (acento). Texto blanco pequeño solo sobre `#C7135F`.
- Fuentes: Source Sans 3 y Fraunces. Diseño responsive (390, 820, 1024, 1280, 1440 px).
- Horario del local: 9:00 a 19:00 todos los días (`src/lib/business.ts`).
