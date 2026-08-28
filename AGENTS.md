<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Wedding Platform — reglas del proyecto

Plataforma de bodas: invitaciones digitales, RSVP, galería, asientos y un panel de planificación. **Next.js 16 + React 19 (App Router, RSC, Turbopack) + Supabase + Tailwind v4 + shadcn.** TypeScript estricto. Los textos de UI van en **español**.

## ⚠️ Plataforma en producción — regla dura

Esta plataforma está **live**, con invitados reales usándola. Por eso:

- **Nunca borres datos** (filas, tablas, columnas, archivos en R2) sin aprobación explícita del usuario para esa acción puntual.
- **Nunca despliegues a producción** (`npx vercel deploy --prod`, push a la rama que dispara el deploy, etc.) sin que el usuario lo confirme explícitamente **para ese despliegue puntual**. No despliegues aunque el fix esté listo, haya un bug en producción o ya hayas desplegado antes en la conversación.
- Migraciones de esquema: siempre aditivas por default (nueva columna/tabla nullable o con default) salvo que el usuario pida explícitamente lo contrario; nunca `DROP`/`TRUNCATE` sin confirmación puntual.
- Cambios de código y migraciones locales (escribir el archivo, `npm run build`) están bien sin pedir permiso adicional — la restricción es sobre borrar datos y desplegar/ejecutar contra producción.

## Stack y versiones (no asumas APIs viejas)

- **Next 16** y **React 19**. El middleware se llama `proxy.ts` en la raíz y exporta `proxy(request)` — NO `middleware.ts`. Ante cualquier duda de API, consulta `node_modules/next/dist/docs/`.
- **Supabase** (`@supabase/ssr`) para auth + base de datos con RLS.
- **Tailwind CSS v4** (config en `app/globals.css`, sin `tailwind.config`).
- **shadcn** estilo `base-nova`, iconos **lucide-react**, RSC activado.
- **Zod v4** para validación, **sonner** para toasts, **recharts** para gráficos, **@dnd-kit** para drag & drop.
- Almacenamiento de media en **Cloudflare R2** (cliente S3 en `lib/r2/`). WhatsApp vía **wasender** (`lib/wasender/`). Email vía **Resend** (`lib/email/`).

## Estructura

- `app/` — rutas con route groups: `(admin)`, `(viewer)`, `(auth)`. APIs en `app/api/*/route.ts`.
- `modules/<dominio>/` — lógica por dominio (`auth`, `wedding`, `invitation`, `gallery`, `admin`), dividida en:
  - `actions/` → Server Actions (`"use server"`)
  - `queries/` → lecturas de datos (server-only)
  - `components/` → componentes del dominio
- `lib/` — utilidades transversales (`supabase/`, `auth/`, `validations/`, `wedding-events/`, `invitation/`, `theme/`, `feature-flags/`).
- `components/ui/` — primitivas shadcn (no las edites a mano salvo necesidad). `components/shared/` — compartidos.
- `server/` — código exclusivo de servidor (`server/admin/audit.ts`).
- `types/database.ts` — tipos generados de Supabase (`Database`, `WeddingTask`, `UserRole`, …). Úsalos siempre.
- `supabase/migrations/` — migraciones SQL numeradas (`NNN_descripcion.sql`). Cambios de esquema = nueva migración numerada, nunca editar una existente.

## Supabase: usa el cliente correcto

- `lib/supabase/server.ts` → `createClient()` (async). Para Server Components, Server Actions y Route Handlers. **Respeta RLS** vía cookie de sesión. Es el default.
- `lib/supabase/client.ts` → `createClient()`. Solo Client Components (`"use client"`).
- `lib/supabase/admin.ts` → service-role, **bypassa RLS**. Importar SOLO desde `server/`, actions o route handlers. NUNCA en Client Components ni exponer al browser.

## Server Actions: patrón obligatorio

