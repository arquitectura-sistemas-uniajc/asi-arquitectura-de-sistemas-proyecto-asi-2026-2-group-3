# ADR-0002: aislamiento de lecturas durante la liquidación

- **Estado:** Propuesto; requiere decisión del equipo
- **Fecha:** 2026-12-01

## Contexto

El cierre quincenal procesa hasta 200 empleados mientras los empleados siguen consultando sus horas. El prototipo actual no implementa el proceso de liquidación ni una prueba de concurrencia.

## Alternativas por evaluar

1. Procesamiento asíncrono con workers y seguimiento persistente del estado de cada empleado.
2. CQRS o una réplica de lectura para separar las consultas de la carga de escritura.
3. Una combinación de las opciones anteriores, si las mediciones justifican la complejidad adicional.

## Propuesta

No seleccionar todavía una alternativa. Primero definir el umbral de latencia aceptable, medir una línea base y ejecutar una prueba con 200 consultas concurrentes mientras se procesa un lote. La decisión final debe quedar en un ADR aceptado y acompañarse de evidencia.

## Consecuencias

- No se afirma que el requisito de rendimiento esté implementado o aprobado.
- La decisión se mantiene abierta hasta contar con mediciones y una propuesta revisada por el equipo.
- La preparación del snapshot por periodo ya es idempotente. La idempotencia y recuperación de pagos deben tratarse como requisitos independientes, incluso si se elige procesamiento asíncrono.
