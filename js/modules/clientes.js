/**
 * MOTOPRO ENTERPRISE - CLIENTES & FLOTAS MODULE
 * Directorio y gestión de motocicletas en SQL Server
 */

const ClientesModule = {
  todosClientes: [],

  async init() {
    await this.loadClientes();
  },

  async loadClientes() {
    try {
      const data = await API.getClientes();
      this.todosClientes = data || [];
      this.renderTabla(this.todosClientes);
    } catch (err) {
      console.error('Error cargando clientes:', err);
      App.toast('Error cargando padrón de clientes', 'error');
    }
  },

  filtrar() {
    const q = (document.getElementById('filtroClientes')?.value || '').toLowerCase().trim();
    if (!q) {
      this.renderTabla(this.todosClientes);
      return;
    }
    const filtrados = this.todosClientes.filter(c => {
      const placa = (c.placa || '').toLowerCase();
      const nom = `${c.nombre || ''} ${c.apellidos || ''}`.toLowerCase();
      const dni = (c.dni || '').toLowerCase();
      return placa.includes(q) || nom.includes(q) || dni.includes(q);
    });
    this.renderTabla(filtrados);
  },

  renderTabla(lista) {
    const tbody = document.getElementById('tablaClientesBody');
    if (!tbody) return;

    if (!lista || lista.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-center py-8 text-slate-500">No se encontraron clientes registrados en SQL Server.</td></tr>`;
      return;
    }

    tbody.innerHTML = lista.map(c => `
      <tr class="hover:bg-slate-800/40 transition">
        <td class="py-3 px-4">
          <span class="px-2.5 py-1 rounded bg-slate-950 text-cyan-400 font-mono font-bold text-xs border border-cyan-800/60 shadow-sm">
            ${c.placa}
          </span>
        </td>
        <td class="py-3 px-4 font-semibold text-white">
          ${c.nombre} ${c.apellidos || ''}
        </td>
        <td class="py-3 px-4 font-mono text-slate-300 text-xs">
          ${c.dni || 'Sin documento'}
        </td>
        <td class="py-3 px-4 text-slate-300 text-xs">
          ${c.telefono ? `<a href="https://wa.me/${c.telefono.replace(/\D/g, '')}" target="_blank" class="hover:text-emerald-400 flex items-center gap-1.5"><i class="fa-brands fa-whatsapp text-emerald-500"></i> ${c.telefono}</a>` : '-'}
        </td>
        <td class="py-3 px-4 text-center">
          <span class="px-2 py-0.5 rounded-full text-xs font-bold bg-cyan-950 text-cyan-300 border border-cyan-800">
            ${c.total_visitas || 0} órdenes
          </span>
        </td>
        <td class="py-3 px-4 text-center whitespace-nowrap">
          <div class="flex items-center justify-center gap-1.5">
            <button onclick="ModalsModule.editarCliente(${c.id_cliente})" class="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-400 transition" title="Editar cliente">
              <i class="fa-solid fa-pen-to-square text-xs"></i>
            </button>
            <button onclick="ClientesModule.eliminarCliente(${c.id_cliente})" class="p-1.5 rounded-lg bg-slate-800 hover:bg-red-950 text-slate-400 hover:text-red-400 transition" title="Eliminar cliente">
              <i class="fa-solid fa-trash-can text-xs"></i>
            </button>
          </div>
        </td>
      </tr>
    `).join('');
  },

  async eliminarCliente(idCli) {
    if (!confirm('¿Desea eliminar este cliente de la base de datos SQL Server?')) return;
    try {
      await API.eliminarCliente(idCli);
      App.toast('Cliente eliminado correctamente', 'success');
      await this.loadClientes();
    } catch (err) {
      App.toast(err.message || 'Error eliminando cliente', 'error');
    }
  }
};
