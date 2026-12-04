CREATE TABLE IF NOT EXISTS liquidaciones (
  id              BIGSERIAL PRIMARY KEY,
  periodo_inicio  DATE NOT NULL,
  periodo_fin     DATE NOT NULL,
  estado          TEXT NOT NULL DEFAULT 'PREPARADA'
                  CHECK (estado IN ('PREPARADA', 'EN_PROCESO', 'COMPLETADA', 'FALLIDA')),
  creada_en       TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT liquidaciones_periodo_valido CHECK (periodo_fin >= periodo_inicio),
  CONSTRAINT liquidaciones_periodo_unico UNIQUE (periodo_inicio, periodo_fin)
);

CREATE TABLE IF NOT EXISTS liquidacion_empleados (
  liquidacion_id  BIGINT NOT NULL REFERENCES liquidaciones(id) ON DELETE CASCADE,
  empleado_id     INTEGER NOT NULL REFERENCES items(id) ON DELETE RESTRICT,
  horas           NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (horas >= 0),
  estado          TEXT NOT NULL DEFAULT 'PREPARADO'
                  CHECK (estado IN ('PREPARADO', 'PENDIENTE', 'COMPLETADO', 'FALLIDO')),
  PRIMARY KEY (liquidacion_id, empleado_id)
);
