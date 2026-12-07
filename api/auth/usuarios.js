const { endpoint } = require('../../lib/pg-auth');

// La pantalla de acceso debe permitir escribir el usuario manualmente.
module.exports = endpoint('GET', async (_req, _res, send) => send(200, []));
