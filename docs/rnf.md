# Requerimientos No Funcionales (RNF) · NóminaU

Este documento establece el contrato medible de atributos de calidad para **NóminaU** (nómina quincenal para 200 empleados y control de asistencia diario), derivado de [docs/contexto.md](contexto.md). Cada requerimiento define explícitamente su **atributo**, **métrica**, **umbral numérico**, **condición de carga** y **verificación**.

> **Nota sobre evolución:** Cualquier cambio a estos umbrales o a las decisiones técnicas que los sustentan se registra mediante un nuevo ADR en [docs/adr/](adr/README.md).

---

## Tabla Resumen de los 8 RNF

| ID | Atributo | Métrica | Umbral numérico | Condición de carga | Verificación | Estado actual |
|---|---|---|---|---|---|---|
| **RNF-01** | Rendimiento (Lectura durante corte) | Latencia percentil 95 (`p95`) de `GET /api/items`, `GET /api/resumen` y `GET /api/registros` | `p95 < 300 ms` y tasa de error `< 0.5 %` | 200 empleados consultando concurrentemente (20 req/s sostenidos por 5 min) **mientras corre el corte quincenal de nómina de los 200 empleados** | Prueba de carga con **k6** ejecutando lecturas concurrentes en paralelo al lote de liquidación; captura del reporte `http_req_duration (p95)` (ver línea base en [carga-local-linea-base.md](evidencias/carga-local-linea-base.md)). | Línea base local medida; prueba concurrente bajo corte planificada |
| **RNF-02** | Rendimiento (Escritura de asistencia) | Latencia percentil 95 (`p95`) de `POST /api/registros` | `p95 < 400 ms` y `100 %` de transacciones consistentes | Pico de ingreso/salida de jornada: 200 registros de asistencia en una ventana de 10 minutos (~20–50 req/min concurrentes, hasta 20 usuarios simultáneos) | Script de escritura en **k6** contra `POST /api/registros` + validación SQL de suma exacta de horas en `items.cantidad` vs. `SUM(registros.monto)`. | Transacción ACID implementada y validada en local y AWS |
| **RNF-03** | Confiabilidad e Idempotencia | Número de pagos o liquidaciones duplicadas por periodo quincenal | `0` duplicados (`100 %` de idempotencia) | Fallo abrupto inducido (`SIGKILL` / corte de BD) al procesar el empleado 100 de 200, seguido de reejecución completa de la liquidación del mismo periodo | Pruebas unitarias (`src/api/test/liquidaciones.test.js`) + prueba de fallo y reintento validando en SQL (`GROUP BY periodo, empleado_id HAVING COUNT(*) > 1` → `0` filas). | Snapshot idempotente por periodo (`POST /api/liquidaciones`) implementado; pagos por empleado pendientes |
| **RNF-04** | Disponibilidad | Porcentaje de tiempo operativo (`uptime`) y tiempo de autorecuperación de contenedor | `≥ 99.5 %` mensual en horario laboral (máx. `3.6 h/mes` fuera de cierre) y autorecuperación `< 30 s` | Operación diaria continua de 200 empleados (07:00–19:00) y ventana crítica de cierre quincenal (días 15 y 30, 08:00–18:00) | Monitoreo periódico de `GET /api/health` cada 15 s (`HEALTHCHECK` Docker + `restart: unless-stopped`) y prueba de fallo (`docker kill` en `api`) midiendo recuperación a `healthy`. | `HEALTHCHECK` y `restart: unless-stopped` activos y verificados en local y AWS |
| **RNF-05** | Recuperación ante Desastres (**RTO / RPO**) | **RTO** (Recovery Time Objective) y **RPO** (Recovery Point Objective) | `RTO ≤ 15 min` y `RPO ≤ 15 min` (`RPO = 0` para registros tras `COMMIT` en volumen persistente + respaldo pre-corte) | Falla total de la instancia EC2 o corrupción lógica durante un día de operación normal con hasta 200 empleados activos o previo al cierre quincenal | Simulacro cronometrado: respaldo lógico con `pg_dump`, recreación con `docker compose up -d` y restauración con `psql`/`pg_restore`, midiendo tiempo total (RTO) y pérdida máxima (RPO). | Volumen persistente `datos` configurado; simulacro cronometrado pendiente en Hito 2 |
| **RNF-06** | Seguridad y Aislamiento de Red | Puertos internos expuestos a Internet (`0.0.0.0/0`) y exposición de secretos (`.env`/`.pem`) | `0` puertos internos expuestos (`3000` y `5432` inaccesibles desde afuera); `0` credenciales versionadas en Git; `100 %` del tráfico web ingresa por `HTTP/80` (Nginx) y `SSH/22` solo desde IP `/32` del admin | Cualquier intento de acceso externo hacia la IP pública de EC2 o host local mientras el sistema atiende usuarios | Evidencias reales ejecutadas: 6 pruebas de aislamiento local ([Captura 2](../evidencias/captura2-aislamiento-local.png)) y 3 pruebas desde Internet contra EC2 ([Captura 5](../evidencias/captura5-aislamiento-aws.png)) + auditoría de `.gitignore`. | **Verificado en local y en AWS (`us-east-2`)** |
| **RNF-07** | Auditabilidad e Integridad | Porcentaje de modificaciones de asistencia con traza inmutable completa | `100 %` de eventos registrados con actor, timestamp UTC (`TIMESTAMPTZ`), valor previo/nuevo y justificación; `0` sobrescrituras destructivas | Operación diaria con correcciones manuales realizadas por el Jefe de personal sobre registros de los 200 empleados | Inspección de esquema SQL (permisos `INSERT`/`SELECT` sin `UPDATE`/`DELETE` sobre `auditoria_asistencia`) y prueba funcional consultando la traza completa tras una corrección. | Diseñado en [ADR-0004](adr/0004-bitacora-inmutable-auditoria-asistencia.md); pendiente implementación SQL |
| **RNF-08** | **Costo** de Operación en Nube (AWS) | Gasto mensual real facturado en AWS (`us-east-2`) | `≤ $1.00 USD/mes` durante el proyecto académico (tope arquitectónico `≤ $12.50 USD/mes` si corriera 24/7 bajo demanda) | Despliegue en 1 instancia `t3.micro` + 10 GiB `gp3` + 1 IPv4 pública en `us-east-2` sin NAT Gateway, encendida solo en sesiones de clase/pruebas (`≤ 20 h/mes`) y apagada/limpia el resto del tiempo | Revisión en **AWS Billing → Bills** y **Free Tier**, validando recursos activos en cero fuera de uso ([Captura 6](../evidencias/captura6-recursos-cero.png) y [docs/despliegue.md](despliegue.md)). | **Verificado en AWS (`us-east-2`): limpieza en cero ejecutada** |

---

## Trazabilidad con Decisiones Arquitectónicas (ADRs)

- **RNF-01, RNF-02, RNF-03:** [ADR-0002](adr/0002-aislamiento-lecturas-liquidacion.md) (separación de carga del corte quincenal e idempotencia transaccional).
- **RNF-04, RNF-05, RNF-08:** [ADR-0003](adr/0003-despliegue-ec2-docker-compose-costo.md) (despliegue en EC2 `t3.micro` + Docker Compose en `us-east-2`, volumen EBS y política FinOps).
- **RNF-06:** [ADR-0001](adr/0001-proxy-unico-y-redes-segmentadas.md) y [Plan de Red](arquitectura/red.md) (doble barrera Security Group + redes Docker `internal: true`).
- **RNF-07:** [ADR-0004](adr/0004-bitacora-inmutable-auditoria-asistencia.md) (bitácora inmutable `auditoria_asistencia`).

---

## Criterios para Cerrar una Prueba

Una evidencia se marca como verificada únicamente cuando incluye escenario, configuración real usada, resultado observado y fecha (ver [evidencias/README.md](../evidencias/README.md) y [docs/evidencias/README.md](evidencias/README.md)). No se marca un requisito como cumplido basándose solo en el diseño.
