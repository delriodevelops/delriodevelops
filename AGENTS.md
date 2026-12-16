# portfolio — reglas para agentes

- Las reglas globales, de stack y de seguridad las aporta devos (harness) al lanzar cada tarea. Este fichero recoge solo lo específico de portfolio.
- No hagas push ni despliegues: los despliegues salen en las ventanas programadas o a mano.
- No modifiques wrangler.*, workflows, ficheros de entorno ni costguard sin autorización explícita.

## Específico de este proyecto

- Next.js 16 sobre Cloudflare Workers con OpenNext. Worker `portfolio` (iamdelrio.com).
- Única vía de despliegue: `.github/workflows/deploy.yml` (secretos `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID` en el repo). Workers Builds sigue conectado al repo en los Workers `portfolio` y `delriodevelops`, pero con «Disable builds» activado: no lo reactives o cada push a main desplegaría fuera de las ventanas.
- Verificación: `npm run typecheck`, `npm test` (vitest). El build de producción es `npm run cf:build` (next build + OpenNext + caché estática), no solo `next build`.
- Único almacenamiento facturable: D1 `CHAT_DB` (registro de preguntas del asistente, `src/lib/chat-log.js`, esquema en `migrations/`). Toda escritura pasa por `createGuard(env, { rateLimiter: env.WRITE_LIMITER })` de `src/lib/costguard.js`; sin binding (`next dev`) el registro se omite.
- `WRITE_LIMITER` (300 escrituras/min global) está en `wrangler.jsonc`: no lo subas ni lo quites. Sin `limits.cpu_ms`: la cuenta está en el plan gratuito de Workers, que lo rechaza al desplegar (error 100328) y ya corta a 10 ms de CPU por petición.
- La IA del asistente (`src/app/api/chat`) va por OpenCode Go (`src/lib/opencode.js`). Límite por minuto: binding `CHAT_LIMITER` (6/60 s por IP, en `wrangler.jsonc`, sincronizado con `REQUESTS_PER_WINDOW` de la ruta) vía `limitRequest` de `src/lib/rate-limit.ts`, con contador en memoria si falta el binding; cupos diarios en `chat-log.js`.
- Proyectos y blog viven en Firebase (`src/lib/services/`, `src/lib/firebase.js`); `src/app/admin` es la zona de edición, tras `AuthContext`.
