# ADR-0001: proxy único y redes segmentadas

- **Estado:** Implementada en el prototipo; ratificación del equipo pendiente
- **Fecha:** 2026-12-01

## Contexto

El prototipo debe exponer la interfaz sin publicar directamente la API ni PostgreSQL. El archivo `docker-compose.yml` define tres redes: `publica`, `aplicacion` y `datos`.

## Decisión

El prototipo usa Nginx como único servicio con un puerto publicado. Nginx sirve los archivos estáticos y reenvía `/api/` a la API. La API y PostgreSQL permanecen sin `ports`; la API se conecta a PostgreSQL por la red interna de datos. El equipo debe ratificar esta línea base.

## Consecuencias

- El navegador tiene un único punto de entrada.
- La API y la base de datos no aceptan conexiones directas desde el host a través de puertos publicados por Compose.
- La separación de redes reduce el alcance de comunicación entre contenedores.
- Esta topología no demuestra por sí sola el aislamiento en ejecución; se requiere probar la conectividad y guardar evidencia.
- La decisión describe el prototipo actual y no acredita una configuración de producción o alta disponibilidad.
