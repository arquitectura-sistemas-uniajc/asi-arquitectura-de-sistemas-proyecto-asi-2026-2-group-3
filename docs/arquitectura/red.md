# Plan de Red y Aislamiento · NóminaU

Este documento define la topología de red en AWS (`us-east-2`) y la segmentación interna de contenedores Docker para **NóminaU**, garantizando que **la base de datos y la API no tengan camino desde Internet** (cumpliendo [RNF-06](../rnf.md) y [ADR-0001](../adr/0001-proxy-unico-y-redes-segmentadas.md)).

> **Coherencia con AWS:** Este plan coincide con la configuración del manual de despliegue ([MANUAL.md](../../MANUAL.md), Parte E) y la infraestructura real definida en [docker-compose.yml](../../docker-compose.yml) y [infra/nginx/nginx.conf](../../infra/nginx/nginx.conf). Cuando se cree la VPC en AWS, confirme que el bloque CIDR exacto asignado por el asistente coincida con la tabla de subredes (si elige el rango por defecto del asistente `/20` en lugar de `/24`, actualice la tabla antes de la entrega final).

![Diagrama de Red de NóminaU](red.png)

*Archivo fuente editable draw.io:* [red.drawio](red.drawio) *(copia editable incrustada en `red.png`)*

---

## 1. VPC y Subredes (AWS `us-east-2` — Recursos Reales Activos)

| Recurso | Nombre / ID en AWS | CIDR / Valor | Zona (AZ) | IPv4 pública automática | Rol en la arquitectura |
|---|---|---|---|---|---|
| **VPC** | `nominau-vpc` (`vpc-0b7ec1c0d3373e364`) | `10.0.0.0/16` | Región `us-east-2` | N/A | Red privada virtual aislada del proyecto NóminaU (65.536 direcciones). |
| **Subred Pública** | `nominau-subnet-public1-us-east-2a` (`subnet-011e00227f6689f62`) | `10.0.1.0/24` | `us-east-2a` | **Habilitada** (`Enable`) | Aloja la instancia EC2 `nominau-web` (`i-02dac7f25884f25ac`, `t3.micro`, IP privada `10.0.1.178`) que expone únicamente Nginx en puerto 80. |
| **Subred Privada** | `nominau-subnet-private1-us-east-2a` (`subnet-0339454e8c32747fd`) | `10.0.2.0/24` | `us-east-2a` | **Deshabilitada** (`Disable`) | Reservada para capa de datos/servicios privados futuros (ej. RDS o réplica de lectura) sin ruta hacia Internet. |
| **Internet Gateway** | `nominau-igw` (`igw-061381dbe66200e02`) | Adjunto a `vpc-0b7ec1c0d3373e364` | Región `us-east-2` | N/A | Puerta de enlace entre Internet y la subred pública. |
| **Tablas de Rutas** | `nominau-rtb-public` (`rtb-0933f32bce6f33ec1`) / `nominau-rtb-private1-us-east-2a` (`rtb-0466bdd63c09a1ef1`) | Pública: `0.0.0.0/0 → igw`; Privada: solo `local` | `us-east-2a` | N/A | Separa estrictamente la conectividad pública de la zona privada. |
| **Security Group** | `nominau-web-sg` / tag `sg-nominau-web` (`sg-0e900249bbacedbb0`) | Solo TCP `80` (`0.0.0.0/0`) y TCP `22` (`186.27.151.18/32`) | Región `us-east-2` | N/A | Firewall stateful perimetral de EC2; bloquea `3000` y `5432`. |
| **NAT Gateway** | **Ninguno (`None`)** | N/A | N/A | N/A | Omitido intencionalmente para evitar cargos por hora (~$32 USD/mes) y cumplir [RNF-08](../rnf.md). |

---

## 2. Tablas de Rutas (Route Tables)

### 2.1. Tabla de rutas pública (`nominau-rtb-public` → asociada a `nominau-subnet-public1-us-east-2a`)

