# Evidencias de Ejecución Local y Despliegue en AWS · NóminaU (Grupo 12)

**Región AWS:** `us-east-2` (Ohio — región autorizada por la SCP de la organización UNIAJC)  
**Cuenta AWS:** `532475280300` · **Usuario IAM:** `dev` (`arn:aws:iam::532475280300:user/dev`)  
**Fecha de despliegue:** `2026-12-01`  
**Etiquetas aplicadas a todos los recursos:** `Proyecto = nominau`, `Owner = dev`

---

## Inventario de Evidencias Solicitadas

| # | Evidencia | Estado | Archivo / Ubicación |
|---|---|---|---|
| 1 | **Captura 1:** la aplicación en `localhost:8080` con registro real (`Luis Fernández · 8`, `Andrés Caicedo`) | **Completada** | [captura1-localhost.png](captura1-localhost.png) |
| 2 | **Captura 2:** las seis pruebas de aislamiento en local (`200 OK`, `:3000` falla, sin ports `3000/5432`, `proxy → api` OK, `proxy → db` falla, `api → internet` falla) | **Completada** | [captura2-aislamiento-local.png](captura2-aislamiento-local.png) |
| 3 | **Captura 3:** el mapa de recursos de la VPC (`nominau-vpc`) | **Completada** *(verificada por AWS API; enlace directo a consola AWS abajo si se desea captura nativa)* | [captura3-vpc-resource-map.png](captura3-vpc-resource-map.png) |
| 4 | **Captura 4:** la aplicación en la IP pública de EC2 (`http://3.144.34.47`) con registro real (`Ana Torres · 8`, `Andrés Caicedo`) | **Completada** | [captura4-ec2-publica.png](captura4-ec2-publica.png) |
| 5 | **Captura 5:** las tres pruebas de aislamiento desde Internet (`curl :80`, `curl :3000`, `Test-NetConnection :5432`) | **Completada** | [captura5-aislamiento-aws.png](captura5-aislamiento-aws.png) |
| 6 | **Captura 6:** recursos de AWS en cero (0 instancias EC2, sin `nominau-vpc`, 0 volúmenes EBS, 0 Elastic IPs, 0 Key Pairs) y local apagado (`docker compose down`) | **Completada** | [captura6-recursos-cero.png](captura6-recursos-cero.png) |
| 7 | **Tabla de reglas del grupo de seguridad** con justificación de cada regla | **Completada** *(sección abajo)* | Este archivo (`evidencias/README.md`) |
| Extra | Estado de contenedores en EC2 (`docker compose ps`) | **Completada** | [compose-ps-ec2.png](compose-ps-ec2.png) |

---

## Recursos Reales Creados en AWS (`us-east-2`)

| Recurso | Nombre / Tag `Name` | ID en AWS | Detalle |
|---|---|---|---|
| **VPC** | `nominau-vpc` | `vpc-09e682cbc70c4cb13` | `10.0.0.0/16` (DNS Support y DNS Hostnames habilitados) |
| **Subred Pública** | `nominau-subnet-public1-us-east-2a` | `subnet-0e2b064209e2389b6` | `10.0.1.0/24` · AZ `us-east-2a` · `Auto-assign public IP: Enabled` |
| **Subred Privada** | `nominau-subnet-private1-us-east-2a` | `subnet-03955722f911a80fc` | `10.0.2.0/24` · AZ `us-east-2a` · Sin ruta a Internet |
| **Internet Gateway** | `nominau-igw` | `igw-0c6a521b1f5c10fa3` | Adjunto a `nominau-vpc` |
| **Tabla de Rutas Pública** | `nominau-rtb-public` | `rtb-03f11a33e6cb79f7b` | `10.0.0.0/16 → local` y `0.0.0.0/0 → igw-0c6a521b1f5c10fa3` |
| **Tabla de Rutas Privada** | `nominau-rtb-private1-us-east-2a` | `rtb-035c404731be62992` | Solo `10.0.0.0/16 → local` (sin IGW, sin NAT Gateway) |
| **Grupo de Seguridad** | `sg-nominau-web` *(GroupName: `nominau-web-sg`)* | `sg-0b9c31ffe727c5560` | Solo TCP 80 (`0.0.0.0/0`) y TCP 22 (`186.27.151.18/32`) |
| **Par de Llaves** | `kp-nominau` | RSA `.pem` | Guardada **fuera del repositorio** en `C:\Users\ASUS\kp-nominau.pem` |
| **Instancia EC2** | `nominau-web` | `i-0447d7881b1e1d770` | `t3.micro` · Ubuntu 24.04 LTS (`ami-0b01ed713590ef077`) · 10 GiB `gp3` · IP pública: **`3.144.34.47`** · IP privada: `10.0.1.81` |

