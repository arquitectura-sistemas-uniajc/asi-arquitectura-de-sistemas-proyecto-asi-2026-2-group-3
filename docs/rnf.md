# Requisitos no funcionales

Estos requisitos se derivan de [docs/contexto.md](contexto.md). Describen objetivos y criterios de aceptación; no implican que la implementación o las pruebas ya estén terminadas.

| ID | Atributo | Requisito y criterio de aceptación | Estado |
|---|---|---|---|
| RNF-01 | Rendimiento y concurrencia | Durante la liquidación de 200 empleados, ejecutar 200 consultas concurrentes de horas. Registrar errores y latencias; las consultas deben seguir respondiendo. Acordar un umbral de latencia antes de declarar el requisito aprobado. | Pendiente de implementar y medir |
| RNF-02 | Recuperabilidad e idempotencia | Si un lote falla y se reintenta para el mismo periodo, conservar los pagos completados, continuar los pendientes y no duplicar pagos. Verificarlo con una prueba de fallo y reintento. | Snapshot de horas idempotente por periodo implementado; recuperación y pagos pendientes |
| RNF-03 | Integridad transaccional | Cada empleado procesado debe quedar en un estado consistente: el pago y su estado de procesamiento se confirman juntos o se revierten juntos. | La preparación del snapshot es transaccional; pagos aún no implementados |
| RNF-04 | Auditabilidad | Cada corrección de asistencia debe conservar actor, fecha/hora del servidor, valor anterior, valor nuevo y justificación. Verificar que la bitácora no se sobrescriba al corregir un registro. | Pendiente de implementar y probar |
| RNF-05 | Aislamiento de red | En el despliegue actual, solo el proxy publica un puerto al host; API y PostgreSQL deben permanecer accesibles únicamente por sus redes internas. Probar acceso por el proxy y rechazo de conexiones directas a API y base de datos. | Configurado; falta prueba de ejecución |
| RNF-06 | Protección de configuración | Las credenciales reales se configuran localmente en `.env`; el archivo no se versiona. `.env.example` contiene solo valores de ejemplo. | Configurado; verificar en cada entrega |

## Criterios para cerrar una prueba

Una evidencia debe incluir el escenario, la configuración usada, el resultado observado y la fecha. No se debe marcar un requisito como cumplido basándose solo en el diseño o en el diagrama. La lista de capturas y mediciones está en [docs/evidencias/README.md](evidencias/README.md).
