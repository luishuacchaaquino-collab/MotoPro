const { Pool } = require('pg');
const { createHmac, randomBytes, scrypt, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');

const derive = promisify(scrypt);
const cookieName = 'motopro_session';
const lifetime = 8 * 60 * 60;
let pool;

function createPool(connectionString) {
  if (!connectionString) throw new Error('Falta la conexión PostgreSQL.');
  return new Pool({
    connectionString,
    ssl: {
  rejectUnauthorized: true,
  ca: process.env.SUPABASE_CA_BASE64
    ? Buffer.from(process.env.SUPABASE_CA_BASE64, 'base64').toString('utf8')
    : undefined
},
    max: 2,
    connectionTimeoutMillis: 8000,
    idleTimeoutMillis: 10000,
    statement_timeout: 8000
  });
}

function getPool() {
  if (!pool) pool = createPool(process.env.DATABASE_URL);
  return pool;
}

async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const digest = await derive(password, salt, 64);
  return `scrypt$${salt}$${digest.toString('hex')}`;
}

async function validPassword(password, storedHash) {
  const match = /^scrypt\$([a-f0-9]{32})\$([a-f0-9]{128})$/.exec(storedHash || '');
  if (!match) return false;
  const actual = await derive(password, match[1], 64);
  return timingSafeEqual(actual, Buffer.from(match[2], 'hex'));
}

function sign(payload) {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error('Falta SESSION_SECRET.');
  return createHmac('sha256', secret).update(payload).digest();
}

function sessionCookie(userId) {
  const payload = `${userId}.${Math.floor(Date.now() / 1000) + lifetime}`;
  const token = `${payload}.${sign(payload).toString('hex')}`;
  const secure = process.env.VERCEL || process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${cookieName}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${lifetime}${secure}`;
}

function sessionId(req) {
  const cookies = String(req.headers.cookie || '').split(';').map(cookie => cookie.trim());
  const token = cookies.find(cookie => cookie.startsWith(cookieName + '='));
  const match = /^(\d+)\.(\d+)\.([a-f0-9]{64})$/.exec(token?.slice(cookieName.length + 1) || '');
  if (!match || Number(match[2]) <= Math.floor(Date.now() / 1000)) return null;
  const expected = sign(`${match[1]}.${match[2]}`);
  return timingSafeEqual(expected, Buffer.from(match[3], 'hex')) ? Number(match[1]) : null;
}

const userQuery = `
  SELECT u.id_usuario, u.nombre_usuario, e.id_empleado, e.nombre, e.apellidos,
         e.id_rol, r.descripcion AS rol`;

const joins = `
  FROM motopro.usuario AS u
  JOIN motopro.empleado AS e ON e.id_empleado = u.id_empleado
  JOIN motopro.rol AS r ON r.id_rol = e.id_rol`;

async function login(username, password) {
  const result = await getPool().query(
    `${userQuery}, u.contrasena ${joins}
     WHERE lower(u.nombre_usuario) = lower($1) ORDER BY u.id_usuario LIMIT 2`, [username]);
  const row = result.rows[0];
  if (result.rows.length !== 1 || !await validPassword(password, row.contrasena)) return null;
  const { contrasena, ...user } = row;
  return user;
}

async function lookupSession(req) {
  const id = sessionId(req);
  if (id === null) return null;
  const result = await getPool().query(`${userQuery} ${joins} WHERE u.id_usuario = $1`, [id]);
  return result.rows[0] || null;
}

function endpoint(method, handler) {
  return async (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    const send = (status, body) => {
      res.statusCode = status;
      res.end(JSON.stringify(body));
    };
    if (req.method !== method) {
      res.setHeader('Allow', method);
      return send(405, { error: 'Método no permitido.' });
    }
    try {
      return await handler(req, res, send);
    } catch (error) {
      console.error('MotoPro API:', error.code || error.name);
      return send(500, { error: 'El servidor no pudo completar la solicitud.' });
    }
  };
}

module.exports = { createPool, getPool, hashPassword, login, lookupSession, sessionCookie, endpoint };
