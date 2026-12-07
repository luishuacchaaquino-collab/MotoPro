/**
 * MOTOPRO ENTERPRISE - CONSUMIBLES & STOCK MODULE
 * Control de inventario y reabastecimiento en SQL Server
 */

const ConsumiblesModule = {
  todosConsumibles: [],

  async init() {
    await this.loadStock();
  },

  async loadStock() {
    try {
      const data = await API.getConsumibles();
      this.todosConsumibles = data || [];
      this.renderTabla(this.todosConsumibles);
    } catch (err) {
      console.error('Error cargando consumibles:', err);
      App.toast('Error cargando inventario de repuestos', 'error');
    }
  },

  renderTabla(lista) {
    const tbody = document.getElementById('tablaStockBody');
    const banner = document.getElementById('stockAlertBanner');
    if (!tbody) return;

    if (!lista || lista.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="text-center py-8 text-slate-500">No hay repuestos registrados en el catálogo de SQL Server.</td></tr>`;
      return;
    }

    const hayBajoStock = lista.some(c => parseInt(c.stock) <= 5);
    if (banner) {
      if (hayBajoStock) banner.classList.remove('hidden');
      else banner.classList.add('hidden');
    }

    // Actualizar badge en sidebar si existe
    const badgeSidebar = document.getElementById('lowStockBadge');
    if (badgeSidebar) {
      const cantCritica = lista.filter(c => parseInt(c.stock) <= 5).length;
      badgeSidebar.innerText = cantCritica;
      if (cantCritica === 0) badgeSidebar.classList.add('hidden');
      else badgeSidebar.classList.remove('hidden');
    }

    tbody.innerHTML = lista.map(c => {
      const compra = parseFloat(c.precio_compra || 0);
      const venta = parseFloat(c.precio_venta || 0);
      const margen = venta - compra;
      const stock = parseInt(c.stock || 0);
      const esCritico = stock <= 5;

      return `
        <tr class="hover:bg-slate-800/40 transition">
          <td class="py-3 px-4 font-mono font-bold text-slate-400">#${c.id_consumible}</td>
          <td class="py-3 px-4">
            <span class="font-bold text-white text-sm block">${c.nombre}</span>
          </td>
          <td class="py-3 px-4 text-right font-mono text-slate-300">S/ ${compra.toFixed(2)}</td>
          <td class="py-3 px-4 text-right font-mono font-bold text-white">S/ ${venta.toFixed(2)}</td>
          <td class="py-3 px-4 text-right font-mono text-emerald-400 font-bold">+S/ ${margen.toFixed(2)}</td>
          <td class="py-3 px-4 text-center">
            <span class="px-2.5 py-1 rounded-full text-xs font-bold font-mono ${esCritico ? 'bg-red-950 text-red-400 border border-red-800 animate-pulse' : 'bg-emerald-950 text-emerald-300 border border-emerald-800'}">
              ${stock} unidades
            </span>
          </td>
          <td class="py-3 px-4 text-center whitespace-nowrap">
            <div class="flex items-center justify-center gap-1.5">
              <button onclick="ConsumiblesModule.reabastecerRapido(${c.id_consumible})" class="px-2 py-1 rounded bg-slate-800 hover:bg-emerald-900/60 text-emerald-300 border border-emerald-700/60 text-xs font-semibold transition flex items-center gap-1" title="Sumar +5 unidades al stock">
                <i class="fa-solid fa-plus text-[10px]"></i> +5 Stock
              </button>
              <button onclick="ModalsModule.editarConsumible(${c.id_consumible})" class="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-400 transition" title="Editar repuesto">
                <i class="fa-solid fa-pen-to-square text-xs"></i>
              </button>
              <button onclick="ConsumiblesModule.eliminarConsumible(${c.id_consumible})" class="p-1.5 rounded-lg bg-slate-800 hover:bg-red-950 text-slate-400 hover:text-red-400 transition" title="Eliminar repuesto">
                <i class="fa-solid fa-trash-can text-xs"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  },

  async reabastecerRapido(idCons) {
    try {
      await API.reabastecerConsumible(idCons, 5);
      App.toast('Stock reabastecido (+5 unidades) en SQL Server', 'success');
      await this.loadStock();
    } catch (err) {
      App.toast('Error reabasteciendo stock', 'error');
    }
  },

  async eliminarConsumible(idCons) {
    if (!confirm('¿Desea eliminar este repuesto de la base de datos SQL Server?')) return;
    try {
      await API.eliminarConsumible(idCons);
      App.toast('Repuesto eliminado con éxito', 'success');
      await this.loadStock();
    } catch (err) {
      App.toast(err.message || 'Error eliminando repuesto', 'error');
    }
  }
};
