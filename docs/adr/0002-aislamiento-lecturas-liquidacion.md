# ADR-0002: Separación de carga del corte quincenal e idempotencia transaccional (Reto Principal)

- **Estado:** Aceptado (snapshot idempotente por periodo implementado en `src/api/src/liquidaciones.js`; worker por micro-lotes y pagos planificados para siguiente iteración)
- **Fecha:** 2026-12-01
- **Autores:** Equipo NóminaU (Andrés Caicedo, Santiago Orozco · UNIAJC)
- **RNF impactados:** [RNF-01](../rnf.md) (`p95 < 300 ms` en lecturas durante corte), [RNF-02](../rnf.md) (`p95 < 400 ms` en escrituras de asistencia), [RNF-03](../rnf.md) (`0` pagos duplicados ante fallo a mitad de lote), [RNF-04](../rnf.md) (Disponibilidad)

---

## Contexto

El reto arquitectónico central de **NóminaU** es ser el único proyecto del semestre con un **proceso por lotes pesado** que convive con tráfico transaccional diario:

1. Cada quincena, el **Contador** dispara la liquidación de **200 empleados** consolidando todos sus registros de asistencia del periodo.
2. Mientras corre ese lote, los **200 empleados** y el **Jefe de personal** siguen consultando horas (`GET /api/items`, `GET /api/resumen`, `GET /api/registros`) y registrando asistencia diaria (`POST /api/registros`).
3. Si el proceso falla a la mitad (por ejemplo, en el empleado 100 de 200), debe poder reejecutarse de forma segura **sin duplicar pagos**.

Ejecutar todo el cálculo en una única petición HTTP síncrona y una transacción SQL monolítica agotaría el timeout de Nginx (`proxy_read_timeout 15s`), saturaría el pool `pg.Pool`, degradaría la latencia `p95` por encima de `300 ms` y arriesgaría duplicación o pérdida de avance ante fallos.

## Decisión

Adoptamos una arquitectura de **desacoplamiento entre carga transaccional (OLTP) y carga por lotes (Batch)** combinada con **snapshot idempotente y procesamiento por micro-lotes**:

1. **Snapshot idempotente por periodo (ya implementado en `src/api/src/liquidaciones.js` y `src/db/migrations/001_liquidaciones_idempotentes.sql`):**
   - `POST /api/liquidaciones` prepara o recupera un snapshot inmutable de horas para el rango `(desde, hasta)` dentro de una transacción ACID con restricción de unicidad por periodo. Repetir la solicitud para el mismo periodo devuelve el lote existente sin recalcular ni duplicar.
2. **Desacoplamiento asíncrono por micro-lotes para cálculo y dispersión de pagos:**
   - Un **Worker de Liquidación Quincenal** separado procesa el lote en segundo plano con un **pool de conexiones propio y acotado** (ej. máx. 2 conexiones), dejando el resto del pool libre para las lecturas y escrituras diarias de la API.
   - Las consultas diarias operan sin bloqueos globales aprovechando **MVCC** de PostgreSQL (evolucionable hacia **Read Replica / caché Redis** si las mediciones con k6 superan el umbral).
3. **Reanudación segura por empleado ante fallo parcial:**
   - Cada empleado procesado mantiene estado explícito (`PENDIENTE`, `COMPLETADO`, `FALLIDO`) y clave única `idempotency_key` (`NOM-<PERIODO>-EMP-<ID>`) con restricción `UNIQUE (periodo_id, empleado_id)`.
   - Ante un fallo en el empleado #100, PostgreSQL revierte únicamente esa transacción; al reejecutar, el worker omite los 99 ya `COMPLETADO` y retoma desde el #100 sin duplicar pagos.

## Alternativas descartadas

### Alternativa 1: Ejecutar toda la liquidación de los 200 empleados síncronamente en un único endpoint HTTP y una sola transacción SQL
- **Pros:** Código mínimo en un solo handler de `src/api/src/index.js`.
- **Contras:** Retiene conexiones del pool y bloqueos durante toda la corrida, dispara `504 Gateway Timeout` en Nginx (15 s), degrada consultas concurrentes por encima de `300 ms` y obliga a revertir los 99 empleados previos si falla el #100.
- **Motivo de descarte:** Incumple directamente [RNF-01](../rnf.md), [RNF-02](../rnf.md) y [RNF-03](../rnf.md).

### Alternativa 2: Introducir Apache Kafka + microservicios separados + base de datos analítica dedicada (ClickHouse/Redshift) en el Hito 1
- **Pros:** Escalabilidad masiva para decenas de miles de empleados.
- **Contras:** Imposible de correr en una instancia `t3.micro` (1 GiB RAM) y dispara el costo muy por encima de `$1.00 USD/mes`.
- **Motivo de descarte:** Sobreingeniería para 200 empleados e incumplimiento severo de [RNF-08](../rnf.md) (Costo).

## Consecuencias

- **Positivas:**
  - Las consultas (`p95 < 300 ms`) y escrituras de asistencia (`p95 < 400 ms`) permanecen aisladas del procesamiento pesado.
  - La preparación del snapshot ya es idempotente y cuenta con pruebas automatizadas (`src/api/test/liquidaciones.test.js`); el diseño extiende esa misma garantía hasta el pago individual con `0` duplicados.
- **Negativas / Trade-offs:**
  - El Contador debe consultar el estado de avance del lote (`COMPLETADO / 200`) de forma asíncrona en lugar de recibir el resultado completo en una sola respuesta HTTP.
  - Requiere completar el worker de pagos y la prueba concurrente bajo carga con k6 en la siguiente iteración (ver línea base actual en [carga-local-linea-base.md](../evidencias/carga-local-linea-base.md)).

## Evento de reversión

Esta decisión se revisará y reemplazará por un nuevo ADR cuando:
1. La organización supere los **2.000 empleados** o la latencia `p95` de consultas durante el corte supere `300 ms` en pruebas con k6, promoviendo una **Read Replica de PostgreSQL** y/o **caché Redis** (CQRS físico) más cola administrada (Amazon SQS).
2. El negocio cambie de corte quincenal por lotes a liquidación continua por evento en tiempo real.
