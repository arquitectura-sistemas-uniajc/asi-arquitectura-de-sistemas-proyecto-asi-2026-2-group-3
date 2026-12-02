# Architecture Decision Records (ADR) · NóminaU

Desde la entrega del Hito 1, cualquier cambio de arquitectura se registra con un ADR nuevo que reemplaza al anterior (`Reemplazado por ADR-XXXX`). Todos los ADRs incluyen contexto, decisión, **alternativas descartadas explícitas**, **RNF impactados**, consecuencias y **evento de reversión**.

| ID | Decisión | Estado | RNF Impactados | Relación con el Proyecto |
|---|---|---|---|---|
| [ADR-0001](0001-proxy-unico-y-redes-segmentadas.md) | Proxy único Nginx y segmentación de red en tres capas con doble barrera | Aceptado e implementado | RNF-04, RNF-06 | Aislamiento verificado en local y AWS (`sg-nominau-web` + redes `internal: true`). |
| [ADR-0002](0002-aislamiento-lecturas-liquidacion.md) | **Separación de carga del corte quincenal e idempotencia transaccional** *(ADR del reto)* | Aceptado (snapshot implementado) | RNF-01, RNF-02, RNF-03, RNF-04 | **Reto arquitectónico principal:** liquidar 200 empleados sin frenar consultas/asistencia y reanudar sin duplicar pagos. |
| [ADR-0003](0003-despliegue-ec2-docker-compose-costo.md) | Despliegue en EC2 `t3.micro` con Docker Compose en `us-east-2` y política FinOps | Aceptado e implementado | RNF-04, RNF-05, RNF-08 | Cumplimiento de costo (`≤ $1.00 USD/mes`), RTO/RPO y paridad local ↔ AWS. |
| [ADR-0004](0004-bitacora-inmutable-auditoria-asistencia.md) | Bitácora inmutable (*Audit Trail*) para trazabilidad de modificaciones de asistencia | Aceptado (en diseño SQL) | RNF-03, RNF-07 | Respuesta a auditoría laboral: quién, cuándo, qué cambió y por qué. |
