const { endpoint, getPool } = require('../lib/pg-auth');

module.exports = endpoint('GET', async (_req, _res, send) => {
  await getPool().query('SELECT 1 FROM motopro.usuario LIMIT 1');
  return send(200, { success: true, database: 'PostgreSQL' });
});
