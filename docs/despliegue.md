# Despliegue en AWS

- **Región:** `us-east-2` (Ohio — región autorizada por la SCP de la organización UNIAJC)
- **Fecha del despliegue:** `2026-12-01`
- **Recursos:** `nominau-vpc` (`vpc-09e682cbc70c4cb13`), `nominau-web-sg` / tag `sg-nominau-web` (`sg-0b9c31ffe727c5560`), `nominau-web` (`i-0447d7881b1e1d770`, `t3.micro`, Ubuntu 24.04 LTS, 10 GiB `gp3`, IP pública actual: **`3.144.34.47`**), `kp-nominau` (guardada fuera del repositorio)
- **Estado actual:** recursos limpiados tras completar Parte F del manual (`0` instancias EC2 activas, `nominau-vpc` eliminada, `0` volúmenes EBS, `$0.00/hora`) — ver ![](despliegue/recursos-cero.png)

---

## Arquitectura de despliegue

A diferencia del [C4 Nivel 2 (Contenedores)](arquitectura/c2-contenedores.png), este diagrama muestra la infraestructura física/cloud real desplegada en AWS (`us-east-2`): la VPC `nominau-vpc` (`vpc-09e682cbc70c4cb13`), sus subredes pública (`10.0.1.0/24`) y privada (`10.0.2.0/24`), el Internet Gateway (`igw-0c6a521b1f5c10fa3`), el Security Group `sg-0b9c31ffe727c5560` (`nominau-web-sg`), la instancia EC2 `nominau-web` (`i-0447d7881b1e1d770`, `t3.micro`), Docker Engine 29.10.1 + Docker Compose v5.8.1, los contenedores `proxy`, `api` y `db`, las redes internas (`publica`, `aplicacion`, `datos`) y el volumen persistente `datos` sobre EBS `gp3`.

![Diagrama de despliegue en AWS de NóminaU](despliegue/arquitectura-despliegue.png)

*Archivo fuente del diagrama:* [despliegue/arquitectura-despliegue.mmd](despliegue/arquitectura-despliegue.mmd)

---

## Grupo de seguridad

Grupo de seguridad: **`sg-0b9c31ffe727c5560`** (`GroupName: nominau-web-sg`, tag `Name: sg-nominau-web`, asociado a la VPC `vpc-09e682cbc70c4cb13`).

| Tipo | Puerto | Origen | Justificación |
|---|---|---|---|
| HTTP | `80` | `0.0.0.0/0` | Único punto de entrada público para los 200 empleados, jefe de personal y contador. Nginx recibe el tráfico en el puerto 80, sirve el frontend estático (`src/web`) y enruta únicamente `/api/*` hacia la API interna (`api:3000`). |
| SSH | `22` | `186.27.151.18/32` (*My IP* del administrador) | Permite la administración del servidor Ubuntu y la carga inicial del paquete (`scp`/`ssh` con `kp-nominau.pem`) únicamente desde la estación del integrante autorizado, evitando exposición global a ataques de fuerza bruta. |

> **Puertos bloqueados explícitamente (sin regla de entrada):** `3000` (API Node.js) y `5432` (PostgreSQL). La base de datos y la API no existen para Internet (ver [Plan de Red](arquitectura/red.md)).

---

## Prueba de aislamiento

Pruebas ejecutadas **desde el computador local** contra la IP pública real **`3.144.34.47`**:

| Prueba | Resultado esperado | Resultado obtenido | Captura |
|---|---|---|---|
| `curl -i http://3.144.34.47/api/health` | `200 OK` | `HTTP/1.1 200 OK` · `{"estado":"ok","contenedor":"ee9768528213"}` | ![](despliegue/prueba-aislamiento.png) |
| `curl -m 5 http://3.144.34.47:3000/api/health` | `timeout` | `curl: (28) Connection timed out after 5003 milliseconds` | ![](despliegue/prueba-aislamiento.png) |
| `Test-NetConnection 3.144.34.47 -Port 5432` | `False` | `TcpTestSucceeded : False` (`TCP connect to (3.144.34.47 : 5432) failed`) | ![](despliegue/prueba-aislamiento.png) |

