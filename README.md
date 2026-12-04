# NóminaU · Sistema de Nómina y Control de Asistencia

**Asignatura:** Arquitectura de Sistemas · UNIAJC  
**Grupo:** 12 / Repositorio Grupo 3 (`NóminaU`)  
**Lema:** *Liquidar la nómina sin frenar el registro de asistencia del día.*

---

## ¿Qué es el proyecto?

**NóminaU** es un sistema web diseñado para una organización de **200 empleados** que registra asistencia diaria y liquida la nómina cada quincena. Su reto arquitectónico principal es procesar un **lote pesado** (el cierre quincenal de 200 empleados con todos sus registros) sin bloquear ni degradar las consultas ni el registro diario de asistencia, garantizando **exactitud**, **idempotencia** (reanudación sin duplicar pagos ante fallos) y **auditabilidad inmutable**.

> **Estado actual:** La aplicación corre en Docker Compose (local y AWS `us-east-2`) con aislamiento de red verificado, registro transaccional de asistencias y snapshot idempotente por periodo (`POST /api/liquidaciones`). El worker de pagos, la tabla `auditoria_asistencia` y las integraciones externas (correo SMTP / banco) están diseñados en los ADRs para la siguiente iteración (ver [docs/rnf.md](docs/rnf.md)).

---

## Integrantes del Equipo

| Nombre | Usuario de GitHub / Correo | Rol en el equipo |
|---|---|---|
| **Andrés Caicedo** | `aandrescaicedo` (`aandrescaicedo@estudiante.uniajc.edu.co`) | Arquitectura, despliegue AWS y documentación |
| **Santiago Orozco** | `santiagooruiz` | Desarrollo API, liquidaciones idempotentes y validación |
| *[Integrante 3]* | *[usuario-github]* | *[Pruebas / Revisión PR]* |

---

## Documentación del Hito 1 (Contrato de Arquitectura y Despliegue)

| # | Entregable | Enlace | Contenido |
|---|---|---|---|
| 0 | Contexto y problema | [docs/contexto.md](docs/contexto.md) | Problema de 200 empleados, actores, impacto de caídas y respuestas a las 3 preguntas clave del reto. |
| 1 | Requerimientos No Funcionales | [docs/rnf.md](docs/rnf.md) | 8 RNF con atributo, métrica, umbral numérico, condición de carga y verificación (incluye **RTO/RPO** y **Costo ≤ \$1.00 USD/mes**). |
| 2 | Diagramas C4 (Niveles 1, 2 y 3) y Despliegue (draw.io) | [docs/arquitectura/readme.md](docs/arquitectura/readme.md) | Todos en draw.io (`.drawio` + `.png` con copia editable): [C1 Contexto](docs/arquitectura/c1-contexto.png) ([.drawio](docs/arquitectura/c1-contexto.drawio)), [C2 Contenedores](docs/arquitectura/c2-contenedores.png) ([.drawio](docs/arquitectura/c2-contenedores.drawio)), [C3 Componentes](docs/arquitectura/c3-componentes.png) ([.drawio](docs/arquitectura/c3-componentes.drawio)) y [Despliegue](docs/arquitectura/despliegue.png) ([.drawio](docs/arquitectura/despliegue.drawio)). |
| 3 | Plan de Red y Aislamiento | [docs/arquitectura/red.md](docs/arquitectura/red.md) · [red.png](docs/arquitectura/red.png) · [red.drawio](docs/arquitectura/red.drawio) | VPC `vpc-0b7ec1c0d3373e364` (`us-east-2`), subredes pública/privada, tablas de rutas, `sg-0e900249bbacedbb0`, redes Docker y doble barrera sin camino a PostgreSQL desde Internet. |
| 4 | Registros de Decisión (ADR) | [docs/adr/README.md](docs/adr/README.md) | 4 ADRs completos con alternativas descartadas, RNF y evento de reversión: [ADR-0001](docs/adr/0001-proxy-unico-y-redes-segmentadas.md), [ADR-0002 (Reto)](docs/adr/0002-aislamiento-lecturas-liquidacion.md), [ADR-0003](docs/adr/0003-despliegue-ec2-docker-compose-costo.md) y [ADR-0004](docs/adr/0004-bitacora-inmutable-auditoria-asistencia.md). |
| 5 | Evidencia de Despliegue en AWS | [docs/despliegue.md](docs/despliegue.md) | Despliegue real en `us-east-2`, instancia **detenida (`stopped`)**, capturas separadas (`resource-map.png`, `compose-ps.png`, `prueba-health.png`, `prueba-3000.png`, `prueba-5432.png`, `stopped.png`) y costo real (`$0.00 USD`). |
| 6 | Evidencias (Capturas 1 a 6 + SG) | [evidencias/README.md](evidencias/README.md) · [docs/evidencias/README.md](docs/evidencias/README.md) | Capturas de ejecución local, 6 pruebas de aislamiento local, Resource Map VPC, app en EC2, aislamiento AWS, recursos en cero, tabla SG y línea base de carga. |

---

## Ejecutar Localmente

Requiere Docker Desktop con el motor Linux disponible y Docker Compose.

```powershell
Copy-Item .env.example .env
```

Edita `.env` y cambia `DB_PASSWORD` por una clave local (el `.env` nunca se sube; está en `.gitignore`). Después, desde la raíz del repositorio:

```powershell
docker compose up -d --build
docker compose ps
Invoke-RestMethod http://localhost:8080/api/health
```

La respuesta de salud debe indicar `estado: ok`. La aplicación queda disponible en `http://localhost:8080`. Para detenerla conservando el volumen de datos:

```powershell
docker compose down
```

Si ya existía un volumen antes de agregar la migración de liquidaciones, aplícala una vez con:

```powershell
docker compose exec -T db psql -U app -d nominau -f /docker-entrypoint-initdb.d/002_liquidaciones_idempotentes.sql
```

---

## API Disponible

| Método | Ruta | Uso |
|---|---|---|
| `GET` | `/api/health` | Estado de la API y conexión a PostgreSQL |
| `GET` | `/api/info` | Textos y configuración del dominio |
| `GET` | `/api/items` | Empleados y horas registradas |
| `GET` | `/api/resumen` | Totales de empleados, horas y registros |
| `GET` | `/api/registros` | Registros recientes de asistencia |
| `POST` | `/api/registros` | Registrar una asistencia dentro de transacción ACID |
| `POST` | `/api/liquidaciones` | Preparar o recuperar el snapshot idempotente de horas de un periodo (`YYYY-MM-DD`) |

---

## Estructura del Repositorio

- `src/web/`: interfaz web estática (HTML5, CSS3, Vanilla JS).
- `src/api/`: API Node.js 24 + Express 5, `liquidaciones.js` y pruebas unitarias.
- `src/db/`: `init.sql` y migración `001_liquidaciones_idempotentes.sql`.
- `infra/nginx/`: proxy inverso Nginx (único puerto publicado).
- `infra/nube/`: `user-data.sh` para aprovisionamiento automático de Docker en EC2.
- `docs/`: contexto, 8 RNF, arquitectura C4 + plan de red, 4 ADRs, despliegue en AWS y pruebas de línea base.
- `evidencias/`: Capturas 1 a 6 verificadas (local y AWS) + tabla de reglas del Security Group.
