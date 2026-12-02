-- Base de datos de NóminaU: Nómina y control de asistencia.
-- Se ejecuta solo la primera vez que PostgreSQL arranca con el volumen vacio.

-- Empleados
CREATE TABLE IF NOT EXISTS items (
  id        SERIAL PRIMARY KEY,
  nombre    TEXT NOT NULL,          -- Empleado
  detalle   TEXT NOT NULL,          -- Cargo
  categoria TEXT NOT NULL,          -- Área
  cantidad  NUMERIC(14,2) NOT NULL   -- Horas del mes
);

-- Asistencias
CREATE TABLE IF NOT EXISTS registros (
  id      SERIAL PRIMARY KEY,
  item_id INTEGER REFERENCES items(id),
  persona TEXT NOT NULL,            -- Registrado por
  monto   NUMERIC(14,2),
  fecha   TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO items (nombre, detalle, categoria, cantidad) VALUES
  ('Ana Torres', 'Auxiliar administrativa', 'Administrativo', 120),
  ('Luis Fernández', 'Docente de planta', 'Académico', 136),
  ('Marta Jiménez', 'Analista de nómina', 'Talento humano', 128),
  ('Pedro Salazar', 'Técnico de mantenimiento', 'Servicios generales', 144);
