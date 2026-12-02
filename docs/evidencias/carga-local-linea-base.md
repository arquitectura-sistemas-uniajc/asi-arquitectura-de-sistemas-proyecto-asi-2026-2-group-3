# Línea base local de consultas concurrentes

- **Fecha:** 2026-12-01 (hora local UTC-05)
- **Entorno:** Windows, Docker Desktop, API Node.js y PostgreSQL locales
- **Base:** `main`, merge del PR #5 (`f193908`)
- **Objetivo:** medir lecturas concurrentes del prototipo; no es una prueba de liquidación.

## Escenario

Se enviaron 10 solicitudes secuenciales de calentamiento y luego 200 solicitudes simultáneas de solo lectura a `GET /api/items`, pasando por Nginx en `http://localhost:8080`. Cada solicitud tuvo un límite de espera de 15 segundos. El endpoint devolvió los cuatro empleados de ejemplo durante la validación previa.

| Métrica | Resultado |
|---|---:|
| Solicitudes | 200 |
| Concurrencia solicitada | 200 |
| Errores HTTP/transporte | 0 |
| Latencia mínima | 309.45 ms |
| Latencia p50 | 770.20 ms |
| Latencia p95 | 1018.47 ms |
| Latencia máxima | 1040.83 ms |
| Duración total | 1113.18 ms |
| Throughput calculado | 179.67 solicitudes/s |

La latencia se mide de extremo a extremo desde el cliente Node.js e incluye HTTP, Nginx, API, PostgreSQL y el entorno local. Los percentiles usan el método de rango más cercano (`ceil(p * n)`).

## Alcance y limitaciones

- Es una única ejecución en una máquina local; no caracteriza producción ni permite comparar instancias.
- No había un lote de liquidación ejecutándose en paralelo. El cálculo monetario y el procesamiento por lotes todavía no existen.
- No se definió un umbral de latencia aceptable, así que estos resultados son descriptivos y no significan que RNF-01 esté aprobado.
- Para cerrar RNF-01, repetir la prueba mientras corre el lote real, guardar la configuración y acordar el umbral antes de evaluar el resultado.
