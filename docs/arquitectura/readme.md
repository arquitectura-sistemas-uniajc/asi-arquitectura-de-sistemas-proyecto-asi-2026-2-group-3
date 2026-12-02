# Arquitectura

## Diagramas

- [C4 nivel 1: contexto](C4_nivel1_contexto.md): actores y servicios externos del contexto objetivo. Las integraciones con correo y banco son objetivos, no funciones implementadas en el prototipo.
- [C4 nivel 2: contenedores](c2-contenedores.md): topología que existe en el repositorio: Nginx, API Node.js y PostgreSQL.

El diagrama de contexto existente incluye una base de datos como sistema externo; debe interpretarse junto con el diagrama de contenedores, donde PostgreSQL forma parte de la solución. La imagen `C4 Nivel1 contexto.png` es una exportación existente y debe regenerarse cuando se revise el diagrama fuente.

## Alcance actual y pendiente

El despliegue actual usa Docker Compose, con Nginx como único servicio publicado y redes internas separadas para aplicación y datos. El prototipo no contiene todavía workers de liquidación, réplicas de lectura, caché ni integraciones con correo o banco.

La estrategia para procesar la liquidación sin degradar las consultas está pendiente de decisión. Las alternativas están descritas en el [ADR-0002](../adr/0002-aislamiento-lecturas-liquidacion.md).
