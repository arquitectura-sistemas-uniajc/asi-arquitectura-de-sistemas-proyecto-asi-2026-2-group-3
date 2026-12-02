const assert = require("node:assert/strict");
const test = require("node:test");
const { prepararLiquidacion, validarPeriodo } = require("../src/liquidaciones");

function crearPoolFalso({ fallarInsercionDetalle = false } = {}) {
  const estado = {
    liquidacion: null,
    empleados: [{ empleado_id: 4, nombre: "Ana Torres", horas: "7.50", estado: "PREPARADO" }],
    insercionesDetalle: 0,
    rollbacks: 0,
    commits: 0,
    liberado: false,
  };

  return {
    estado,
    async connect() {
      return {
        async query(consulta, parametros = []) {
          const sql = consulta.toLowerCase().replace(/\s+/g, " ").trim();
          if (sql === "begin") return { rows: [] };
          if (sql === "commit") {
            estado.commits += 1;
            return { rows: [] };
          }
          if (sql === "rollback") {
            estado.rollbacks += 1;
            return { rows: [] };
          }
          if (sql.startsWith("insert into liquidaciones")) {
            if (estado.liquidacion) return { rows: [] };
            estado.liquidacion = {
              id: 17,
              periodo_inicio: parametros[0],
              periodo_fin: parametros[1],
              estado: "PREPARADA",
              creada_en: "2026-12-01T00:00:00.000Z",
            };
            return { rows: [estado.liquidacion] };
          }
          if (sql.startsWith("select id, periodo_inicio, periodo_fin, estado, creada_en from liquidaciones")) {
            return { rows: estado.liquidacion ? [estado.liquidacion] : [] };
          }
          if (sql.startsWith("insert into liquidacion_empleados")) {
            if (fallarInsercionDetalle) throw new Error("fallo simulado");
            estado.insercionesDetalle += 1;
            return { rows: [] };
          }
          if (sql.startsWith("select le.empleado_id")) {
            return { rows: estado.empleados };
          }
          throw new Error(`Consulta inesperada: ${consulta}`);
        },
        release() {
          estado.liberado = true;
        },
      };
    },
  };
}

test("valida formato, fechas reales y orden del periodo", () => {
  assert.equal(validarPeriodo("2026-02-28", "2026-02-28"), null);
  assert.equal(validarPeriodo("2024-02-29", "2024-03-01"), null);
  assert.match(validarPeriodo("2026-02-30", "2026-03-01"), /fechas válidas/);
  assert.match(validarPeriodo("01-12-2026", "2026-12-31"), /YYYY-MM-DD/);
  assert.match(validarPeriodo("2026-12-02", "2026-12-01"), /posterior/);
});

test("repetir el periodo reutiliza el lote y no vuelve a insertar el snapshot", async () => {
  const pool = crearPoolFalso();
  const primero = await prepararLiquidacion(pool, "2026-12-01", "2026-12-15");
  const repetido = await prepararLiquidacion(pool, "2026-12-01", "2026-12-15");

  assert.equal(primero.reutilizada, false);
  assert.equal(repetido.reutilizada, true);
  assert.equal(primero.liquidacion.id, repetido.liquidacion.id);
  assert.deepEqual(repetido.empleados, [
    { empleadoId: 4, nombre: "Ana Torres", horas: 7.5, estado: "PREPARADO" },
  ]);
  assert.equal(pool.estado.insercionesDetalle, 1);
  assert.equal(pool.estado.commits, 2);
  assert.equal(pool.estado.liberado, true);
});

test("revierte la transacción si falla la creación del snapshot", async () => {
  const pool = crearPoolFalso({ fallarInsercionDetalle: true });

  await assert.rejects(
    prepararLiquidacion(pool, "2026-12-01", "2026-12-15"),
    /fallo simulado/
  );
  assert.equal(pool.estado.rollbacks, 1);
  assert.equal(pool.estado.commits, 0);
  assert.equal(pool.estado.liberado, true);
});
