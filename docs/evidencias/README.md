# Evidencias pendientes

Este directorio contiene la lista de evidencias que se deben capturar durante las pruebas. No se agregan capturas de ejemplo como si fueran resultados reales.

| ID | Evidencia | Criterio |
|---|---|---|
| E-01 | Aplicación local y `/api/health` | Frontend accesible por Nginx y API saludable. Ver [validación local](validacion-local.md). |
| E-02 | Aislamiento de red local | La ruta por proxy funciona; API y PostgreSQL no publican puertos, y Nginx no puede resolver el servicio `db`. Ver [validación local](validacion-local.md). El puerto 5432 del host ya lo ocupa otro proceso local, por lo que no se usa como prueba de exposición del contenedor. |
| E-03 | Prueba de carga | Línea base local de 200 consultas capturada en [carga local](carga-local-linea-base.md). Pendiente repetir durante un lote real y acordar un umbral de aceptación. |
| E-04 | Idempotencia y recuperación | La prueba automatizada y la validación concurrente verifican que repetir el periodo reutiliza el snapshot; cuando se implemente el pago, añadir prueba de fallo parcial y demostrar que no se duplican pagos. Ver [validación local](validacion-local.md). |
| E-05 | Auditoría de asistencia | Mostrar actor, fecha/hora, valor anterior, valor nuevo y justificación de una corrección |

Cada evidencia debe incluir el escenario, la fecha, los comandos o configuración usados y el resultado observado. No incluir archivos `.env`, claves privadas ni credenciales.
