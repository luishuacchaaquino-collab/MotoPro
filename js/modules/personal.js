/**
 * MOTOPRO ENTERPRISE - PERSONAL & USUARIOS MODULE
 * Gestión de equipo técnico y credenciales en SQL Server
 */

const PersonalModule = {
  todosEmpleados: [],

  async init() {
    await this.loadPersonal();
  },

  async loadPersonal() {
    try {
      const data = await API.getEmpleados();
      this.todosEmpleados = data || [];
      this.renderGrid(this.todosEmpleados);
    } catch (err) {
      console.error('Error cargando colaboradores:', err);
      App.toast('Error cargando personal del taller', 'error');
    }
  },

  renderGrid(lista) {
    const contenedor = document.getElementById('gridPersonal');
    if (!contenedor) return;

    if (!lista || lista.length === 0) {
      contenedor.innerHTML = `<div class="col-span-full text-center py-8 text-slate-500">No hay personal registrado en SQL Server.</div>`;
      return;
    }

    contenedor.innerHTML = lista.map(e => {
      let rolBadge = 'bg-slate-800 text-slate-300 border-slate-700';
      if (e.id_rol === 1) rolBadge = 'bg-orange-950 text-orange-400 border-orange-800';
      if (e.id_rol === 2) rolBadge = 'bg-blue-950 text-blue-400 border-blue-800';
      if (e.id_rol === 3) rolBadge = 'bg-emerald-950 text-emerald-400 border-emerald-800';

      const iniciales = `${(e.nombre || '').charAt(0)}${(e.apellidos || '').charAt(0)}`.toUpperCase();

      return `
        <div class="glass-card p-5 rounded-xl border border-slate-800 flex flex-col justify-between hover:border-pink-600/40 transition">
          <div>
            <div class="flex items-center justify-between mb-3">
              <div class="w-12 h-12 rounded-xl bg-pink-600/20 text-pink-400 flex items-center justify-center font-bold text-lg border border-pink-500/30">
                ${iniciales}
              </div>
              <span class="px-2.5 py-0.5 rounded text-[11px] font-bold border ${rolBadge}">
                ${e.rol || 'Técnico'}
              </span>
            </div>
            <h4 class="text-base font-bold text-white">${e.nombre} ${e.apellidos}</h4>
            <p class="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
              <i class="fa-solid fa-user-tag text-pink-400"></i> Usuario: <strong class="text-white">${e.nombre_usuario || 'Sin usuario'}</strong>
            </p>
            <div class="mt-3 p-2 rounded-lg bg-slate-950/70 border border-slate-800/80 text-[11px] text-slate-300 flex items-center gap-2">
              <i class="fa-solid fa-shield-halved text-emerald-400"></i>
              <span class="truncate">${e.estado_seguro || 'Sin seguro asignado'}</span>
            </div>
          </div>
          <div class="pt-4 border-t border-slate-800/80 flex items-center justify-end gap-2 mt-4">
            <button onclick="ModalsModule.editarPersonal(${e.id_empleado})" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-pink-400 text-xs font-semibold transition flex items-center gap-1">
              <i class="fa-solid fa-pen-to-square"></i> Editar
            </button>
            <button onclick="PersonalModule.eliminarEmpleado(${e.id_empleado})" class="p-1.5 rounded-lg bg-slate-800 hover:bg-red-950 text-slate-400 hover:text-red-400 transition" title="Eliminar colaborador">
              <i class="fa-solid fa-trash-can text-xs"></i>
            </button>
          </div>
        </div>
      `;
    }).join('');
  },

  async eliminarEmpleado(idEmp) {
    if (!confirm('¿Desea eliminar a este colaborador de la base de datos SQL Server?')) return;
    try {
      await API.eliminarEmpleado(idEmp);
      App.toast('Colaborador eliminado con éxito', 'success');
      await this.loadPersonal();
    } catch (err) {
      App.toast(err.message || 'Error eliminando colaborador', 'error');
    }
  }
};
