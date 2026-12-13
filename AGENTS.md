<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Reglas críticas del proyecto Rosinelda (leer antes de cualquier tarea)

Las convenciones completas están en `.agents/rules/rosinelda.md`. Esta sección lista lo que NUNCA se hace, porque el daño no se puede deshacer o expone datos. Si una tarea parece exigir algo de esta lista, detente y pregunta al dueño del repo antes de actuar.

## La base de datos local ES producción

`.env.local` apunta a la base de Turso de producción. Todo script que lo lea (`db:seed`, `db:migrate`, `db:check`, `db:studio`, `drizzle-kit`) actúa sobre datos reales.

- NUNCA ejecutes `npm run db:seed -- --reset`: borra toda la base de producción.
- NUNCA ejecutes `npm run db:migrate`, `drizzle-kit push` ni SQL (`DROP`, `DELETE`, `UPDATE`, `ALTER`, `turso db shell`) contra Turso. Las migraciones las aplica el dueño, con respaldo previo.
- Para probar, usa SIEMPRE una base local temporal: `TURSO_DATABASE_URL=file:/tmp/rosinelda-test.db npm run db:migrate && TURSO_DATABASE_URL=file:/tmp/rosinelda-test.db npm run db:seed`.
- NUNCA edites ni borres migraciones ya existentes en `drizzle/` (0000 a 0004 ya están aplicadas). Un cambio de esquema es una migración nueva.
- NUNCA ejecutes `scripts/gen-audit-triggers.ts` sin `--recreate`.

## Git y despliegue

- NUNCA hagas push a `main`, `git push --force`, `git reset --hard` sobre trabajo no subido, ni borres ramas ajenas (`claude/*`).
- NUNCA mergees un PR: los mergea el dueño, con merge commit.
- Trabaja en una rama `antigravity/<tema>`, commits pequeños, y abre un PR.
- NUNCA cambies la configuración de Vercel (variables de entorno, dominios, protección, promoción a producción) ni la de Turso o Blob.

## Secretos y datos

- NUNCA leas en voz alta, copies, imprimas ni subas el contenido de `.env*`, tokens de Turso, Vercel o Blob, ni `AUTH_SECRET`.
- NUNCA subas `.env*` (salvo `.env.example`), respaldos `respaldo-*.sql`, volcados de BD, ni datos personales reales (RUC, cédula, correos o teléfonos de clientes o del dueño). El repo es PÚBLICO. Usa datos ficticios.
- No borres `respaldo-*.sql` locales: son los respaldos de producción.

## Alcance

- Haz solo lo que pide la tarea. No reescribas módulos que funcionan, no actualices dependencias ni Next.js, no agregues paquetes sin necesidad clara.
- No borres archivos ni carpetas en lote. No toques la autenticación, `src/server/policies.ts`, `src/proxy.ts` ni el CSP de `next.config.ts` salvo que la tarea lo pida.
- Antes de abrir el PR: `npm test` y `npm run build` deben pasar. Si fallan, dilo; no desactives ni borres pruebas para que pasen.
- Si no estás seguro, pregunta. Es mejor parar que romper producción antes de la entrega.
