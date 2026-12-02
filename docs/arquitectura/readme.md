# Arquitectura · NóminaU

Índice de diagramas y documentación de arquitectura del Hito 1. Cada diagrama incluye su **archivo fuente editable (`.mmd`)** y su **imagen renderizada (`.png`)**, con tecnología en cada caja y protocolo en cada flecha.

| Artefacto | Archivo fuente | Imagen PNG | Descripción |
|---|---|---|---|
| **C4 Nivel 1 · Contexto** | [c1-contexto.mmd](c1-contexto.mmd) *(reemplaza borrador inicial [C4_nivel1_contexto.md](C4_nivel1_contexto.md))* | [c1-contexto.png](c1-contexto.png) | Actores (Empleado, Jefe de personal, Contador), sistema NóminaU y sistemas externos (Correo SMTP y Banco). Corregido para no mostrar PostgreSQL como sistema externo y agregar protocolos. |
| **C4 Nivel 2 · Contenedores** | [c2-contenedores.mmd](c2-contenedores.mmd) · [c2-contenedores.md](c2-contenedores.md) | [c2-contenedores.png](c2-contenedores.png) | Contenedores de software (SPA Web, Nginx, API REST, Worker de Liquidación Quincenal y PostgreSQL 17) sin mezclar infraestructura Docker/EC2. |
| **C4 Nivel 3 · Componentes** | [c3-componentes.mmd](c3-componentes.mmd) | [c3-componentes.png](c3-componentes.png) | Interior del contenedor API REST (`src/api/src/`): enrutador Express 5, controladores de salud, consultas y escritura ACID, servicio de liquidación idempotente (`liquidaciones.js`) y auditoría, `dominio.json` y `pg.Pool`. |
| **Plan de Red y Aislamiento** | [red.md](red.md) · [red.mmd](red.mmd) | [red.png](red.png) | VPC `nominau-vpc` (`us-east-2`), subredes pública/privada, tablas de rutas, `sg-nominau-web`, redes Docker (`publica`, `aplicacion`, `datos`) y matriz de reglas justificadas con doble barrera. Coincide 100 % con lo desplegado en AWS. |
| **Arquitectura de Despliegue** | [../despliegue/arquitectura-despliegue.mmd](../despliegue/arquitectura-despliegue.mmd) | [../despliegue/arquitectura-despliegue.png](../despliegue/arquitectura-despliegue.png) | Despliegue físico/cloud real en AWS `us-east-2`: VPC, subredes, EC2 `t3.micro`, Docker Engine, contenedores `proxy`, `api`, `db` y volumen persistente `datos`. |

## Alcance actual vs. evolución

- **Implementado y verificado (local + AWS `us-east-2`):** Frontend SPA (`src/web`), Reverse Proxy Nginx (`infra/nginx`), API REST (`src/api`, incluyendo snapshot idempotente `POST /api/liquidaciones`), PostgreSQL 17 (`src/db`) y aislamiento en 3 redes Docker + Security Group AWS.
- **Evolución diseñada para Hito 2 (línea discontinua en C2/C3):** Worker asíncrono de dispersión de pagos ([ADR-0002](../adr/0002-aislamiento-lecturas-liquidacion.md)), bitácora inmutable `auditoria_asistencia` ([ADR-0004](../adr/0004-bitacora-inmutable-auditoria-asistencia.md)) e integraciones externas con Correo SMTP y Banco.
