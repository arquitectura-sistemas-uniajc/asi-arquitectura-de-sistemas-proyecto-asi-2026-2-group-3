# Evidencia: validación local de NóminaU

- **Fecha:** 2026-12-01 (hora local UTC-05)
- **Entorno:** Docker Desktop con contexto `desktop-linux`; Docker Compose v5.8.1
- **Base:** `main`, merge del PR #4 (`c40ace5`)

## Inicio y salud

Se ejecutó `docker compose up -d --build`. Los tres servicios iniciaron; `api` y `db` reportaron `healthy`. El frontend y las rutas de API respondieron:

| Solicitud | Resultado |
|---|---|
| `GET http://localhost:8080/` | HTTP 200 |
| `GET /api/info` | HTTP 200; dominio configurado para el grupo 3 |
| `GET /api/items` | HTTP 200; 4 empleados de ejemplo |
| `GET /api/resumen` | HTTP 200; 4 empleados |
| `GET /api/health` | HTTP 200; `estado: ok` |

La migración creó las tablas `liquidaciones` y `liquidacion_empleados`.

## Idempotencia observada

Se enviaron dos solicitudes concurrentes a `POST /api/liquidaciones` para el periodo `2099-12-01` a `2099-12-15`.

- Las respuestas fueron HTTP 201 y HTTP 200.
- Ambas devolvieron el mismo identificador de liquidación.
- El lote contiene 4 empleados.
- Una consulta a PostgreSQL encontró una sola liquidación para ese periodo.
- El mismo endpoint rechazó `2099-02-30` con HTTP 400.

Esto verifica la preparación y reutilización del snapshot de horas. **No** verifica cálculo salarial, reanudación de pagos ni integración bancaria: esas funciones no están implementadas.

## Aislamiento de red

- `docker compose port proxy 80` devolvió `0.0.0.0:8080`.
- `docker compose port api 3000` y `docker compose port db 5432` devolvieron `:0` (sin puerto publicado al host).
- Una conexión directa desde el host a `127.0.0.1:3000` fue rechazada.
- Desde el contenedor `proxy`, `http://api:3000/api/health` respondió correctamente; `db` no se pudo resolver desde esa red.
- La inspección de redes mostró `proxy` en `publica` y `aplicacion`, `api` en `aplicacion` y `datos`, y `db` solo en `datos`.

**Nota:** el puerto 5432 del host ya tenía un proceso local llamado `postgres`. Por esa razón, una conexión al host en 5432 no sirve para probar exposición de la base de este proyecto. La ausencia de publicación se verificó con `docker compose port db 5432`, y el aislamiento entre `proxy` y `db` se comprobó desde el contenedor.

## Configuración local

Se creó un `.env` local con una clave generada para la prueba. `git check-ignore .env` confirmó que está ignorado; el archivo y la clave no forman parte de esta evidencia ni se agregaron al repositorio.
