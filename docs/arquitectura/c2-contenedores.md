# C4 nivel 2: contenedores

Este diagrama describe el prototipo que está versionado actualmente, no la arquitectura futura completa de liquidación de nómina.

```mermaid
flowchart LR
    empleado[Empleado / Jefe de personal / Contador]
    navegador[Navegador]
    proxy["Nginx<br/>sirve frontend y proxy /api"]
    api["API Node.js + Express<br/>puerto 3000 interno"]
    db[("PostgreSQL 17<br/>datos persistentes")]

    empleado --> navegador
    navegador -->|"HTTP :8080 (local)<br/>o :80 (EC2)"| proxy
    proxy -->|"/api/*"| api
    api -->|"SQL / PostgreSQL"| db
```

## Redes y exposición

| Red Compose | Miembros | Configuración |
|---|---|---|
| `publica` | `proxy` | Red conectada al puerto publicado del host |
| `aplicacion` | `proxy`, `api` | `internal: true` |
| `datos` | `api`, `db` | `internal: true` |

Solo `proxy` declara `ports`. La API y PostgreSQL no publican puertos al host. El volumen `datos` conserva los datos de PostgreSQL; `src/db/init.sql` se monta como inicializador de la base.

La preparación del snapshot se ejecuta dentro de la API y PostgreSQL; no hay un worker separado. El cálculo monetario por lotes, la recuperación de pagos, el aislamiento de lecturas, la auditoría y las integraciones externas no están implementados. Los requisitos que debe cubrir la arquitectura están en [docs/rnf.md](../rnf.md).
