# ADR-0001: Proxy único Nginx y segmentación de red en tres capas con doble barrera

- **Estado:** Aceptado e implementado (verificado en local y AWS `us-east-2`)
- **Fecha:** 2026-12-01
- **Autores:** Equipo NóminaU (Andrés Caicedo, Santiago Orozco · UNIAJC)
- **RNF impactados:** [RNF-06](../rnf.md) (Seguridad y aislamiento de red), [RNF-04](../rnf.md) (Disponibilidad)

---

## Contexto

NóminaU gestiona información sensible de 200 empleados (identidad, cargos, áreas, horas trabajadas y liquidación salarial). En la arquitectura base (`src/web`, `src/api` en Node.js/Express puerto `3000`, y `src/db` en PostgreSQL 17 puerto `5432`), exponer directamente la API o PostgreSQL hacia el host o hacia Internet incrementa drásticamente la superficie de ataque. Además, se requiere demostrar aislamiento real tanto en local como en AWS (`curl IP:3000` → timeout y `Test-NetConnection IP -Port 5432` → `False`).

## Decisión

Adoptamos una **segmentación de red en tres capas** con **Nginx 1.27 Alpine como único punto de entrada público** y **doble barrera de aislamiento**:

1. **Barrera perimetral en AWS (`nominau-web-sg` / tag `sg-nominau-web`):** Solo permite entrada `HTTP TCP/80` desde `0.0.0.0/0` y `SSH TCP/22` desde la IP `/32` del administrador. No existen reglas para `3000` ni `5432`.
2. **Barrera interna en Docker Compose (`docker-compose.yml`):**
   - Red `publica` (bridge): conecta únicamente al contenedor `proxy` (único servicio con `ports`: `8080:80` en local, `80:80` en EC2).
   - Red `aplicacion` (`internal: true`, sin salida a Internet): conecta únicamente `proxy` y `api` (`http://api:3000`).
   - Red `datos` (`internal: true`, sin salida a Internet): conecta únicamente `api` y `db` (`db:5432`).
   - Ni `api` ni `db` declaran la clave `ports`.
3. **Separación de responsabilidades en `infra/nginx/nginx.conf`:** Nginx sirve los archivos estáticos de `src/web` (`:ro`) y reenvía `/api/` a `http://api:3000` con `proxy_connect_timeout 5s` y `proxy_read_timeout 15s`.

## Alternativas descartadas

### Alternativa 1: Exponer directamente Express (API) en el puerto 80 y PostgreSQL en la red bridge por defecto
- **Pros:** Un contenedor menos (`proxy`) y menor configuración inicial.
- **Contras:** Todos los contenedores compartirían la misma red bridge por defecto (sin aislamiento entre capa web y base de datos); Express tendría que servir estáticos y terminación HTTP/TLS; impide balancear múltiples réplicas de `api` detrás de un proxy en Hito 2.
- **Motivo de descarte:** Viola defensa en profundidad, incumple [RNF-06](../rnf.md) y limita la evolución horizontal.

### Alternativa 2: Application Load Balancer (ALB) de AWS + NAT Gateway desde el Hito 1
- **Pros:** Terminación TLS administrada y separación física en subredes AWS desde el día 1.
- **Contras:** Un ALB cuesta ~$16–$22 USD/mes y un NAT Gateway ~$32 USD/mes en `us-east-2`, superando en más de 50 veces el presupuesto mensual del grupo (`≤ $1.00 USD/mes`).
- **Motivo de descarte:** Incumple gravemente [RNF-08](../rnf.md) (Costo).

## Consecuencias

- **Positivas:**
  - La base de datos **no tiene camino desde Internet** ni desde el contenedor `proxy` (no comparten la red `datos`), demostrado con pruebas reales ([Captura 2](../../evidencias/captura2-aislamiento-local.png) y [Captura 5](../../evidencias/captura5-aislamiento-aws.png)).
  - La doble barrera evita que un único error humano de configuración (abrir un puerto en el SG o agregar `ports` en Compose) exponga PostgreSQL directamente a Internet.
  - Nginx queda listo para balancear réplicas de `api` sin cambiar el frontend.
- **Negativas / Trade-offs:**
  - Depurar `api` o `db` requiere `docker compose exec` o túnel SSH en lugar de conexión directa desde el portátil.
  - Futuras integraciones salientes (correo SMTP o banco) deberán ejecutarse desde un worker con salida controlada, ya que `aplicacion` es `internal: true`.

## Evento de reversión

Esta decisión se revisará y reemplazará por un nuevo ADR cuando:
1. El sistema pase a producción institucional con alta disponibilidad Multi-AZ, migrando `db` a **Amazon RDS PostgreSQL en subred privada** y entrando por un **ALB con TLS 1.3 (ACM)**.
2. El tráfico supere la capacidad de un único nodo Nginx o se exija WAF administrado.
