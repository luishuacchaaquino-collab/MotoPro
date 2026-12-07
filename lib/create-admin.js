const { escapeLiteral } = require('pg');
const { createPool, hashPassword } = require('./pg-auth');

async function main() {
  const password = process.env.MOTOPRO_INITIAL_PASSWORD;
  const rolePassword = process.env.MOTOPRO_DB_ROLE_PASSWORD;
  if (!password || password.length < 12 || !rolePassword || rolePassword.length < 20) {
    throw new Error('Se requieren contraseñas de al menos 12 caracteres para el usuario y 20 para el rol.');
  }
  const digest = await hashPassword(password);
  const pool = createPool(process.env.MOTOPRO_ADMIN_URL);
  try {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT pg_advisory_xact_lock(hashtext('motopro:admin-bootstrap'))");
      const existing = await client.query("SELECT 1 FROM motopro.usuario WHERE lower(nombre_usuario) = 'admin'");
      if (existing.rowCount) throw new Error('El usuario admin ya existe.');
      await client.query('CREATE ROLE motopro_api LOGIN PASSWORD ' + escapeLiteral(rolePassword));
      await client.query('GRANT USAGE ON SCHEMA motopro TO motopro_api');
      await client.query('GRANT SELECT ON motopro.usuario, motopro.empleado, motopro.rol TO motopro_api');
      const role = await client.query('SELECT id_rol FROM motopro.rol WHERE id_rol = 1');
      if (!role.rowCount) throw new Error('Falta el rol administrador del esquema inicial.');
      const employee = await client.query(
        'INSERT INTO motopro.empleado (id_rol, nombre, apellidos) VALUES ($1, $2, $3) RETURNING id_empleado',
        [1, 'Administrador', 'MotoPro']);
      await client.query(
        'INSERT INTO motopro.usuario (id_empleado, nombre_usuario, contrasena) VALUES ($1, $2, $3)',
        [employee.rows[0].id_empleado, 'admin', digest]);
      await client.query('COMMIT');
      console.log('Se crearon el usuario admin y el rol de conexión motopro_api.');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}

main().catch(error => {
  console.error(error.code ? `PostgreSQL devolvió ${error.code}. Revisa la conexión y el estado del esquema.` : error.message);
  process.exitCode = 1;
});
