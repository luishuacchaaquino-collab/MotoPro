const { endpoint, login, sessionCookie } = require('../../lib/pg-auth');

module.exports = endpoint('POST', async (req, res, send) => {
  let body;
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  } catch {
    return send(400, { success: false, error: 'Solicitud inválida.' });
  }
  const username = typeof body?.nombre_usuario === 'string' ? body.nombre_usuario.trim() : '';
  const password = typeof body?.contrasena === 'string' ? body.contrasena : '';
  if (!username || username.length > 50 || !password || password.length > 256) {
    return send(400, { success: false, error: 'Revisa el usuario y la contraseña.' });
  }
  const user = await login(username, password);
  if (!user) return send(401, { success: false, error: 'Usuario o contraseña incorrectos.' });
  res.setHeader('Set-Cookie', sessionCookie(user.id_usuario));
  return send(200, { success: true, message: 'Autenticación exitosa', user });
});
