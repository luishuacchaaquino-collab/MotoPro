const { endpoint, lookupSession } = require('../lib/pg-auth');
const { repos, Invalid } = require('../lib/pg-operaciones');

const routes = [
  ['GET', /^roles$/, 'getRoles'],
  ['GET', /^tipos-movimiento$/, 'getTiposMovimiento'],
  ['GET', /^metodos-pago$/, 'getMetodosPago'],
  ['GET', /^dashboard\/stats$/, 'getDashboardStats'],
  ['GET', /^clientes$/, 'getClientes'],
  ['POST', /^clientes$/, 'saveCliente'],
  ['DELETE', /^clientes\/(\d+)$/, 'deleteCliente'],
  ['GET', /^consumibles$/, 'getConsumibles'],
  ['POST', /^consumibles$/, 'saveConsumible'],
  ['POST', /^consumibles\/reabastecer$/, 'restockConsumible'],
  ['DELETE', /^consumibles\/(\d+)$/, 'deleteConsumible'],
  ['GET', /^servicios$/, 'getServicios'],
  ['POST', /^servicios$/, 'saveServicio'],
  ['DELETE', /^servicios\/(\d+)$/, 'deleteServicio'],
  ['GET', /^empleados$/, 'getEmpleados'],
  ['POST', /^empleados$/, 'saveEmpleado', true],
  ['DELETE', /^empleados\/(\d+)$/, 'deleteEmpleado', true],
  ['GET', /^cajas\/activa$/, 'getCajaActiva'],
  ['GET', /^cajas\/historial$/, 'getCajasHistorial'],
  ['POST', /^cajas\/abrir$/, 'abrirCaja'],
  ['POST', /^cajas\/cerrar$/, 'cerrarCaja'],
  ['GET', /^movimientos$/, 'getMovimientos'],
  ['POST', /^movimientos$/, 'createMovimiento'],
  ['GET', /^movimientos\/detalle\/(\d+)$/, 'getMovimientoDetalle'],
  ['DELETE', /^movimientos\/(\d+)$/, 'deleteMovimiento', true]
];

async function handle(req, _res, send) {
  const actor = await lookupSession(req);
  if (!actor) return send(401, { error: 'Inicia sesión para continuar.' });
  const url = new URL(req.url, 'http://localhost');
  const path = url.pathname === '/api/operaciones'
    ? String(req.query?.motoproPath || url.searchParams.get('motoproPath') || '')
    : url.pathname.replace(/^\/api\//, '');
  const route = routes.find(([method, pattern]) => method === req.method && pattern.test(path));
  if (!route) return send(404, { error: 'Ruta no disponible.' });
  const [, pattern, action, admin] = route;
  if (admin && actor.id_rol !== 1) return send(403, { error: 'Esta operación requiere el rol administrador.' });
  try {
    let data = pattern.exec(path)[1] || Object.fromEntries(url.searchParams);
    if (req.method === 'POST') {
      data = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      if (!data || typeof data !== 'object' || Array.isArray(data)) {
        return send(400, { error: 'Solicitud inválida.' });
      }
    }
    return send(200, await repos[action](data, actor));
  } catch (error) {
    if (error instanceof Invalid) return send(error.status, { error: error.message });
    if (error instanceof SyntaxError) return send(400, { error: 'Solicitud inválida.' });
    if (error.code === '23505') return send(409, { error: 'Ya existe un registro equivalente o una caja abierta.' });
    if (error.code === '23503') return send(409, { error: 'El registro tiene operaciones asociadas o la referencia no existe.' });
    if (['23514','22001','22003','22P02'].includes(error.code)) {
      return send(400, { error: 'Los datos ingresados no cumplen los límites del registro.' });
    }
    throw error;
  }
}

module.exports = async (req,res) => {
  if (!['GET','POST','DELETE'].includes(req.method)) return endpoint('GET', handle)(req,res);
  return endpoint(req.method, handle)(req,res);
};