> **Enlace directo al Resource Map en la Consola AWS:** `https://us-east-2.console.aws.amazon.com/vpcconsole/home?region=us-east-2#VpcDetails:VpcId=vpc-09e682cbc70c4cb13`

---

## Evidencia 7 · Tabla de Reglas del Grupo de Seguridad (`sg-0b9c31ffe727c5560`)

- **GroupName en AWS:** `nominau-web-sg` *(AWS no permite que el atributo `GroupName` empiece por el prefijo reservado `sg-`; el tag `Name` se asignó como `sg-nominau-web`)*
- **VPC:** `vpc-09e682cbc70c4cb13` (`nominau-vpc`)

### Reglas de Entrada (Inbound)

| Tipo | Protocolo | Puerto | Origen | Acción | Justificación |
|---|---|---|---|---|---|
| **HTTP** | TCP | `80` | `0.0.0.0/0` | **Permitir** | Único puerto de aplicación expuesto a Internet. Permite a los empleados, jefe de personal y contador abrir la interfaz web (`src/web`) y consumir `/api/*` exclusivamente a través del proxy inverso Nginx. |
| **SSH** | TCP | `22` | `186.27.151.18/32` (*My IP*) | **Permitir** | Acceso administrativo y despliegue (`scp`/`ssh` con `kp-nominau.pem`) restringido estrictamente a la IP pública del administrador, bloqueando intentos externos de fuerza bruta. |
| **API interna** | TCP | `3000` | *(Sin regla)* | **Denegado implícito** | La API Node.js/Express no debe existir para Internet; solo Nginx se comunica con ella por la red Docker `aplicacion` (`internal: true`). |
| **PostgreSQL** | TCP | `5432` | *(Sin regla)* | **Denegado implícito** | La base de datos de nómina nunca se expone a Internet; sin regla en el grupo de seguridad permanece inalcanzable incluso si se filtraran credenciales. |

### Reglas de Salida (Outbound)

| Tipo | Protocolo | Puerto | Destino | Acción | Justificación |
|---|---|---|---|---|---|
| **All traffic** | Todos (`-1`) | Todos | `0.0.0.0/0` | **Permitir** | Permite al host EC2 instalar Docker Engine (`user-data.sh`), descargar las imágenes base (`nginx:1.27-alpine`, `node:24-alpine`, `postgres:17-alpine`) y parches de seguridad de Ubuntu. |

---

## Análisis de Doble Barrera (Parte E6)

En este despliegue existen **dos barreras independientes** que protegen la API (`3000`) y PostgreSQL (`5432`):
1. **Barrera 1 (AWS Security Group `sg-0b9c31ffe727c5560`):** no tiene reglas de entrada para los puertos `3000` ni `5432`.
2. **Barrera 2 (Docker Compose):** los contenedores `api` y `db` no tienen clave `ports` y viven exclusivamente en redes con `internal: true` (`aplicacion` y `datos`).

- **Si se quitara solo el bloqueo del Security Group** (abriendo accidentalmente el 5432 o 3000 en AWS), el tráfico llegaría al host EC2 pero fallaría con *Connection refused* porque Docker no publicó esos puertos en el host.
- **Si se quitara solo el bloqueo de Docker** (agregando `ports: ["5432:5432"]` en `docker-compose.yml`), el firewall stateful del Security Group seguiría descartando los paquetes externos (*timeout*), aunque quedaría expuesto localmente dentro de la red de la VPC.
- Mantener ambas barreras activas simultáneamente evita que un único error de configuración exponga los datos salariales a Internet.

---

## Capturas Generadas

### Captura 1 · Aplicación funcionando en local (`http://localhost:8080`)
![Captura 1 - Aplicación en localhost:8080](captura1-localhost.png)

### Captura 2 · Las seis pruebas de aislamiento en local (Parte D)
![Captura 2 - Pruebas de aislamiento en local](captura2-aislamiento-local.png)

### Captura 3 · Mapa de recursos de la VPC (`nominau-vpc`)
![Captura 3 - Mapa de recursos de la VPC](captura3-vpc-resource-map.png)

### Captura 4 · Aplicación funcionando en la IP pública de EC2 (`http://3.144.34.47`)
![Captura 4 - Aplicación en EC2 3.144.34.47](captura4-ec2-publica.png)

### Captura 5 · Pruebas de aislamiento desde Internet contra `3.144.34.47`
![Captura 5 - Pruebas de aislamiento desde Internet](captura5-aislamiento-aws.png)

### Verificación adicional · `docker compose ps` en EC2 (`3.144.34.47`)
![docker compose ps en EC2](compose-ps-ec2.png)

### Captura 6 · Recursos de AWS en cero (Parte F) y entorno local apagado (Parte G)
![Captura 6 - Recursos en cero](captura6-recursos-cero.png)
