# ADR-0003: Despliegue inicial en EC2 `t3.micro` con Docker Compose en `us-east-2` y política de apagado

- **Estado:** Aceptado
- **Fecha:** 2026-11-24
- **Autores:** Equipo NóminaU (Grupo 12 · Arquitectura de Sistemas UNIAJC)
- **RNF impactados:** [RNF-08](../rnf.md) (Costo ≤ `$1.00 USD/mes`), [RNF-05](../rnf.md) (RTO/RPO ≤ 15 min), [RNF-04](../rnf.md) (Disponibilidad)

---

## Contexto

NóminaU debe desplegarse en AWS dentro de una VPC propia (`nominau-vpc`) con aislamiento verificable de red y manteniendo paridad exacta entre el entorno local de los 3 integrantes y la nube. Al mismo tiempo, la cuenta de AWS del equipo tiene un **presupuesto estricto de `$1.00 USD/mes`** ([RNF-08](../rnf.md)), y el despliegue debe poder encenderse en minutos para las pruebas en clase y la sustentación final del 8 de diciembre sin perder los datos ni la configuración.

## Decisión

Desplegar los tres contenedores de NóminaU (`proxy`, `api`, `db`) mediante **Docker Compose** sobre una **única instancia EC2 `t3.micro` (Ubuntu 24.04 LTS, disco EBS 10 GiB `gp3`)** en la región **`us-east-2`**, dentro de la subred pública de `nominau-vpc` y **sin NAT Gateway**:

1. **Paridad de despliegue (12-Factor):** Se utiliza exactamente el mismo `docker-compose.yml` y `Dockerfile` multi-stage que en local; únicamente cambia el archivo `.env` local al servidor (`PUERTO_WEB=80` y `DB_PASSWORD` propia, nunca versionados en Git).
2. **Aprovisionamiento reproducible:** `infra/nube/user-data.sh` instala Docker Engine y el plugin Compose automáticamente en el primer arranque.
3. **Política FinOps de estado:** Fuera de clase y sesiones de prueba, la instancia EC2 se mantiene **detenida (`Stopped`)**, **no terminada**, conservando la VPC, el Security Group y el disco EBS con el volumen `datos`. En estado detenido no se cobran horas de cómputo ni la dirección IPv4 pública efímera.
4. **Recuperación (RTO/RPO):** El volumen Docker `datos` reside en EBS `gp3` (sobrevive reinicios y `docker compose down`) y se complementa con respaldos lógicos periódicos (`pg_dump`) previos a cada corte para cumplir `RTO ≤ 15 min` y `RPO ≤ 15 min`.

## Alternativas descartadas

### Alternativa 1: Amazon ECS Fargate + Amazon RDS PostgreSQL (Multi-AZ) + ALB
- **Pros:** Infraestructura completamente administrada, parches automáticos de BD, backups automáticos de RDS y escalado horizontal nativo.
- **Contras:** Costo mínimo mensual superior a `$45–$70 USD/mes` (RDS + ALB + Fargate + NAT Gateway), además de mayor tiempo de configuración y riesgo de cargos residuales si se olvida un recurso activo.
- **Motivo de descarte:** Excede drásticamente el límite de presupuesto de [RNF-08](../rnf.md) (`≤ $1.00 USD/mes`).

### Alternativa 2: Desplegar los servicios directamente en el sistema operativo Ubuntu de la EC2 (sin contenedores Docker)
- **Pros:** Menor consumo de memoria RAM en `t3.micro` al evitar el daemon de Docker.
- **Contras:** Se pierde la paridad exacta local ↔ AWS (riesgo de diferencias de versiones de Node/PostgreSQL/Nginx), se pierde el aislamiento en tres redes internas (`publica`, `aplicacion`, `datos`) y aumenta el tiempo de recuperación (RTO) al tener que reinstalar manualmente cada servicio ante un fallo del servidor.
- **Motivo de descarte:** Debilita [RNF-05](../rnf.md) (reproducibilidad/RTO) y [RNF-06](../rnf.md) (doble barrera de aislamiento).

## Consecuencias

- **Positivas:**
  - Costo real mantenido en **`< $1.00 USD/mes`** en AWS (encendiendo `nominau-web` solo para clase/pruebas y dejándola `Stopped` el resto del mes).
  - Arranque reproducible en menos de 5 minutos (`docker compose up -d --build`) y cero deriva entre el entorno de desarrollo y el servidor en la nube.
- **Negativas / Trade-offs:**
  - Al detener e iniciar la instancia EC2, **la dirección IPv4 pública cambia** (no se usa Elastic IP porque una EIP asociada a una instancia detenida genera cobro por hora).
  - La instancia única es un **punto único de fallo (SPOF)** a nivel de hardware físico y dispone de solo `1 GiB` de RAM (debe cuidarse el consumo de memoria durante pruebas de carga).

## Evento de reversión

Esta decisión se revisará y reemplazará por un nuevo ADR cuando ocurra cualquiera de las siguientes condiciones:
1. El sistema entre en operación productiva continua 24/7 para la organización real con presupuesto asignado (`> $50 USD/mes`), momento en el que `db` migrará a **Amazon RDS PostgreSQL en la subred privada** (`10.0.2.0/24`) y `api` escalará horizontalmente detrás de un balanceador.
2. Durante las pruebas de carga (k6) del Hito 2 la instancia `t3.micro` presente saturación sostenida de memoria (`> 85 % RAM`) o CPU (`CPU credits` agotados), requiriendo escalar verticalmente a `t3.small` o separar la base de datos en otra instancia.