Sigue el patrón de `modules/wedding/actions/*.ts`:

1. `"use server"` arriba del archivo.
2. Autenticación primero: `const actor = await requireAdmin()` (o `requireViewerOrAdmin()`) desde `lib/auth/session.ts`.
3. Valida la entrada con un `z.object({...})` y `safeParse`; en error devuelve `{ error: mensaje }`.
4. Tipo de retorno consistente: `type ActionResult = { error: string } | { success: true }`. No lances excepciones para errores esperables.
5. Registra cambios con `writeAuditLog({ actorId, action, entity, entityId })` desde `server/admin/audit.ts`.
6. `revalidatePath(...)` en todas las rutas afectadas tras escribir.

Auth helpers (`lib/auth/session.ts`, server-only): `getCurrentUserProfile()` (cacheada con `react.cache`), `requireAdmin()` → redirige a `/login` o `/forbidden`, `requireViewerOrAdmin()`. Roles: `admin` | `viewer`.

## Queries

- Viven en `modules/<dominio>/queries/` o `lib/.../queries.ts`, son **server-only** y usan `createClient()` de `lib/supabase/server`.
- Devuelven datos tipados desde `@/types/database`; en error de Supabase lanzan (`if (error) throw error`) y normalizan `data ?? []`.

## Convenciones de código

- Imports con alias `@/*` (= raíz del repo). Nada de rutas relativas largas.
- Clases: combina con `cn()` de `lib/utils.ts` (clsx + tailwind-merge).
- Columnas de DB en `snake_case`; props/variables TS en `camelCase`.
- Componentes server por defecto; añade `"use client"` solo cuando haya estado/efectos/eventos.
- Textos visibles al usuario en español (mensajes de validación incluidos).
- Imágenes: usa `next/image`; los hosts remotos permitidos están en `next.config.ts` (R2 / `*.r2.dev`).

## Multi-evento y feature flags

El soporte multi-evento de boda está detrás de un flag (`lib/feature-flags/multi-event-wedding.ts`) con lógica en `lib/wedding-events/`. Respeta los gates de migración (`migration-gate.ts`) y los redirects legacy al tocar rutas de `admin/wedding`.

## Scripts

`npm run dev` (Turbopack) · `npm run build` · `npm run start`. No hay test runner ni linter configurado: valida con `npm run build` antes de dar algo por terminado.

## Git y deploy (Pime Git + Vercel)

Este repo vive en **GitHub** (`fliavallejovega/wedding-site`) y se despliega en **Vercel** (`https://www.bleiydavo.com`). En este Mac **no uses `git` ni `vercel` global a pelo**.

### Git — Pime Git (obligatorio)

| Acción | Comando |
|--------|---------|
| Verificar cuenta/origin/SSH | `pime-git verify` |
| Commit | `pime-git git -- commit -m "mensaje"` |
| Push | `pime-git push` |
| Pull | `pime-git pull` |
| Otro git | `pime-git git -- <args>` |

Cuenta del proyecto: **`fliavallejovega`**. Antes del primer push en un clone nuevo: `pime-git map "<ruta>" fliavallejovega` + `pime-git verify`.

### Deploy — Vercel (solo con confirmación explícita del usuario)

1. Validar `.vercel/project.json` (proyecto `wedding-site`).
2. Ejecutar **solo** si el usuario lo pide explícitamente para ese despliegue: `npx vercel deploy --prod --yes` (nunca `vercel` global).
3. Reportar URL de producción, estado del build y warnings relevantes.

Los cambios locales y `npm run build` no requieren permiso; **push** y **deploy** sí (push solo cuando lo pida; deploy siempre con frase explícita).

### Cachés locales (se pueden borrar para liberar espacio)

Regenerables con npm: `.next/`, `*.tsbuildinfo`, `public/sw.js`. No commitear: `.backups/`, `.mobile-audit/`, `.impeccable/`, `supabase/.temp/`.