| Destino | Objetivo (Target) | Justificación |
|---|---|---|
| `10.0.0.0/16` | `local` | Comunicación interna entre recursos dentro de `nominau-vpc`. |
| `0.0.0.0/0` | `igw-nominau` | **Esta ruta hace pública a la subred:** permite que los usuarios accedan al puerto 80 de `nominau-web` y que la instancia descargue Docker/paquetes durante el aprovisionamiento. |

### 2.2. Tabla de rutas privada (`nominau-rtb-private1-us-east-2a` → asociada a `nominau-subnet-private1-us-east-2a`)

| Destino | Objetivo (Target) | Justificación |
|---|---|---|
| `10.0.0.0/16` | `local` | Permite únicamente tráfico privado dentro de la VPC. |
| *(Sin ruta `0.0.0.0/0`)* | — | **Garantía de aislamiento:** ningún recurso en la subred privada tiene camino hacia ni desde Internet. |

---

## 3. Grupo de Seguridad (`sg-nominau-web`)

Asociado a la interfaz de red de la instancia EC2 `nominau-web` dentro de `nominau-vpc`.

### 3.1. Reglas de Entrada (Inbound)

| Tipo | Protocolo | Puerto | Origen | Acción | Justificación |
|---|---|---|---|---|---|
| **HTTP** | TCP | `80` | `0.0.0.0/0` | **Permitir** | Único puerto de aplicación expuesto. Los 200 empleados, jefe de personal y contador acceden al frontend y a `/api/*` exclusivamente a través del proxy inverso Nginx. |
| **SSH** | TCP | `22` | `186.27.151.18/32` (*My IP*) | **Permitir** | Administración restringida únicamente a la dirección IP pública del integrante que despliega/opera el servidor (nunca `0.0.0.0/0`). |
| **API interna** | TCP | `3000` | *(Sin regla)* | **Denegado implícito** | La API Node.js/Express no debe ser alcanzable desde Internet; solo Nginx la consume internamente. |
| **PostgreSQL** | TCP | `5432` | *(Sin regla)* | **Denegado implícito** | La base de datos nunca se expone a Internet; sin regla en el SG es inalcanzable incluso si alguien conociera credenciales. |

### 3.2. Reglas de Salida (Outbound)

| Tipo | Protocolo | Puerto | Destino | Acción | Justificación |
|---|---|---|---|---|---|
| **Todo el tráfico** | Todos | Todos | `0.0.0.0/0` | **Permitir** | Necesario durante el aprovisionamiento (`user-data.sh` instala Docker Engine, descarga imágenes de Nginx/Node/PostgreSQL y parches de Ubuntu). |

---

## 4. Segmentación Interna de Redes en Docker (`docker-compose.yml`)

Dentro de la instancia EC2 `nominau-web`, Docker Compose replica las tres capas clásicas de una VPC (**pública**, **aplicación** y **datos**) con aislamiento estricto de puente:

| Red Docker | Propiedad `internal` | Contenedores conectados | Puerto publicado al host | Justificación |
|---|---|---|---|---|
| **`publica`** | `false` (default) | `proxy` (Nginx 1.27) | `80:80` en EC2 (`8080:80` en local) | Única red conectada al puerto público del host EC2. Recibe peticiones HTTP externas. |
| **`aplicacion`** | **`true`** (sin salida a Internet) | `proxy` (Nginx), `api` (Node.js 24) | Ninguno (`api` sin `ports`) | Canal privado exclusivo entre Nginx y la API REST (`http://api:3000`). La API no tiene salida a Internet. |
| **`datos`** | **`true`** (sin salida a Internet) | `api` (Node.js 24), `db` (PostgreSQL 17) | Ninguno (`db` sin `ports`) | Canal privado exclusivo entre la API y PostgreSQL (`db:5432`). **`proxy` no pertenece a esta red** y no puede resolver ni alcanzar a `db`. |

---

## 5. Matriz Completa de Comunicaciones (Una Regla Justificada por Comunicación)

