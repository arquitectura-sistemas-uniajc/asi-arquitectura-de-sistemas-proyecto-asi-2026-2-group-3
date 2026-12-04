# ADR-0004: Bitácora inmutable (Audit Trail) para trazabilidad de modificaciones de asistencia

- **Estado:** Aceptado
- **Fecha:** 2026-11-24
- **Autores:** Equipo NóminaU (Grupo 12 · Arquitectura de Sistemas UNIAJC)
- **RNF impactados:** [RNF-07](../rnf.md) (Auditabilidad 100 % inmutable), [RNF-03](../rnf.md) (Exactitud e integridad salarial)

---

## Contexto

El salario quincenal de cada uno de los 200 empleados depende directamente de las horas acumuladas en los registros de asistencia. En la práctica diaria, el **Jefe de personal** debe corregir novedades (olvidos de marcación, incapacidades, horas extras autorizadas).

Una de las preguntas clave de arquitectura del proyecto es: **«¿Cómo auditan quién modificó un registro de asistencia y cuándo?»**. Si las correcciones se realizaran mediante un `UPDATE` destructivo directo sobre la tabla `registros` (o sobrescribiendo `items.cantidad` sin historial), se perdería el valor original y resultaría imposible demostrar ante un reclamo laboral o una auditoría contable quién alteró el registro, en qué instante y con qué justificación.

## Decisión

Implementar el patrón **Bitácora de Auditoría Inmutable (*Append-Only Audit Trail*)** directamente en PostgreSQL 17:

1. **Prohibición de modificaciones destructivas:** Los registros de asistencia ya confirmados no se borran ni se sobrescriben silenciosamente. Toda corrección o novedad del Jefe de personal se registra como un evento atómico dentro de la misma transacción ACID que actualiza las horas del empleado.
2. **Tabla dedicada `auditoria_asistencia`:**
   - Campos obligatorios: `id`, `registro_id`, `item_id` (empleado), `actor` (**quién** realizó el cambio), `rol_actor`, `ocurrido_en TIMESTAMPTZ NOT NULL DEFAULT now()` (**cuándo**, asignado por el servidor de BD y nunca confiado al cliente), `horas_anteriores`, `horas_nuevas` (**qué** cambió) y `justificacion TEXT NOT NULL` (**por qué**).
3. **Inmutabilidad reforzada en base de datos:** El rol de aplicación (`app`) solo posee privilegios `INSERT` y `SELECT` sobre `auditoria_asistencia` (sin `UPDATE` ni `DELETE`), respaldado por un trigger/regla que rechaza cualquier intento de alteración histórica.

## Alternativas descartadas

### Alternativa 1: Registrar las modificaciones únicamente en archivos de logs de texto de Node.js (`console.log`)
- **Pros:** Cero cambios en el esquema SQL y esfuerzo mínimo de desarrollo.
- **Contras:** Los logs de contenedor son efímeros (se pierden al recrear el contenedor si no hay agregador externo), no son transaccionales (puede fallar el log aunque la BD haga `COMMIT`, o viceversa) y no permiten consultas estructuradas rápidas por empleado o quincena para el Contador.
- **Motivo de descarte:** No garantiza integridad atómica ni retención confiable exigida por [RNF-07](../rnf.md).

### Alternativa 2: Event Sourcing completo para todo el sistema NóminaU
- **Pros:** Historial absoluto de todo el estado del sistema reconstruible desde cero.
- **Contras:** Incrementa drásticamente la complejidad de consultas simples (`GET /api/items`, `GET /api/resumen`), requiere proyecciones y snapshots, y exige una curva de implementación desproporcionada para el alcance del proyecto base.
- **Motivo de descarte:** Complejidad innecesaria frente a una tabla de auditoría inmutable transaccional en PostgreSQL que resuelve el 100 % del requerimiento con bajo costo.

## Consecuencias

- **Positivas:**
  - Trazabilidad legal y contable del 100 % de las alteraciones de asistencia (quién, cuándo, qué y por qué) dentro de la misma transacción ACID.
  - Consultable directamente por el Contador y el Jefe de personal mediante SQL o un endpoint dedicado (`GET /api/auditoria`).
- **Negativas / Trade-offs:**
  - Ligero crecimiento adicional de almacenamiento en PostgreSQL (estimado en < 5 MB/año para 200 empleados, despreciable frente a los 10 GiB de EBS `gp3`).
  - Las operaciones de corrección requieren capturar obligatoriamente el campo `justificacion` desde la interfaz de usuario.

## Evento de reversión

Esta decisión se revisará y reemplazará por un nuevo ADR cuando ocurra cualquiera de las siguientes condiciones:
1. Requisitos regulatorios externos exijan **almacenamiento WORM (Write-Once-Read-Many)** fuera del motor transaccional (por ejemplo, exportación periódica firmada criptográficamente a **Amazon S3 con Object Lock**).
2. El volumen histórico supere los millones de eventos anuales y requiera particionamiento por año/mes y archivado en almacenamiento frío.
