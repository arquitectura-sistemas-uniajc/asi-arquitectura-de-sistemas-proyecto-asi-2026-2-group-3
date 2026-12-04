# Despliegue en AWS

- **Región:** `us-east-2` (Ohio — región autorizada por la SCP de la organización UNIAJC)
- **Fecha del despliegue:** `2026-12-01`
- **Recursos:** `nominau-vpc` (`vpc-0b7ec1c0d3373e364`), `nominau-web-sg` / tag `sg-nominau-web` (`sg-0e900249bbacedbb0`), `nominau-web` (`i-02dac7f25884f25ac`, `t3.micro`, Ubuntu 24.04 LTS, 10 GiB `gp3`, IP privada `10.0.1.178`), `kp-nominau` (guardada fuera del repositorio)
- **Estado actual:** **detenida (`stopped`)**, no terminada, con la VPC `nominau-vpc` intacta (la IP pública cambia cada vez que se enciende: inicialmente `3.144.97.42`, tras ciclo Stop → Start `18.191.237.221`, verificada con `200 OK` y detenida nuevamente)

---

## Arquitectura de despliegue

A diferencia del [C4 Nivel 2 (Contenedores)](arquitectura/c2-contenedores.png), este diagrama muestra la infraestructura física/cloud real en AWS (`us-east-2`): la VPC `nominau-vpc` (`vpc-0b7ec1c0d3373e364`), sus subredes pública (`10.0.1.0/24`) y privada (`10.0.2.0/24`), el Internet Gateway (`igw-061381dbe66200e02`), el Security Group `sg-0e900249bbacedbb0` (`nominau-web-sg`), la instancia EC2 `nominau-web` (`i-02dac7f25884f25ac`, `t3.micro`), Docker Engine 29.10.1 + Docker Compose v5.8.1, los contenedores `proxy`, `api` y `db`, las redes internas (`publica`, `aplicacion`, `datos`) y el volumen persistente `datos` sobre EBS `gp3`.

![Diagrama de despliegue en AWS de NóminaU](arquitectura/despliegue.png)

*Archivo editable draw.io:* [arquitectura/despliegue.drawio](arquitectura/despliegue.drawio) *(copia editable también incrustada en el PNG)*

---

## Grupo de seguridad

Grupo de seguridad: **`sg-0e900249bbacedbb0`** (`GroupName: nominau-web-sg`, tag `Name: sg-nominau-web`, asociado a la VPC `vpc-0b7ec1c0d3373e364`).

| Tipo | Puerto | Origen | Justificación |
|---|---|---|---|
| HTTP | `80` | `0.0.0.0/0` | Único punto de entrada público para los 200 empleados, jefe de personal y contador. Nginx recibe el tráfico en el puerto 80, sirve el frontend estático (`src/web`) y enruta únicamente `/api/*` hacia la API interna (`api:3000`). |
| SSH | `22` | `186.27.151.18/32` (*My IP* del administrador) | Permite la administración del servidor Ubuntu y la carga inicial del paquete (`scp`/`ssh` con `kp-nominau.pem`) únicamente desde la estación del integrante autorizado, evitando exposición global a ataques de fuerza bruta. |

> **Puertos bloqueados explícitamente (sin regla de entrada):** `3000` (API Node.js) y `5432` (PostgreSQL). La base de datos y la API no existen para Internet (ver [Plan de Red](arquitectura/red.md)).

---

## Prueba de aislamiento

Pruebas ejecutadas **desde el computador local** contra la IP pública real **`3.144.97.42`** (y verificación de reencendido en **`18.191.237.221`**):

| Prueba | Resultado esperado | Resultado obtenido | Captura |
|---|---|---|---|
| `curl -i http://3.144.97.42/api/health` | `200 OK` | `HTTP/1.1 200 OK` · `{"estado":"ok","contenedor":"37aa8591c8d1"}` *(y verificado tras Stop → Start en `http://18.191.237.221/api/health`)* | ![](despliegue/prueba-health.png) |
| `curl -m 5 http://3.144.97.42:3000/api/health` | `timeout` | `curl: (28) Connection timed out after 5009 milliseconds` | ![](despliegue/prueba-3000.png) |
| `Test-NetConnection 3.144.97.42 -Port 5432` | `False` | `TcpTestSucceeded : False` (`TCP connect to (3.144.97.42 : 5432) failed`) | ![](despliegue/prueba-5432.png) |

### Defensa en profundidad (doble barrera)
El aislamiento de la API (`3000`) y la base de datos (`5432`) se sostiene en **dos barreras independientes**:
1. **Grupo de seguridad AWS (`sg-0e900249bbacedbb0`):** no abre reglas de entrada para `3000` ni `5432`.
2. **Docker Compose (`docker-compose.yml`):** los servicios `api` y `db` no publican `ports` hacia el host y corren exclusivamente en redes con `internal: true` (`aplicacion` y `datos`).

Si por error humano se quitara solo el bloqueo del Security Group, el host EC2 seguiría rechazando la conexión (*Connection refused*) porque Docker no publicó los puertos. Si por error se agregaran `ports` en Compose, el Security Group seguiría descartando los paquetes desde Internet (*timeout*). Mantener ambas barreras elimina el riesgo de fallo único de configuración.

---

## Evidencia

- **Resource map de la VPC (`vpc-0b7ec1c0d3373e364`):** ![](despliegue/resource-map.png)
- **`docker compose ps` (`proxy`, `api healthy`, `db healthy`):** ![](despliegue/compose-ps.png)
- **Prueba HTTP 80 (`/api/health → 200 OK` con IP visible):** ![](despliegue/prueba-health.png)
- **Prueba puerto 3000 (`timeout` con IP visible):** ![](despliegue/prueba-3000.png)
- **Prueba puerto 5432 (`False` con IP visible):** ![](despliegue/prueba-5432.png)
- **Aplicación funcionando en IP pública:** ![](despliegue/app-publica.png)
- **Instancia detenida (`stopped`, VPC intacta y Billing `$0.00 USD`):** ![](despliegue/stopped.png)
- **Evidencias adicionales de ejecución local (Capturas 1 y 2):** [../evidencias/README.md](../evidencias/README.md)

---

## Costo

Estimación mensual en la región **`us-east-2` (Ohio)** (precios On-Demand de referencia, sin NAT Gateway):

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
- **Gasto acumulado real verificado en AWS Billing / Cost Explorer (`2026-11-01` a `2026-12-02`):** **`$0.00 USD`** (100 % dentro del Free Tier y por debajo del umbral de RNF-08).
- **Por qué se cumple:** sin NAT Gateway (`~$32.85 USD/mes` ahorrados), sin Elastic IP ociosa y manteniendo `nominau-web` (`i-02dac7f25884f25ac`) en estado **`stopped`** fuera de sesiones de clase o sustentación.
