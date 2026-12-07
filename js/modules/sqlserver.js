/**
 * MOTOPRO ENTERPRISE - SQL SERVER MODULE
 * Monitoreo de BD, script DDL y utilidades de base de datos
 */

const SqlServerModule = {
  async init() {
    this.renderSqlScript();
    await this.checkStatus();
  },

  renderSqlScript() {
    const el = document.getElementById('sqlScriptDisplay');
    if (el && typeof SQL_SERVER_SCRIPT !== 'undefined') {
      el.textContent = SQL_SERVER_SCRIPT;
    }
  },

  async checkStatus() {
    try {
      const res = await API.getStatus();
      if (res.status === 'connected') {
        const instEl = document.getElementById('sqlHeaderInstance');
        const titleEl = document.getElementById('sqlConnectionTitle');
        const detEl = document.getElementById('sqlConnectionDetails');
        if (instEl) instEl.textContent = `${res.server} (${res.db})`;
        if (titleEl) {
          titleEl.textContent = res.mode === 'cloud-store'
            ? 'Modo Cloud Store Activo (Vercel Serverless)'
            : 'Conexión SQL Server Activa';
        }
        if (detEl) {
          detEl.textContent = `Servidor: ${res.server} | Base de Datos: ${res.db} | Modo: ${res.mode || 'conectado'}`;
        }
        App.toast(`Conectado a ${res.db} (${res.server})`, 'success');
      }
    } catch (err) {
      App.toast('No se pudo verificar la conexión con el servidor de datos', 'error');
    }
  },

  async reseedDatabase() {
    if (!confirm('¿Desea reinicializar y reinyectar los datos reales de prueba en la base de datos PRACTICASO2? Esta acción restaurará clientes, repuestos y órdenes.')) return;
    try {
      App.toast('Inyectando datos reales en SQL Server...', 'info');
      const res = await API.seedDatabase();
      if (res.success) {
        App.toast('Datos reales inyectados exitosamente', 'success');
        App.refreshCurrentView();
      } else {
        App.toast(res.message || 'Error al inyectar datos', 'error');
      }
    } catch (err) {
      App.toast('Error ejecutando seed en SQL Server', 'error');
    }
  },

  copiarScript() {
    if (typeof SQL_SERVER_SCRIPT !== 'undefined') {
      navigator.clipboard.writeText(SQL_SERVER_SCRIPT).then(() => {
        App.toast('Script T-SQL copiado al portapapeles', 'success');
      }).catch(() => {
        App.toast('No se pudo copiar automáticamente', 'warning');
      });
    }
  }
};
