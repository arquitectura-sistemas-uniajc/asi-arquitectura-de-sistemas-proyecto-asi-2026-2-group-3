## 1. ¿Qué duele hoy? (Contexto y Problema)
El dolor principal es que el cálculo de nómina quincenal para 200 empleados es un proceso pesado que debe ser exacto. Un error afecta directamente el salario de una persona real. Además, el corte de nómina genera un reto arquitectónico crítico: procesa a todos los empleados con todos sus registros por lotes y, mientras corre este proceso pesado, los empleados siguen entrando a consultar sus horas. Si no se separa la carga transaccional de la analítica, el sistema puede bloquearse o ralentizarse.

## 2. ¿Quién sufre ese dolor? (Usuarios Afectados)
Principalmente los **empleados** (quienes sufren las consecuencias de errores en sus salarios o la imposibilidad de consultar sus horas y desprendibles durante el corte). También lo sufre el **contador** y el **jefe de personal**, quienes deben garantizar que el proceso de liquidación sea exacto y que los desprendibles se generen y envíen correctamente por correo.

## 3. ¿Qué pasa si el sistema se cae una hora? (Disponibilidad)
El impacto depende totalmente del momento de la caída. Si el sistema se cae una hora durante un día normal, el impacto es moderado: los empleados no podrán registrar su entrada/salida ni consultar sus horas. Sin embargo, si el sistema se cae o el proceso falla a la mitad durante el cierre quincenal (liquidación), el impacto es altísimo: se retrasa el pago del salario de 200 personas reales. Esto obliga a que el sistema sea capaz de retomar la liquidación desde donde falló sin duplicar los pagos.


## Actores del Sistema (Usuarios)
El sistema interactúa con tres usuarios principales:
*   **Empleados:** Registran su entrada y salida diariamente, y consultan las horas trabajadas en el periodo histórico. Ellos generan la carga transaccional constante.
*   **Jefe de personal:** Administra al personal, valida novedades y gestiona registros de asistencia.
*   **Contador:** Ejecuta el proceso pesado (la liquidación de nómina quincenal) y consulta el histórico de los cálculos.

---

### 1. ¿El corte de nómina bloquea la consulta de los empleados? Demuéstrenlo bajo carga.
**Requisito:** La liquidación no debe bloquear las consultas de horas. Mientras corre el proceso por lotes de 200 empleados, estos deben poder seguir consultando sus registros.

*   **Alternativas por evaluar:** Segregación de responsabilidades (CQRS), réplicas de lectura o procesamiento asíncrono con *workers*. La alternativa final queda pendiente de una decisión de arquitectura y de mediciones.
*   **Demostración:** Ejecutar una prueba de carga con el lote de liquidación y 200 consultas concurrentes de horas. Registrar latencias y errores; el umbral de aceptación debe acordarse antes de aprobar el requisito.

### 2. Si el proceso falla a la mitad, ¿qué pasa? ¿Se puede volver a ejecutar sin duplicar pagos?
**Requisito:** El cálculo debe ser exacto y el proceso debe poder reanudarse de forma segura. Se debe poder volver a ejecutar un periodo sin duplicar pagos.

*   **Avance del prototipo:** Se puede preparar una sola vez un snapshot de horas por periodo; repetir la solicitud devuelve el mismo lote y no recalcula sus horas. Este avance no calcula ni registra pagos.
*   **Pendiente:** Definir una clave de idempotencia por pago y empleado, y un estado persistente por cada empleado procesado. La transacción de cada pago debe permitir reintentar el trabajo pendiente sin duplicar lo ya confirmado.
*   **Demostración pendiente:** Forzar un fallo a mitad de un lote de pagos, reejecutar el mismo periodo y verificar que los empleados completados no reciban pagos duplicados.

### 3. ¿Cómo auditan quién modificó un registro de asistencia y cuándo?
**Requisito:** Dado que la liquidación depende de la exactitud del cálculo de horas, cualquier alteración en la asistencia (por ejemplo, correcciones manuales del jefe de personal) debe ser trazable.

*   **Mecanismo por diseñar:** Registrar cada corrección en una bitácora que no sobrescriba el historial. Cada evento debe capturar:
    *   **Quién:** El ID del actor que hizo el cambio.
    *   **Cuándo:** Marca de tiempo exacta (Timestamp) provista por el servidor de base de datos.
    *   **Qué:** El valor anterior (antes de la modificación) y el valor nuevo.
    *   **Por qué:** Un campo de justificación obligatoria para la novedad.