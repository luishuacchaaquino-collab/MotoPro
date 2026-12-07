const { getPool, hashPassword } = require('./pg-auth');

class Invalid extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const pool = () => getPool();
const query = (sql, values = []) => pool().query(sql, values);
const rows = async (sql, values) => (await query(sql, values)).rows;
const first = async (sql, values) => (await rows(sql, values))[0] || null;
const ok = { success: true };

function text(value, length) {
  const result = String(value ?? '').trim();
  if (result.length > length) throw new Invalid(`Máximo permitido: ${length} caracteres.`);
  return result;
}

function number(value, { integer = false, min = 0, max = 99999999.99 } = {}) {
  const parsed = value === '' || value == null ? 0 : Number(value);
  if (!Number.isFinite(parsed) || (integer && !Number.isInteger(parsed)) ||
      parsed < min || parsed > max) throw new Invalid('Valor numérico inválido.');
  return parsed;
}

const id = value => number(value, { integer: true, min: 1, max: 2147483647 });
const units = value => number(value, { integer: true, max: 2147483647 });

function date(value) {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Invalid('Fecha inválida.');
  const parsed = new Date(value);
  if (Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new Invalid('Fecha inválida.');
  }
  return value;
}

const range = filters => [date(filters.desde), date(filters.hasta)];
const dateRange = field => `($1::date IS NULL OR ${field} >= $1::date)
  AND ($2::date IS NULL OR ${field} < $2::date + 1)`;

