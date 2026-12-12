# portfolio — reglas para agentes

- Las reglas globales, de stack y de seguridad las aporta devos (harness) al lanzar cada tarea. Este fichero recoge solo lo específico de portfolio.
- No hagas push ni despliegues: los despliegues salen en las ventanas programadas o a mano.
- No modifiques wrangler.*, workflows, ficheros de entorno ni costguard sin autorización explícita.

## Específico de este proyecto

- Next.js 16 sobre Cloudflare Workers con OpenNext. Worker `portfolio` (iamdelrio.com).
- Verificación: `npm run typecheck`, `npm test` (vitest). El build de producción es `npm run cf:build` (next build + OpenNext + caché estática), no solo `next build`.
- Único almacenamiento facturable: D1 `CHAT_DB` (registro de preguntas del asistente, `src/lib/chat-log.js`, esquema en `migrations/`). Toda escritura pasa por `createGuard(env, { rateLimiter: env.WRITE_LIMITER })` de `src/lib/costguard.js`; sin binding (`next dev`) el registro se omite.
- `WRITE_LIMITER` (300 escrituras/min global) y `limits.cpu_ms` están en `wrangler.jsonc`: no los subas ni los quites.
- La IA del asistente (`src/app/api/chat`) va por OpenCode Go (`src/lib/opencode.js`), con límites de uso en `src/lib/rate-limit.ts` y los cupos diarios de `chat-log.js`.
- Proyectos y blog viven en Firebase (`src/lib/services/`, `src/lib/firebase.js`); `src/app/admin` es la zona de edición, tras `AuthContext`.
