/**
 * MOTOPRO ENTERPRISE - SERVICIOS MODULE
 * Catálogo y tarifario de mano de obra en SQL Server
 */

const ServiciosModule = {
  todosServicios: [],

  async init() {
    await this.loadServicios();
  },

  async loadServicios() {
    try {
      const data = await API.getServicios();
      this.todosServicios = data || [];
      this.renderGrid(this.todosServicios);
    } catch (err) {
      console.error('Error cargando servicios:', err);
      App.toast('Error cargando catálogo de servicios', 'error');
    }
  },

  renderGrid(lista) {
    const contenedor = document.getElementById('gridServicios');
    if (!contenedor) return;

    if (!lista || lista.length === 0) {
      contenedor.innerHTML = `<div class="col-span-full text-center py-8 text-slate-500">No hay servicios registrados en la base de datos SQL Server.</div>`;
      return;
    }

    contenedor.innerHTML = lista.map(s => {
      const precio = parseFloat(s.precio_sugerido || 0);

      return `
        <div class="glass-card p-5 rounded-xl border border-slate-800 flex flex-col justify-between hover:border-purple-600/50 transition">
          <div>
            <div class="flex items-center justify-between mb-2">
              <span class="text-xs font-mono font-bold text-slate-400">#${s.id_servicio}</span>
              <span class="px-2 py-0.5 rounded text-[11px] font-bold bg-purple-950 text-purple-300 border border-purple-800">Mano de Obra</span>
            </div>
            <h4 class="text-base font-bold text-white mb-2 leading-snug">${s.nombre_servicio}</h4>
          </div>
          <div class="pt-4 border-t border-slate-800/80 flex items-center justify-between mt-4">
            <div>
              <span class="text-[11px] text-slate-400 block">Tarifa Sugerida:</span>
              <span class="text-xl font-mono font-black text-purple-400">S/ ${precio.toFixed(2)}</span>
            </div>
            <div class="flex items-center gap-1.5">
              <button onclick="ModalsModule.editarServicio(${s.id_servicio})" class="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-purple-400 transition" title="Editar tarifa">
                <i class="fa-solid fa-pen-to-square text-xs"></i>
              </button>
              <button onclick="ServiciosModule.eliminarServicio(${s.id_servicio})" class="p-2 rounded-lg bg-slate-800 hover:bg-red-950 text-slate-400 hover:text-red-400 transition" title="Eliminar servicio">
                <i class="fa-solid fa-trash-can text-xs"></i>
              </button>
            </div>
          </div>
        </div>
      `;
    }).join('');
  },

  async eliminarServicio(idServ) {
    if (!confirm('¿Desea eliminar este servicio de la base de datos SQL Server?')) return;
    try {
      await API.eliminarServicio(idServ);
      App.toast('Servicio eliminado exitosamente', 'success');
      await this.loadServicios();
    } catch (err) {
      App.toast(err.message || 'Error eliminando servicio', 'error');
    }
  }
};