async function transaction(work) {
  const client = await pool().connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

// Identificadores internos constantes. Todos los valores de la petición son parámetros.
async function save(table, key, columns, values, recordId, client = pool()) {
  const names = columns.join(', ');
  const placeholders = values.map((_, index) => '$' + (index + 1));
  const result = recordId
    ? await client.query(`UPDATE motopro.${table} SET ${columns.map((name, index) => name + ' = ' + placeholders[index]).join(', ')}
        WHERE ${key} = $${values.length + 1} RETURNING ${key}`, [...values, id(recordId)])
    : await client.query(`INSERT INTO motopro.${table} (${names}) VALUES (${placeholders.join(', ')}) RETURNING ${key}`, values);
  if (!result.rowCount) throw new Invalid('El registro ya no existe.', 404);
  return result.rows[0][key];
}

async function remove(table, key, recordId, client = pool()) {
  const result = await client.query(`DELETE FROM motopro.${table} WHERE ${key} = $1`, [id(recordId)]);
  if (!result.rowCount) throw new Invalid('El registro ya no existe.', 404);
  return ok;
}

const repos = {
  getRoles: () => rows('SELECT id_rol, descripcion FROM motopro.rol ORDER BY id_rol'),
  getTiposMovimiento: () => rows('SELECT * FROM motopro.tipomovimiento ORDER BY id_tipo_movimiento'),
  getMetodosPago: () => rows('SELECT * FROM motopro.metodopago ORDER BY id_metodo_pago'),
  getClientes: () => rows(`SELECT c.*, count(m.id_movimiento)::integer AS total_visitas
    FROM motopro.cliente c LEFT JOIN motopro.movimiento m USING (id_cliente)
    GROUP BY c.id_cliente ORDER BY c.id_cliente DESC`),
  async saveCliente(body) {
    await save('cliente', 'id_cliente', ['placa','nombre','apellidos','dni','telefono'],
      [text(body.placa,15).toUpperCase(),text(body.nombre,100),text(body.apellidos,100),
        text(body.dni,15),text(body.telefono,20)], body.id_cliente);
    return ok;
  },
  deleteCliente: key => remove('cliente', 'id_cliente', key),
  getConsumibles: () => rows('SELECT id_consumible, nombre, precio_compra::float8, precio_venta::float8, stock FROM motopro.consumibles ORDER BY stock, id_consumible'),
  async saveConsumible(body) {
    await save('consumibles', 'id_consumible', ['nombre','precio_compra','precio_venta','stock'],
      [text(body.nombre,150),number(body.precio_compra),number(body.precio_venta),units(body.stock)], body.id_consumible);
    return ok;
  },
  async restockConsumible(body) {
    const count = units(body.cantidad ?? 5);
    if (count < 1) throw new Invalid('Ingresa una cantidad mayor a cero.');
    const result = await query('UPDATE motopro.consumibles SET stock = stock + $1 WHERE id_consumible = $2',
      [count, id(body.id_consumible)]);
    if (!result.rowCount) throw new Invalid('Repuesto inexistente.', 404);
    return ok;
  },
  deleteConsumible: key => remove('consumibles', 'id_consumible', key),
  getServicios: () => rows('SELECT id_servicio, nombre_servicio, precio_sugerido::float8 FROM motopro.servicios ORDER BY id_servicio'),
  async saveServicio(body) {
    await save('servicios', 'id_servicio', ['nombre_servicio','precio_sugerido'],
      [text(body.nombre_servicio,150), number(body.precio_sugerido)], body.id_servicio);
    return ok;
  },
  deleteServicio: key => remove('servicios', 'id_servicio', key),

  getEmpleados: () => rows(`SELECT e.*, r.descripcion AS rol, u.id_usuario, u.nombre_usuario
    FROM motopro.empleado e JOIN motopro.rol r USING (id_rol)
    LEFT JOIN motopro.usuario u USING (id_empleado) ORDER BY e.id_empleado`),
  async saveEmpleado(body, actor) {
    const username = text(body.nombre_usuario,50);
    const password = typeof body.contrasena === 'string' ? body.contrasena : '';
    const userRole = id(body.id_rol);
    if (Number(body.id_empleado) === actor.id_empleado && userRole !== actor.id_rol) {
      throw new Invalid('Tu cuenta activa debe conservar su rol.');
    }
    if (password && (password.length < 12 || password.length > 256)) {
      throw new Invalid('La contraseña debe tener de 12 a 256 caracteres.');
    }
    return transaction(async client => {
      const employee = await save('empleado', 'id_empleado', ['id_rol','nombre','apellidos','estado_seguro'],
        [userRole,text(body.nombre,100),text(body.apellidos,100),text(body.estado_seguro,50) || 'Activo SCTR'],
        body.id_empleado,client);
      if (username) {
        const prior = (await client.query('SELECT id_usuario FROM motopro.usuario WHERE id_empleado = $1', [employee])).rows[0];
        if (!prior && !password) throw new Invalid('Define una contraseña para el usuario nuevo.');
        const columns = ['id_empleado','nombre_usuario'];
        const values = [employee,username];
        if (password) {
          columns.push('contrasena');
          values.push(await hashPassword(password));
        }
        await save('usuario','id_usuario',columns,values,prior?.id_usuario,client);
      }
      return ok;
    });
  },
  deleteEmpleado(employee, actor) {
    if (id(employee) === actor.id_empleado) throw new Invalid('Tu cuenta activa no se puede eliminar.');
    return transaction(async client => {
      await client.query('DELETE FROM motopro.usuario WHERE id_empleado = $1', [id(employee)]);
      return remove('empleado','id_empleado',employee,client);
    });
  }
};

const cajaSelect = `SELECT s.*, a.nombre_usuario AS usuario_apertura, c.nombre_usuario AS usuario_cierre
  FROM motopro.cajasesion s JOIN motopro.usuario a ON a.id_usuario = s.id_usuario_apertura
  LEFT JOIN motopro.usuario c ON c.id_usuario = s.id_usuario_cierre`;

async function lockedBox(client, boxId) {
  const result = await client.query('SELECT * FROM motopro.cajasesion WHERE id_caja_sesion = $1 FOR UPDATE', [id(boxId)]);
  const box = result.rows[0];
  if (box?.estado !== 'Abierta') throw new Invalid('La sesión de caja no está abierta.', 409);
  return box;
}

// El efectivo de la operación proviene del detalle de venta o del egreso registrado.
const efectivo = `CASE WHEN v.id_tipo_movimiento IN (3, 4) THEN -abs(v.total_ganancia_real)
                        WHEN v.total_cobrado_cliente = 0 THEN v.total_ganancia_real
                        ELSE v.total_cobrado_cliente END`;

repos.getCajaActiva = () => first(`${cajaSelect} WHERE s.estado = 'Abierta' ORDER BY s.id_caja_sesion DESC LIMIT 1`);
repos.getCajasHistorial = filters => rows(`${cajaSelect} WHERE ${dateRange('s.fecha_apertura')} ORDER BY s.id_caja_sesion DESC`, range(filters));
repos.abrirCaja = async (body, actor) => {
  await query(`INSERT INTO motopro.cajasesion (id_usuario_apertura, monto_inicial, monto_esperado)
    VALUES ($1, $2, $2)`, [actor.id_usuario, number(body.monto_inicial)]);
  return ok;
};
repos.cerrarCaja = (body, actor) => transaction(async client => {
  const box = await lockedBox(client, body.id_caja_sesion);
  const real = number(body.monto_real);
  await client.query(`
    WITH efectivo AS (
      SELECT coalesce(sum(${efectivo}), 0) AS neto
      FROM motopro.movimiento_reporte v WHERE v.id_caja_sesion = $1 AND v.id_metodo_pago = 1
    )
    UPDATE motopro.cajasesion s SET id_usuario_cierre = $2,
      fecha_cierre = CURRENT_TIMESTAMP AT TIME ZONE 'America/Lima', monto_real = $3,
      monto_esperado = s.monto_inicial + efectivo.neto,
      diferencia = $3 - (s.monto_inicial + efectivo.neto),
      observaciones = $4, estado = 'Cerrada'
    FROM efectivo WHERE s.id_caja_sesion = $1`,
    [box.id_caja_sesion, actor.id_usuario, real, text(body.observaciones, 255)]);
  return ok;
});

repos.getMovimientos = filters => rows(`SELECT id_movimiento,id_caja_sesion,fecha,id_tipo_movimiento,
    categoria,actividad_descripcion,id_usuario,id_cliente,id_metodo_pago,
    total_ganancia_real::float8,evidencia_url,placa,cliente_nombre,cliente_apellidos,
    metodo_pago,tipo_movimiento,nombre_usuario,total_servicios::float8,
    total_consumibles_venta::float8,total_consumibles_costo::float8
    FROM motopro.movimiento_reporte WHERE ${dateRange('fecha')} ORDER BY id_movimiento DESC`, range(filters));

repos.createMovimiento = (body, actor) => transaction(async client => {
  const box = await lockedBox(client, body.id_caja_sesion);
  const kind = id(body.id_tipo_movimiento ?? 1);
  const payment = id(body.id_metodo_pago ?? 1);
  const services = Array.isArray(body.servicios) ? body.servicios : [];
  const supplies = Array.isArray(body.consumibles) ? [...body.consumibles] : [];
  if (services.length + supplies.length > 150) throw new Invalid('Demasiados detalles en una operación.');
  if ([3,4].includes(kind) && (services.length || supplies.length)) {
    throw new Invalid('Un egreso o retiro se registra sin artículos de venta.');
  }
  const inserted = await client.query(`INSERT INTO motopro.movimiento
    (id_caja_sesion,id_tipo_movimiento,categoria,actividad_descripcion,id_usuario,id_cliente,id_metodo_pago,evidencia_url)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id_movimiento`,
    [box.id_caja_sesion,kind,text(body.categoria || 'Servicio',50),text(body.actividad_descripcion,255),
      actor.id_usuario,body.id_cliente ? id(body.id_cliente) : null,payment,text(body.evidencia_url,500) || null]);
  const movement = inserted.rows[0].id_movimiento;
  for (const service of services) {
    await client.query(`INSERT INTO motopro.detalle_movimiento_servicio (id_movimiento,id_servicio,precio_cobrado)
      VALUES ($1,$2,$3)`, [movement,id(service.id_servicio),number(service.precio_cobrado)]);
  }
  supplies.sort((a,b) => id(a.id_consumible) - id(b.id_consumible));
  for (const supply of supplies) {
    const supplyId = id(supply.id_consumible);
    const quantity = units(supply.cantidad ?? 1);
    if (!quantity) throw new Invalid('La cantidad de repuesto debe ser positiva.');
    const item = (await client.query('SELECT stock FROM motopro.consumibles WHERE id_consumible = $1 FOR UPDATE', [supplyId])).rows[0];
    if (!item || item.stock < quantity) throw new Invalid('Stock insuficiente para completar la orden.', 409);
    await client.query(`INSERT INTO motopro.detalle_movimiento_consumible
      (id_movimiento,id_consumible,cantidad,subtotal_compra,subtotal_venta)
      SELECT $1,id_consumible,$2::integer,precio_compra*($2::integer),precio_venta*($2::integer)
      FROM motopro.consumibles WHERE id_consumible = $3`, [movement,quantity,supplyId]);
  }
  const amount = number(body.total_ganancia_real, { min: -99999999.99 });
  await client.query(`UPDATE motopro.movimiento SET total_ganancia_real =
      CASE WHEN $2 IN (3,4) THEN -abs($3::numeric)
           WHEN v.total_cobrado_cliente = 0 THEN $3::numeric
           ELSE v.total_cobrado_cliente - v.total_consumibles_costo END
    FROM motopro.movimiento_reporte v WHERE movimiento.id_movimiento = $1 AND v.id_movimiento = $1`,
    [movement,kind,amount]);
  return { success: true, id_movimiento: movement };
});

repos.deleteMovimiento = recordId => transaction(async client => {
  const key = id(recordId);
  const found = (await client.query('SELECT id_caja_sesion FROM motopro.movimiento WHERE id_movimiento = $1',[key])).rows[0];
  if (!found) throw new Invalid('Movimiento inexistente.', 404);
  await lockedBox(client, found.id_caja_sesion);
  const details = (await client.query(`SELECT id_consumible,sum(cantidad)::int AS cantidad
    FROM motopro.detalle_movimiento_consumible WHERE id_movimiento = $1
    GROUP BY id_consumible ORDER BY id_consumible`, [key])).rows;
  const removed = await remove('movimiento','id_movimiento',key,client);
  for (const detail of details) {
    await client.query('UPDATE motopro.consumibles SET stock = stock + $1 WHERE id_consumible = $2',
      [detail.cantidad, detail.id_consumible]);
  }
  return removed;
});

repos.getMovimientoDetalle = async key => {
  const values = [id(key)];
  const [servicios, consumibles] = await Promise.all([
    rows(`SELECT d.id_detalle_servicio,d.id_movimiento,d.id_servicio,d.precio_cobrado::float8,
      s.nombre_servicio,s.precio_sugerido::float8 FROM motopro.detalle_movimiento_servicio d
      JOIN motopro.servicios s USING (id_servicio) WHERE d.id_movimiento = $1`, values),
    rows(`SELECT d.id_detalle_consumible,d.id_movimiento,d.id_consumible,d.cantidad,
      d.subtotal_compra::float8,d.subtotal_venta::float8,c.nombre AS consumible_nombre,
      c.precio_compra::float8,c.precio_venta::float8 FROM motopro.detalle_movimiento_consumible d
      JOIN motopro.consumibles c USING (id_consumible) WHERE d.id_movimiento = $1`, values)
  ]);
  return { servicios, consumibles };
};

repos.getDashboardStats = async filters => {
  const values = range(filters);
  const [stats, metodos] = await Promise.all([
    first(`SELECT
      coalesce(sum(total_cobrado_cliente) FILTER (WHERE id_tipo_movimiento NOT IN (3,4)),0)::float8 AS total_ingresos_brutos,
      coalesce(sum(total_consumibles_costo),0)::float8 AS total_costo_consumibles,
      coalesce(sum(abs(total_ganancia_real)) FILTER (WHERE id_tipo_movimiento IN (3,4)),0)::float8 AS total_gastos_operativos,
      coalesce(sum(total_ganancia_real),0)::float8 AS total_ganancia_liquida,
      count(*)::integer AS total_operaciones,
      (SELECT count(*)::integer FROM motopro.cliente) AS total_clientes,
      (SELECT count(*)::integer FROM motopro.consumibles) AS total_repuestos,
      (SELECT count(*)::integer FROM motopro.consumibles WHERE stock <= 5) AS total_stock_critico,
      (SELECT count(*)::integer FROM motopro.servicios) AS total_servicios
      FROM motopro.movimiento_reporte WHERE ${dateRange('fecha')}`, values),
    rows(`SELECT mp.descripcion,count(m.id_movimiento)::integer AS cantidad,
      coalesce(sum(m.total_ganancia_real),0)::float8 AS total
      FROM motopro.metodopago mp LEFT JOIN motopro.movimiento m
        ON m.id_metodo_pago = mp.id_metodo_pago AND ${dateRange('m.fecha')}
      GROUP BY mp.id_metodo_pago, mp.descripcion ORDER BY mp.id_metodo_pago`, values)
  ]);
  return { stats, metodos };
};

module.exports = { repos, Invalid };