| # | Origen | Destino | Protocolo / Puerto | Estado | Mecanismo que aplica la regla | Justificación |
|---|---|---|---|---|---|---|
| 1 | Internet (Navegador de usuarios) | `nominau-web` → `proxy` (Nginx) | `HTTP / TCP 80` | **Permitida** | `sg-nominau-web` (TCP 80 desde `0.0.0.0/0`) + `ports: 80:80` | Entrega de SPA estática (`src/web`) y entrada única para `/api/*`. |
| 2 | Equipo Administrador (`186.27.151.18/32`) | `nominau-web` (Ubuntu 24.04) | `SSH / TCP 22` | **Permitida** | `sg-nominau-web` (TCP 22 desde *My IP*) + llave `kp-nominau.pem` | Copia de paquete (`scp`), despliegue y mantenimiento operativo. |
| 3 | `proxy` (Nginx) | `api` (Node.js + Express) | `HTTP / TCP 3000` | **Permitida** | Red Docker `aplicacion` (`internal: true`) + `proxy_pass http://api:3000` | Enrutamiento interno de llamadas REST `/api/*` con timeouts (`5s`/`15s`). |
| 4 | `api` (Node.js + Express) | `db` (PostgreSQL 17) | `PostgreSQL Wire / TCP 5432` | **Permitida** | Red Docker `datos` (`internal: true`) + `DATABASE_URL` | Consultas de empleados/resúmenes y transacciones ACID de asistencia. |
| 5 | Internet (`0.0.0.0/0`) | `api` (Node.js) | `TCP 3000` | **Bloqueada** | **Doble barrera:** sin regla en `sg-nominau-web` + sin `ports` en Compose | Evita saltarse el proxy inverso, headers de seguridad y futuro rate-limiting. |
| 6 | Internet (`0.0.0.0/0`) | `db` (PostgreSQL) | `TCP 5432` | **Bloqueada** | **Doble barrera:** sin regla en `sg-nominau-web` + sin `ports` + red `datos` interna | **La base de datos no tiene camino desde Internet** (protege datos de nómina). |
| 7 | `proxy` (Nginx) | `db` (PostgreSQL) | `TCP 5432` | **Bloqueada** | Aislamiento de redes Docker (`proxy` no está en red `datos`) | Defensa en profundidad: aunque Nginx fuera comprometido, no puede conectarse a PostgreSQL. |
| 8 | `api` / `db` | Internet (`0.0.0.0/0`) | Cualquiera | **Bloqueada** | `internal: true` en redes `aplicacion` y `datos` | Impide exfiltración directa de datos o descargas no autorizadas desde contenedores internos. |

---

## 6. Análisis de Doble Barrera (Defensa en Profundidad)

Para la base de datos (`5432`) y la API (`3000`) existen **dos barreras independientes**:

1. **Barrera perimetral (AWS):** El Security Group `sg-nominau-web` no tiene reglas de entrada para los puertos `3000` ni `5432`.
2. **Barrera de contenedor (Docker Compose):** Los servicios `api` y `db` no declaran sección `ports` y viven exclusivamente en redes `internal: true` (`aplicacion` y `datos`).

**¿Qué pasaría si se quitara solo una de las dos barreras?**
- **Si alguien abriera accidentalmente el puerto `5432` o `3000` en `sg-nominau-web`, pero Docker siguiera sin `ports`:** El tráfico llegaría a la interfaz de EC2, pero el kernel rechazaría la conexión (*Connection refused*) porque ningún proceso escucha en `0.0.0.0:5432` ni `0.0.0.0:3000` del host. La base de datos seguiría protegida.
- **Si alguien agregara `ports: ["5432:5432"]` en `docker-compose.yml`, pero `sg-nominau-web` siguiera sin abrir el 5432:** Docker publicaría el puerto en el host EC2, pero el firewall stateful de AWS descartaría silenciosamente (*timeout*) todo paquete externo hacia `5432`. Sin embargo, quedaría expuesto dentro de la subred/host local.
- **Conclusión:** Mantener **ambas barreras activas simultáneamente** evita que un único error humano de configuración exponga la nómina a Internet.
