# Arquitectura · NóminaU

Índice de diagramas y documentación de arquitectura del Hito 1. **Todos los diagramas están hechos en draw.io (`.drawio` + `.png` con copia editable incrustada)**, con tecnología en cada caja y qué viaja + protocolo en cada flecha.

| Artefacto | Archivo fuente draw.io | Imagen PNG | Descripción |
|---|---|---|---|
| **C4 Nivel 1 · Contexto** | [c1-contexto.drawio](c1-contexto.drawio) | [c1-contexto.png](c1-contexto.png) | Actores (Empleado, Jefe de personal, Contador), sistema NóminaU y sistemas externos (Correo SMTP y Banco). Sin base de datos interna como externo. |
| **C4 Nivel 2 · Contenedores** | [c2-contenedores.drawio](c2-contenedores.drawio) | [c2-contenedores.png](c2-contenedores.png) | Contenedores de software (SPA Web, Nginx, API REST, Worker de Liquidación Quincenal y PostgreSQL 17). **Sin caja Docker** (Docker va en despliegue). |
| **C4 Nivel 3 · Componentes** | [c3-componentes.drawio](c3-componentes.drawio) | [c3-componentes.png](c3-componentes.png) | Interior del contenedor API REST (`src/api/src/`): enrutador Express 5, controladores de salud, consultas y escritura ACID, servicio de liquidación idempotente (`liquidaciones.js`) y auditoría, `dominio.json` y `pg.Pool`. |
| **Arquitectura de Despliegue** | [despliegue.drawio](despliegue.drawio) | [despliegue.png](despliegue.png) | Despliegue real en AWS `us-east-2`: VPC `nominau-vpc`, subredes pública/privada, EC2 `nominau-web (t3.micro)`, Docker Engine, contenedores `proxy`, `api`, `db`, puertos y volumen EBS `datos`. |
| **Plan de Red y Aislamiento** | [red.drawio](red.drawio) · [red.md](red.md) | [red.png](red.png) | VPC `vpc-0b7ec1c0d3373e364` (`us-east-2`), subredes, tablas de rutas, `sg-0e900249bbacedbb0`, redes Docker (`publica`, `aplicacion`, `datos`) y una regla justificada por cada comunicación. Coincide con AWS. |