### Defensa en profundidad (doble barrera)
El aislamiento de la API (`3000`) y la base de datos (`5432`) se sostiene en **dos barreras independientes**:
1. **Grupo de seguridad AWS (`sg-0b9c31ffe727c5560`):** no abre reglas de entrada para `3000` ni `5432`.
2. **Docker Compose (`docker-compose.yml`):** los servicios `api` y `db` no publican `ports` hacia el host y corren exclusivamente en redes con `internal: true` (`aplicacion` y `datos`).

Si por error humano se quitara solo el bloqueo del Security Group, el host EC2 seguiría rechazando la conexión (*Connection refused*) porque Docker no publicó los puertos. Si por error se agregaran `ports` en Compose, el Security Group seguiría descartando los paquetes desde Internet (*timeout*). Mantener ambas barreras elimina el riesgo de fallo único de configuración.

---

## Evidencia

- **Resource map de la VPC (`vpc-09e682cbc70c4cb13`):** ![](despliegue/resource-map.png)
- **Aplicación funcionando en IP pública (`http://3.144.34.47`, contenedor `ee9768528213`):** ![](despliegue/app-publica.png)
- **`docker compose ps` (`proxy`, `api healthy`, `db healthy`):** ![](despliegue/compose-ps.png)
- **Pruebas de aislamiento desde Internet:** ![](despliegue/prueba-aislamiento.png)
- **Recursos limpiados en cero (Parte F):** ![](despliegue/recursos-cero.png)

---

## Costo

Estimación mensual en la región **`us-east-2` (Ohio)** (precios de referencia On-Demand AWS, idénticos a `us-east-1`, sin NAT Gateway):

| Recurso | Tarifa de referencia (`us-east-2`) | Escenario A: Encendida 24/7 (730 h/mes) | Escenario B: Detenida (uso clase/pruebas ≤ 20 h/mes) |
|---|---|---|---|
| **EC2 `t3.micro`** (2 vCPU, 1 GiB RAM) | `$0.0104 / hora` *(elegible Free Tier: 750 h/mes)* | `$7.59 USD` *(o `$0.00` en Free Tier)* | `$0.21 USD` *(o `$0.00` en Free Tier)* |
| **IPv4 pública asociada** (solo mientras corre) | `$0.0050 / hora` *(750 h/mes en Free Tier)* | `$3.65 USD` *(o `$0.00` en Free Tier)* | `$0.10 USD` *(o `$0.00` en Free Tier)* |
| **Volumen EBS `10 GiB gp3`** (se cobra aun detenida) | `$0.08 / GiB-mes` *(30 GiB/mes en Free Tier)* | `$0.80 USD` *(o `$0.00` en Free Tier)* | `$0.80 USD` *(o `$0.00` en Free Tier)* |
| **VPC, Subredes, IGW, Security Group** | `$0.00` (sin NAT Gateway) | `$0.00 USD` | `$0.00 USD` |
| **Total mensual estimado (sin Free Tier)** | — | **`$12.04 USD / mes`** | **`$1.11 USD / mes`** *(≤ `$0.95` con ≤ 10 h)* |
| **Total mensual estimado (con Free Tier AWS)** | — | **`$0.00 USD / mes`** | **`$0.00 USD / mes`** |

### Comparación con el RNF de Costo ([RNF-08](rnf.md))
- El umbral de **[RNF-08](rnf.md)** fija un gasto real **`≤ $1.00 USD/mes`** durante el proyecto académico (y un tope arquitectónico `≤ $12.50 USD/mes` si operara 24/7 bajo demanda).
- **Por qué se cumple:**
  1. Se omitió **NAT Gateway** (`None`), ahorrando `~$32.85 USD/mes` fijos.
  2. No se asignó **Elastic IP** (evita cobro por IP ociosa al detener la instancia).
  3. Al concluir las pruebas, se debe pasar **`nominau-web` (`i-0447d7881b1e1d770`) a estado `Stopped`** (sin terminarla ni borrar `nominau-vpc`) y capturar `docs/despliegue/stopped.png`.
- **Gasto acumulado real en AWS (`Billing → Bills`):** revisar en consola AWS → Billing y registrar el valor exacto antes de la entrega final.
