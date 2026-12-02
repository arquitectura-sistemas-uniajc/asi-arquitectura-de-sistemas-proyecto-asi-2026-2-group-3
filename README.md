# NóminaU

NóminaU es un proyecto académico de nómina y control de asistencia. El objetivo del diseño es permitir que los empleados consulten sus horas mientras se procesa el cierre quincenal de nómina, y que ese proceso pueda recuperarse sin duplicar pagos.

> **Estado:** el código registra asistencias y prepara un snapshot idempotente de horas por periodo. No calcula salarios, no ejecuta ni envía pagos y no implementa todavía la recuperación de pagos parciales, la auditoría de cambios ni las integraciones con bancos o correo. Los requisitos pendientes están en [docs/rnf.md](docs/rnf.md).

## Arquitectura actual

El navegador se conecta al único servicio publicado, Nginx. Nginx sirve los archivos del frontend y reenvía `/api/` a una API Node.js/Express. La API accede a PostgreSQL; ni la API ni la base de datos publican puertos al host. El diagrama de contenedores y las redes están descritos en [docs/arquitectura](docs/arquitectura/readme.md).

## Ejecutar localmente

Requiere Docker Desktop con el motor Linux disponible y Docker Compose.

```powershell
Copy-Item .env.example .env
```

Edita `.env` y cambia `DB_PASSWORD` por una clave local. Después, desde la raíz del repositorio:

```powershell
docker compose up -d --build
docker compose ps
Invoke-RestMethod http://localhost:8080/api/health
```

La respuesta de salud debe indicar `estado: ok`. La aplicación queda disponible en `http://localhost:8080`. Para detenerla:

```powershell
docker compose down
```

`docker compose down -v` también elimina el volumen con los datos locales de PostgreSQL.

En una base de datos que ya tenga un volumen creado antes de agregar la migración, el inicializador de PostgreSQL no la ejecuta automáticamente. Después de levantar el servicio `db`, aplícala una vez con:

```powershell
docker compose exec -T db psql -U app -d nominau -f /docker-entrypoint-initdb.d/002_liquidaciones_idempotentes.sql
```

## API disponible

| Método | Ruta | Uso |
|---|---|---|
| `GET` | `/api/health` | Estado de la API y conexión a PostgreSQL |
| `GET` | `/api/info` | Textos y configuración del dominio |
| `GET` | `/api/items` | Empleados y horas registradas |
| `GET` | `/api/resumen` | Totales de empleados, horas y registros |
| `GET` | `/api/registros` | Registros recientes de asistencia |
| `POST` | `/api/registros` | Registrar una asistencia |
| `POST` | `/api/liquidaciones` | Preparar o recuperar el snapshot de horas de un periodo |

`POST /api/liquidaciones` recibe `desde` y `hasta` en formato `YYYY-MM-DD`. Repetir el mismo periodo devuelve el lote existente y no recalcula su snapshot. Esta operación no calcula salarios ni envía pagos.

## Estructura

- `src/web/`: interfaz web estática.
- `src/api/`: API Node.js y acceso a PostgreSQL.
- `src/db/init.sql`: esquema y datos iniciales del prototipo.
- `infra/nginx/`: proxy inverso y servidor del frontend.
- `infra/nube/`: script de inicialización de una instancia Linux.
- `docs/contexto.md`: contexto del problema y actores.
- `docs/rnf.md`: requisitos no funcionales y criterios de aceptación.
- `docs/arquitectura/`: diagramas y descripción de la arquitectura.
- `docs/adr/`: decisiones y propuestas de arquitectura.
- `docs/evidencias/`: lista de evidencias pendientes; no contiene capturas inventadas.

## Documentación

- [Contexto del sistema](docs/contexto.md)
- [Requisitos no funcionales](docs/rnf.md)
- [Arquitectura](docs/arquitectura/README.md)
- [Registro de decisiones (ADR)](docs/adr/README.md)
- [Evidencias requeridas](docs/evidencias/README.md)
