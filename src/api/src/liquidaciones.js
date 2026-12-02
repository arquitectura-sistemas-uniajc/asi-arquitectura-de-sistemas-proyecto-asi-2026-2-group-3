function fechaValida(fecha) {
  if (typeof fecha !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    return false;
  }
  const parsed = new Date(`${fecha}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === fecha;
}

function validarPeriodo(desde, hasta) {
  if (!fechaValida(desde) || !fechaValida(hasta)) {
    return "desde y hasta deben ser fechas válidas con formato YYYY-MM-DD";
  }
  if (desde > hasta) {
    return "desde no puede ser posterior a hasta";
  }
  return null;
}

async function prepararLiquidacion(pool, desde, hasta) {
  const errorPeriodo = validarPeriodo(desde, hasta);
  if (errorPeriodo) {
    throw new TypeError(errorPeriodo);
  }

  const cliente = await pool.connect();
  let transaccionIniciada = false;

  try {
    await cliente.query("BEGIN");
    transaccionIniciada = true;

    const insertada = await cliente.query(
      `INSERT INTO liquidaciones (periodo_inicio, periodo_fin)
       VALUES ($1::date, $2::date)
       ON CONFLICT (periodo_inicio, periodo_fin) DO NOTHING
       RETURNING id, periodo_inicio, periodo_fin, estado, creada_en`,
      [desde, hasta]
    );

    let liquidacion = insertada.rows[0];
    const reutilizada = !liquidacion;

    if (reutilizada) {
      const existente = await cliente.query(
        `SELECT id, periodo_inicio, periodo_fin, estado, creada_en
           FROM liquidaciones
          WHERE periodo_inicio = $1::date AND periodo_fin = $2::date
          FOR UPDATE`,
        [desde, hasta]
      );
      liquidacion = existente.rows[0];
      if (!liquidacion) {
        throw new Error("No se encontró la liquidación después de detectar el periodo existente");
      }
    } else {
      await cliente.query(
        `INSERT INTO liquidacion_empleados (liquidacion_id, empleado_id, horas, estado)
         SELECT $1, i.id, COALESCE(SUM(r.monto), 0)::numeric, 'PREPARADO'
           FROM items i
           LEFT JOIN registros r
             ON r.item_id = i.id
            AND r.fecha >= $2::date
            AND r.fecha < ($3::date + INTERVAL '1 day')
          GROUP BY i.id
         ON CONFLICT (liquidacion_id, empleado_id) DO NOTHING`,
        [liquidacion.id, desde, hasta]
      );
    }

    const detalle = await cliente.query(
      `SELECT le.empleado_id, i.nombre, le.horas, le.estado
         FROM liquidacion_empleados le
         JOIN items i ON i.id = le.empleado_id
        WHERE le.liquidacion_id = $1
        ORDER BY le.empleado_id`,
      [liquidacion.id]
    );

    await cliente.query("COMMIT");
    transaccionIniciada = false;

    return {
      reutilizada,
      liquidacion: {
        id: liquidacion.id,
        periodoInicio: liquidacion.periodo_inicio,
        periodoFin: liquidacion.periodo_fin,
        estado: liquidacion.estado,
        creadaEn: liquidacion.creada_en,
      },
      empleados: detalle.rows.map((empleado) => ({
        empleadoId: empleado.empleado_id,
        nombre: empleado.nombre,
        horas: Number(empleado.horas),
        estado: empleado.estado,
      })),
    };
  } catch (error) {
    if (transaccionIniciada) {
      try {
        await cliente.query("ROLLBACK");
      } catch (errorRollback) {
        console.error("No se pudo revertir la preparación de liquidación:", errorRollback);
      }
    }
    throw error;
  } finally {
    cliente.release();
  }
}

module.exports = { prepararLiquidacion, validarPeriodo };
