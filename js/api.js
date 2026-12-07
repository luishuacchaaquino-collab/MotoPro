/**
 * MOTOPRO ENTERPRISE - API CLIENT
 * Comunicación HTTP directa con el backend SQL Server (PRACTICASO2)
 */

const API = {
  baseUrl: '/api',

  async request(endpoint, options = {}) {
    try {
      const url = `${this.baseUrl}${endpoint}`;
      const response = await fetch(url, {
        headers: {
          'Content-Type': 'application/json',
          ...(options.headers || {})
        },
        ...options
      });

      if (!response.ok) {
        let errorMsg = 'Error en la petición al servidor';
        try {
          const errData = await response.json();
          errorMsg = errData.error || errData.message || errorMsg;
        } catch (_) {}
        throw new Error(errorMsg);
      }

      return await response.json();
    } catch (err) {
      console.error(`[API Error] en ${endpoint}:`, err);
      throw err;
    }
  },

  // --- AUTENTICACIÓN DE USUARIOS DE LA BASE DE DATOS ---
  login(nombre_usuario, contrasena) {
    return this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ nombre_usuario, contrasena })
    });
  },

  getUsuariosLogin() {
    return this.request('/auth/usuarios');
  },

  verifySession(id_usuario) {
    return this.request('/auth/verify', {
      method: 'POST',
      body: JSON.stringify({ id_usuario })
    });
  },

  // Estado del servidor y BD
  getStatus() {
    return this.request('/status');
  },

  // Reinicializar / Inyectar datos reales
  seedDatabase() {
    return this.request('/seed', { method: 'POST' });
  },

  // Métricas financieras reales para Dashboard con filtros de fecha opcionales
  getDashboardStats(filters = {}) {
    const params = new URLSearchParams();
    if (filters.desde) params.append('desde', filters.desde);
    if (filters.hasta) params.append('hasta', filters.hasta);
    const q = params.toString() ? `?${params.toString()}` : '';
    return this.request(`/dashboard/stats${q}`);
  },

  // Catálogos
  getRoles() {
    return this.request('/roles');
  },

  getTiposMovimiento() {
    return this.request('/tipos-movimiento');
  },

  getMetodosPago() {
    return this.request('/metodos-pago');
  },

  // Clientes
  getClientes() {
    return this.request('/clientes');
  },

  guardarCliente(clienteData) {
    return this.request('/clientes', {
      method: 'POST',
      body: JSON.stringify(clienteData)
    });
  },

  eliminarCliente(id) {
    return this.request(`/clientes/${id}`, { method: 'DELETE' });
  },

  // Consumibles / Repuestos
  getConsumibles() {
    return this.request('/consumibles');
  },

  guardarConsumible(consumibleData) {
    return this.request('/consumibles', {
      method: 'POST',
      body: JSON.stringify(consumibleData)
    });
  },

  reabastecerConsumible(id, cantidad = 5) {
    return this.request('/consumibles/reabastecer', {
      method: 'POST',
      body: JSON.stringify({ id_consumible: id, cantidad })
    });
  },

  eliminarConsumible(id) {
    return this.request(`/consumibles/${id}`, { method: 'DELETE' });
  },

  // Servicios
  getServicios() {
    return this.request('/servicios');
  },

  guardarServicio(servicioData) {
    return this.request('/servicios', {
      method: 'POST',
      body: JSON.stringify(servicioData)
    });
  },

  eliminarServicio(id) {
    return this.request(`/servicios/${id}`, { method: 'DELETE' });
  },

  // Empleados y Usuarios
  getEmpleados() {
    return this.request('/empleados');
  },

  guardarEmpleado(empleadoData) {
    return this.request('/empleados', {
      method: 'POST',
      body: JSON.stringify(empleadoData)
    });
  },

  eliminarEmpleado(id) {
    return this.request(`/empleados/${id}`, { method: 'DELETE' });
  },

  // Caja
  getCajaActiva() {
    return this.request('/cajas/activa');
  },

  getCajasHistorial(filters = {}) {
    const params = new URLSearchParams();
    if (filters.desde) params.append('desde', filters.desde);
    if (filters.hasta) params.append('hasta', filters.hasta);
    const q = params.toString() ? `?${params.toString()}` : '';
    return this.request(`/cajas/historial${q}`);
  },

  abrirCaja(datos) {
    return this.request('/cajas/abrir', {
      method: 'POST',
      body: JSON.stringify(datos)
    });
  },

  cerrarCaja(datos) {
    return this.request('/cajas/cerrar', {
      method: 'POST',
      body: JSON.stringify(datos)
    });
  },

  // Movimientos & Órdenes con soporte de filtros por fecha
  getMovimientos(filters = {}) {
    const params = new URLSearchParams();
    if (filters.desde) params.append('desde', filters.desde);
    if (filters.hasta) params.append('hasta', filters.hasta);
    const q = params.toString() ? `?${params.toString()}` : '';
    return this.request(`/movimientos${q}`);
  },

  guardarMovimiento(movimientoData) {
    return this.request('/movimientos', {
      method: 'POST',
      body: JSON.stringify(movimientoData)
    });
  },

  eliminarMovimiento(id) {
    return this.request(`/movimientos/${id}`, { method: 'DELETE' });
  },

  getMovimientoDetalle(id) {
    return this.request(`/movimientos/detalle/${id}`);
  }
};
