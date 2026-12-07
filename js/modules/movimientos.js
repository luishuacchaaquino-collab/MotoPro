/**
 * MOTOPRO ENTERPRISE - MOVIMIENTOS & CONSULTAS MODULE
 * Gestión de órdenes de trabajo de taller, ventas y filtros avanzados por fecha
 * Filtros soportados: Todo, Hoy, Ayer, Esta Semana, Semana Pasada, Mensual, Por Día, Por Lapso
 */

const MovimientosModule = {
  todosMovimientos: [],
  movimientosFiltrados: [],

  // Estado del filtro actual
  filtroActual: {
    preset: 'todos',
    dia: '',
    mes: '',
    desde: '',
    hasta: '',
    busqueda: '',
    tipo: '',
    metodo: ''
  },

  async init() {
    this.initDefaultDates();
    await this.loadMovimientos();
  },

  // Inicializar fechas por defecto en selectores
  initDefaultDates() {
    const hoy = new Date();
    const hoyStr = this.formatDateISO(hoy);
    const mesStr = this.formatMonthISO(hoy);

    const inputDia = document.getElementById('filtroFechaDia');
    if (inputDia && !inputDia.value) inputDia.value = hoyStr;

    const inputMes = document.getElementById('filtroFechaMes');
    if (inputMes && !inputMes.value) inputMes.value = mesStr;

    const inputDesde = document.getElementById('filtroFechaDesde');
    if (inputDesde && !inputDesde.value) {
      // 7 días atrás por defecto si abren lapso
      const sieteAtras = new Date(hoy);
      sieteAtras.setDate(sieteAtras.getDate() - 7);
      inputDesde.value = this.formatDateISO(sieteAtras);
    }

    const inputHasta = document.getElementById('filtroFechaHasta');
    if (inputHasta && !inputHasta.value) inputHasta.value = hoyStr;
  },

  formatDateISO(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  },

  formatMonthISO(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  },

  // Cargar órdenes desde SQL Server
  async loadMovimientos() {
    try {
      const tbody = document.getElementById('tablaMovimientosBody');
      if (tbody) {
        tbody.innerHTML = `<tr><td colspan="8" class="text-center py-8 text-slate-400"><i class="fa-solid fa-spinner fa-spin mr-2 text-orange-500"></i> Consultando registros en SQL Server...</td></tr>`;
      }

      const movs = await API.getMovimientos();
      this.todosMovimientos = movs || [];
      this.filtrarTabla();
    } catch (err) {
      console.error('Error cargando movimientos:', err);
      App.toast('Error consultando órdenes de SQL Server', 'error');
    }
  },

  // Seleccionar preset rápido (chips o select)
  setPresetPeriodo(preset) {
    this.filtroActual.preset = preset;

    const selectEl = document.getElementById('filtroMovPeriodo');
    if (selectEl) selectEl.value = preset;

    this.updateChipStyles(preset);
    this.updateInputVisibility(preset);
    this.filtrarTabla();
  },

  // Cambio desde el <select>
  onPeriodoChange() {
    const selectEl = document.getElementById('filtroMovPeriodo');
    const preset = selectEl ? selectEl.value : 'todos';
    this.filtroActual.preset = preset;

    this.updateChipStyles(preset);
    this.updateInputVisibility(preset);
    this.filtrarTabla();
  },

  // Actualizar estilos activos de los chips
  updateChipStyles(activePreset) {
    const chips = document.querySelectorAll('.date-chip');
    chips.forEach(chip => {
      chip.className = 'date-chip px-3 py-1 rounded-full text-xs font-medium bg-slate-800/90 text-slate-300 border border-slate-700 hover:bg-slate-700 hover:text-white transition';
    });

    const activeChip = document.getElementById(`chip-${activePreset}`);
    if (activeChip) {
      activeChip.className = 'date-chip px-3 py-1 rounded-full text-xs font-semibold bg-orange-600/20 text-orange-400 border border-orange-500/50 glow-orange hover:bg-orange-600 hover:text-white transition';
    }
  },

  // Mostrar u ocultar campos de fecha según el modo elegido
  updateInputVisibility(preset) {
    const contDia = document.getElementById('filtroContenedorDia');
    const contMes = document.getElementById('filtroContenedorMes');
    const contDesde = document.getElementById('filtroContenedorDesde');
    const contHasta = document.getElementById('filtroContenedorHasta');

    if (!contDia || !contMes || !contDesde || !contHasta) return;

    // Resetear visibilidad
    contDia.classList.add('hidden');
    contMes.classList.add('hidden');
    contDesde.classList.add('hidden');
    contHasta.classList.add('hidden');

    if (preset === 'dia_especifico') {
      contDia.classList.remove('hidden');
    } else if (preset === 'mes_especifico') {
      contMes.classList.remove('hidden');
    } else if (preset === 'lapso') {
      contDesde.classList.remove('hidden');
      contHasta.classList.remove('hidden');
    }
  },

  // Calcular rango de fechas para el preset activo
  calcularRangoFechas() {
    const preset = this.filtroActual.preset || 'todos';
    const hoy = new Date();
    let desdeStr = null;
    let hastaStr = null;
    let etiquetaPeriodo = 'Todo el Historial';

    switch (preset) {
      case 'hoy': {
        const hoyStr = this.formatDateISO(hoy);
        desdeStr = hoyStr;
        hastaStr = hoyStr;
        etiquetaPeriodo = `Hoy (${hoy.toLocaleDateString('es-PE')})`;
        break;
      }
      case 'ayer': {
        const ayer = new Date(hoy);
        ayer.setDate(ayer.getDate() - 1);
        const ayerStr = this.formatDateISO(ayer);
        desdeStr = ayerStr;
        hastaStr = ayerStr;
        etiquetaPeriodo = `Ayer (${ayer.toLocaleDateString('es-PE')})`;
        break;
      }
      case 'esta_semana': {
        // Semana actual de Lunes a Domingo
        const diaSemana = hoy.getDay(); // 0 es domingo
        const diffAlLunes = diaSemana === 0 ? -6 : 1 - diaSemana;
        const lunes = new Date(hoy);
        lunes.setDate(hoy.getDate() + diffAlLunes);

        const domingo = new Date(lunes);
        domingo.setDate(lunes.getDate() + 6);

        desdeStr = this.formatDateISO(lunes);
        hastaStr = this.formatDateISO(domingo);
        etiquetaPeriodo = `Esta Semana (${lunes.toLocaleDateString('es-PE')} al ${domingo.toLocaleDateString('es-PE')})`;
        break;
      }
      case 'semana_pasada': {
        const diaSemana = hoy.getDay();
        const diffAlLunes = diaSemana === 0 ? -6 : 1 - diaSemana;
        const lunesPasado = new Date(hoy);
        lunesPasado.setDate(hoy.getDate() + diffAlLunes - 7);

        const domingoPasado = new Date(lunesPasado);
        domingoPasado.setDate(lunesPasado.getDate() + 6);

        desdeStr = this.formatDateISO(lunesPasado);
        hastaStr = this.formatDateISO(domingoPasado);
        etiquetaPeriodo = `Semana Pasada (${lunesPasado.toLocaleDateString('es-PE')} al ${domingoPasado.toLocaleDateString('es-PE')})`;
        break;
      }
      case 'este_mes': {
        const y = hoy.getFullYear();
        const m = hoy.getMonth();
        const primerDia = new Date(y, m, 1);
        const ultimoDia = new Date(y, m + 1, 0);

        desdeStr = this.formatDateISO(primerDia);
        hastaStr = this.formatDateISO(ultimoDia);
        const nombreMes = hoy.toLocaleDateString('es-PE', { month: 'long', year: 'numeric' });
        etiquetaPeriodo = `Este Mes (${nombreMes.charAt(0).toUpperCase() + nombreMes.slice(1)})`;
        break;
      }
      case 'mes_pasado': {
        const y = hoy.getFullYear();
        const m = hoy.getMonth() - 1;
        const primerDia = new Date(y, m, 1);
        const ultimoDia = new Date(y, m + 1, 0);

        desdeStr = this.formatDateISO(primerDia);
        hastaStr = this.formatDateISO(ultimoDia);
        const nombreMes = primerDia.toLocaleDateString('es-PE', { month: 'long', year: 'numeric' });
        etiquetaPeriodo = `Mes Pasado (${nombreMes.charAt(0).toUpperCase() + nombreMes.slice(1)})`;
        break;
      }
      case 'dia_especifico': {
        const val = document.getElementById('filtroFechaDia')?.value;
        if (val) {
          desdeStr = val;
          hastaStr = val;
          const [anio, mes, dia] = val.split('-');
          etiquetaPeriodo = `Día ${dia}/${mes}/${anio}`;
        } else {
          etiquetaPeriodo = 'Día Específico (Sin selección)';
        }
        break;
      }
      case 'mes_especifico': {
        const val = document.getElementById('filtroFechaMes')?.value;
        if (val) {
          const [anioStr, mesStr] = val.split('-');
          const anio = parseInt(anioStr);
          const mes = parseInt(mesStr) - 1;
          const primerDia = new Date(anio, mes, 1);
          const ultimoDia = new Date(anio, mes + 1, 0);

          desdeStr = this.formatDateISO(primerDia);
          hastaStr = this.formatDateISO(ultimoDia);
          const nombreMes = primerDia.toLocaleDateString('es-PE', { month: 'long', year: 'numeric' });
          etiquetaPeriodo = `Mes de ${nombreMes.charAt(0).toUpperCase() + nombreMes.slice(1)}`;
        } else {
          etiquetaPeriodo = 'Mes Específico (Sin selección)';
        }
        break;
      }
      case 'lapso': {
        const d = document.getElementById('filtroFechaDesde')?.value;
        const h = document.getElementById('filtroFechaHasta')?.value;
        desdeStr = d || null;
        hastaStr = h || null;

        if (d && h) {
          etiquetaPeriodo = `Lapso: ${d} al ${h}`;
        } else if (d) {
          etiquetaPeriodo = `Desde: ${d}`;
        } else if (h) {
          etiquetaPeriodo = `Hasta: ${h}`;
        } else {
          etiquetaPeriodo = 'Lapso Personalizado (Todo)';
        }
        break;
      }
      case 'todos':
      default:
        desdeStr = null;
        hastaStr = null;
        etiquetaPeriodo = 'Todo el Historial';
        break;
    }

    return { desdeStr, hastaStr, etiquetaPeriodo };
  },

  // Filtrado reactivo en tiempo real
  filtrarTabla() {
    const busq = (document.getElementById('filtroMovBusqueda')?.value || '').toLowerCase().trim();
    const tipo = (document.getElementById('filtroMovTipo')?.value || '').toLowerCase();
    const metodo = (document.getElementById('filtroMovMetodo')?.value || '').toLowerCase();

    const { desdeStr, hastaStr, etiquetaPeriodo } = this.calcularRangoFechas();

    // Actualizar badges visuales
    const lblPeriodo = document.getElementById('resumenPeriodoLabel');
    if (lblPeriodo) lblPeriodo.innerText = etiquetaPeriodo;

    const badgeActivo = document.getElementById('filtroActivoBadge');
    if (badgeActivo) badgeActivo.innerText = `Filtro: ${etiquetaPeriodo}`;

    // Filtrar lista
    this.movimientosFiltrados = this.todosMovimientos.filter(m => {
      // 1. Filtro por Fecha
      if (desdeStr || hastaStr) {
        if (!m.fecha) return false;
        const movDate = new Date(m.fecha);
        if (isNaN(movDate.getTime())) return false;
        const movDateStr = this.formatDateISO(movDate);

        if (desdeStr && movDateStr < desdeStr) return false;
        if (hastaStr && movDateStr > hastaStr) return false;
      }

      // 2. Filtro por Búsqueda (Placa, Cliente, Actividad, Categoría, Mecánico)
      if (busq) {
        const placa = (m.placa || '').toLowerCase();
        const cli = `${m.cliente_nombre || ''} ${m.cliente_apellidos || ''}`.toLowerCase();
        const act = (m.actividad_descripcion || '').toLowerCase();
        const cat = (m.categoria || '').toLowerCase();
        const usr = (m.nombre_usuario || '').toLowerCase();

        const match = placa.includes(busq) || cli.includes(busq) || act.includes(busq) || cat.includes(busq) || usr.includes(busq);
        if (!match) return false;
      }

      // 3. Filtro por Tipo de Movimiento
      if (tipo) {
        const tipoMov = (m.tipo_movimiento || '').toLowerCase();
        if (!tipoMov.includes(tipo)) return false;
      }

      // 4. Filtro por Método de Pago
      if (metodo) {
        const met = (m.metodo_pago || '').toLowerCase();
        if (!met.includes(metodo)) return false;
      }

      return true;
    });

    // Actualizar métricas del resumen financiero
    this.actualizarResumenKPIs(this.movimientosFiltrados);

    // Renderizar filas de la tabla
    this.renderTabla(this.movimientosFiltrados);
  },

  // Recalcular métricas del balance filtrado
  actualizarResumenKPIs(lista) {
    let facturadoTotal = 0;
    let costoTotal = 0;
    let gastosTotal = 0;
    let gananciaTotal = 0;

    lista.forEach(m => {
      const ganancia = parseFloat(m.total_ganancia_real || 0);
      const serv = parseFloat(m.total_servicios || 0);
      const consVenta = parseFloat(m.total_consumibles_venta || 0);
      const consCosto = parseFloat(m.total_consumibles_costo || 0);
      const facturado = (serv + consVenta) > 0 ? (serv + consVenta) : Math.max(0, ganancia);

      facturadoTotal += facturado;
      costoTotal += consCosto;

      if (ganancia < 0 || m.id_tipo_movimiento === 2) {
        gastosTotal += Math.abs(ganancia);
      }

      gananciaTotal += ganancia;
    });

    const elOps = document.getElementById('resumenTotalOps');
    if (elOps) elOps.innerText = `${lista.length} órdenes`;

    const elFact = document.getElementById('resumenTotalFacturado');
    if (elFact) elFact.innerText = `S/ ${facturadoTotal.toFixed(2)}`;

    const elCosto = document.getElementById('resumenTotalCosto');
    if (elCosto) elCosto.innerText = `S/ ${costoTotal.toFixed(2)}`;

    const elGastos = document.getElementById('resumenTotalGastos');
    if (elGastos) elGastos.innerText = `S/ ${gastosTotal.toFixed(2)}`;

    const elGanancia = document.getElementById('resumenGananciaReal');
    if (elGanancia) {
      elGanancia.innerText = `S/ ${gananciaTotal.toFixed(2)}`;
      elGanancia.className = `text-base font-black font-mono mt-1 ${gananciaTotal >= 0 ? 'text-emerald-300' : 'text-red-400'}`;
    }

    const elConteo = document.getElementById('tablaConteoRegistros');
    if (elConteo) elConteo.innerText = lista.length;
  },

  // Renderizar filas en la tabla HTML
  renderTabla(lista) {
    const tbody = document.getElementById('tablaMovimientosBody');
    if (!tbody) return;

    if (!lista || lista.length === 0) {
      const { etiquetaPeriodo } = this.calcularRangoFechas();
      tbody.innerHTML = `
        <tr>
          <td colspan="8" class="text-center py-10 px-4">
            <div class="flex flex-col items-center justify-center text-slate-400 gap-2">
              <i class="fa-regular fa-calendar-xmark text-3xl text-orange-400"></i>
              <p class="font-bold text-slate-300 text-sm">No se encontraron órdenes para el período seleccionado:</p>
              <p class="text-xs text-orange-400/90 font-mono bg-slate-900 px-3 py-1 rounded-full border border-slate-800">${etiquetaPeriodo}</p>
              <button onclick="MovimientosModule.limpiarFiltros()" class="mt-2 text-xs bg-slate-800 hover:bg-slate-700 text-white font-semibold px-3 py-1.5 rounded-lg border border-slate-700 transition flex items-center gap-1.5">
                <i class="fa-solid fa-arrows-rotate"></i> Restablecer Filtros
              </button>
            </div>
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = lista.map(m => {
      const fechaObj = new Date(m.fecha);
      const fechaStr = !isNaN(fechaObj.getTime())
        ? fechaObj.toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
        : (m.fecha || 'Sin fecha');

      const esIngreso = parseFloat(m.total_ganancia_real || 0) >= 0;
      const totalFacturado = (parseFloat(m.total_servicios || 0) + parseFloat(m.total_consumibles_venta || 0));
      const montoTotal = totalFacturado > 0 ? totalFacturado : Math.abs(parseFloat(m.total_ganancia_real || 0));
      const ganancia = parseFloat(m.total_ganancia_real || 0);

      const clienteStr = m.placa ? `
        <div class="flex items-center gap-2">
          <span class="px-2 py-0.5 rounded bg-slate-800 text-orange-400 font-mono font-bold text-xs border border-slate-700">${m.placa}</span>
          <span class="text-white font-medium truncate max-w-[140px]">${m.cliente_nombre || ''} ${m.cliente_apellidos || ''}</span>
        </div>
      ` : '<span class="text-slate-400 italic">Venta mostrador / Sin cliente</span>';

      let metodoColor = 'bg-slate-800 text-slate-300';
      if (m.metodo_pago === 'Efectivo') metodoColor = 'bg-emerald-950 text-emerald-400 border border-emerald-800';
      if (m.metodo_pago === 'Yape') metodoColor = 'bg-purple-950 text-purple-300 border border-purple-800';
      if (m.metodo_pago === 'Plin') metodoColor = 'bg-cyan-950 text-cyan-300 border border-cyan-800';
      if (m.metodo_pago === 'Transferencia Bancaria') metodoColor = 'bg-orange-950 text-orange-300 border border-orange-800';
      if (m.metodo_pago === 'Tarjeta') metodoColor = 'bg-pink-950 text-pink-300 border border-pink-800';

      return `
        <tr class="hover:bg-slate-800/40 transition">
          <td class="py-3 px-4 font-mono font-bold text-slate-400">#${m.id_movimiento}</td>
          <td class="py-3 px-4 text-slate-300 font-mono text-xs whitespace-nowrap">
            <i class="fa-regular fa-clock text-[10px] text-slate-500 mr-1"></i>${fechaStr}
          </td>
          <td class="py-3 px-4">${clienteStr}</td>
          <td class="py-3 px-4">
            <p class="font-bold text-white text-xs truncate max-w-xs">${m.categoria || 'Servicio'}</p>
            <p class="text-[11px] text-slate-400 truncate max-w-xs">${m.actividad_descripcion || ''}</p>
          </td>
          <td class="py-3 px-4 text-center">
            <span class="px-2.5 py-0.5 rounded text-[11px] font-semibold ${metodoColor}">
              ${m.metodo_pago || 'Efectivo'}
            </span>
          </td>
          <td class="py-3 px-4 text-right font-mono font-bold text-white">
            S/ ${montoTotal.toFixed(2)}
          </td>
          <td class="py-3 px-4 text-right font-mono font-bold ${esIngreso ? 'text-emerald-400' : 'text-red-400'}">
            ${esIngreso ? '+' : ''}S/ ${ganancia.toFixed(2)}
          </td>
          <td class="py-3 px-4 text-center whitespace-nowrap">
            <div class="flex items-center justify-center gap-1.5">
              <button onclick="MovimientosModule.verDetalle(${m.id_movimiento})" class="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-400 transition" title="Ver desglose detallado de la orden">
                <i class="fa-solid fa-eye text-xs"></i>
              </button>
              <button onclick="MovimientosModule.anularMovimiento(${m.id_movimiento})" class="p-1.5 rounded-lg bg-slate-800 hover:bg-red-950 text-slate-400 hover:text-red-400 transition" title="Anular orden">
                <i class="fa-solid fa-trash-can text-xs"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  },

  // Limpiar filtros y regresar a vista general
  limpiarFiltros() {
    this.filtroActual.preset = 'todos';

    const selPeriodo = document.getElementById('filtroMovPeriodo');
    if (selPeriodo) selPeriodo.value = 'todos';

    const inpBusq = document.getElementById('filtroMovBusqueda');
    if (inpBusq) inpBusq.value = '';

    const selTipo = document.getElementById('filtroMovTipo');
    if (selTipo) selTipo.value = '';

    const selMetodo = document.getElementById('filtroMovMetodo');
    if (selMetodo) selMetodo.value = '';

    this.updateChipStyles('todos');
    this.updateInputVisibility('todos');
    this.filtrarTabla();
    App.toast('Filtros restablecidos al historial completo', 'info');
  },

  // Exportar la consulta filtrada a CSV (Excel compatible)
  exportarCSV() {
    if (!this.movimientosFiltrados || this.movimientosFiltrados.length === 0) {
      App.toast('No hay registros para exportar con los filtros actuales', 'warning');
      return;
    }

    const { etiquetaPeriodo } = this.calcularRangoFechas();

    const headers = [
      'ID Orden',
      'Fecha',
      'Placa',
      'Cliente',
      'Categoria',
      'Descripcion Actividad',
      'Metodo de Pago',
      'Total Servicios (S/)',
      'Venta Consumibles (S/)',
      'Costo Consumibles (S/)',
      'Monto Total (S/)',
      'Ganancia Real (S/)'
    ];

    const rows = this.movimientosFiltrados.map(m => {
      const fecha = new Date(m.fecha).toLocaleString('es-PE');
      const placa = m.placa || 'N/A';
      const cli = `${m.cliente_nombre || ''} ${m.cliente_apellidos || ''}`.trim() || 'Venta mostrador';
      const cat = (m.categoria || '').replace(/"/g, '""');
      const act = (m.actividad_descripcion || '').replace(/"/g, '""');
      const met = m.metodo_pago || 'Efectivo';
      const serv = parseFloat(m.total_servicios || 0).toFixed(2);
      const cVenta = parseFloat(m.total_consumibles_venta || 0).toFixed(2);
      const cCosto = parseFloat(m.total_consumibles_costo || 0).toFixed(2);
      const totalFac = (parseFloat(m.total_servicios || 0) + parseFloat(m.total_consumibles_venta || 0));
      const montoTotal = (totalFac > 0 ? totalFac : Math.abs(parseFloat(m.total_ganancia_real || 0))).toFixed(2);
      const ganancia = parseFloat(m.total_ganancia_real || 0).toFixed(2);

      return [
        m.id_movimiento,
        `"${fecha}"`,
        `"${placa}"`,
        `"${cli}"`,
        `"${cat}"`,
        `"${act}"`,
        `"${met}"`,
        serv,
        cVenta,
        cCosto,
        montoTotal,
        ganancia
      ].join(';');
    });

    const csvContent = '\uFEFF' + headers.join(';') + '\n' + rows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safePeriodo = etiquetaPeriodo.replace(/[^a-zA-Z0-9_-]/g, '_');
    a.download = `consultas_motopro_${safePeriodo}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    App.toast(`Exportadas ${this.movimientosFiltrados.length} órdenes a CSV exitosamente`, 'success');
  },

  // Imprimir reporte de la consulta activa
  imprimirReporte() {
    window.print();
  },

  // Modal de Detalle
  async verDetalle(idMov) {
    try {
      const mov = this.todosMovimientos.find(m => m.id_movimiento === idMov);
      const detalle = await API.getMovimientoDetalle(idMov);

      const modal = document.getElementById('modalDetalleOrden');
      const titulo = document.getElementById('detalleOrdenTitulo');
      const contenedor = document.getElementById('detalleOrdenContenido');

      if (!modal || !contenedor) return;

      titulo.innerHTML = `<i class="fa-solid fa-receipt text-orange-400"></i> Desglose de Orden #${idMov} (${mov ? mov.categoria : ''})`;

      let htmlServicios = '<p class="text-xs text-slate-500 italic">No se aplicaron servicios de mano de obra en esta orden.</p>';
      if (detalle.servicios && detalle.servicios.length > 0) {
        htmlServicios = `
          <div class="space-y-1.5">
            ${detalle.servicios.map(s => `
              <div class="flex items-center justify-between p-2 rounded bg-slate-950/60 border border-slate-800 text-xs">
                <span class="text-white font-medium">${s.nombre_servicio}</span>
                <span class="font-mono text-purple-300 font-bold">S/ ${parseFloat(s.precio_cobrado).toFixed(2)}</span>
              </div>
            `).join('')}
          </div>
        `;
      }

      let htmlConsumibles = '<p class="text-xs text-slate-500 italic">No se despacharon repuestos en esta orden.</p>';
      if (detalle.consumibles && detalle.consumibles.length > 0) {
        htmlConsumibles = `
          <div class="space-y-1.5">
            ${detalle.consumibles.map(c => `
              <div class="flex items-center justify-between p-2 rounded bg-slate-950/60 border border-slate-800 text-xs">
                <div>
                  <span class="text-white font-medium">${c.consumible_nombre}</span>
                  <span class="text-[10px] text-slate-400 ml-2">Cant: <strong>${c.cantidad}</strong> &bull; Costo Unit: S/ ${parseFloat(c.precio_compra).toFixed(2)}</span>
                </div>
                <div class="text-right">
                  <span class="font-mono text-emerald-400 font-bold">S/ ${parseFloat(c.subtotal_venta).toFixed(2)}</span>
                  <p class="text-[10px] text-slate-400">Ganancia: S/ ${(parseFloat(c.subtotal_venta) - parseFloat(c.subtotal_compra)).toFixed(2)}</p>
                </div>
              </div>
            `).join('')}
          </div>
        `;
      }

      const totalFacturado = mov ? (parseFloat(mov.total_servicios || 0) + parseFloat(mov.total_consumibles_venta || 0)) : 0;
      const gananciaReal = mov ? parseFloat(mov.total_ganancia_real || 0) : 0;

      contenedor.innerHTML = `
        <div class="space-y-4">
          <!-- Info Cabecera -->
          <div class="p-3 rounded-xl bg-slate-950 border border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <span class="text-slate-400 block text-[10px] uppercase font-bold">Fecha / Hora</span>
              <span class="font-mono text-white font-bold">${mov ? new Date(mov.fecha).toLocaleString('es-PE') : '-'}</span>
            </div>
            <div>
              <span class="text-slate-400 block text-[10px] uppercase font-bold">Cliente / Placa</span>
              <span class="text-orange-400 font-bold font-mono">${mov && mov.placa ? mov.placa : 'Mostrador'}</span>
              <span class="text-slate-300 block truncate">${mov ? `${mov.cliente_nombre || ''} ${mov.cliente_apellidos || ''}` : ''}</span>
            </div>
            <div>
              <span class="text-slate-400 block text-[10px] uppercase font-bold">Método Pago</span>
              <span class="text-emerald-400 font-semibold">${mov ? mov.metodo_pago : '-'}</span>
            </div>
            <div>
              <span class="text-slate-400 block text-[10px] uppercase font-bold">Atendido por</span>
              <span class="text-white font-medium">${mov ? mov.nombre_usuario : '-'}</span>
            </div>
          </div>

          <!-- Servicios -->
          <div>
            <h4 class="text-xs font-bold text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-2">
              <i class="fa-solid fa-wrench text-purple-400"></i> Servicios Aplicados (Mano de Obra)
            </h4>
            ${htmlServicios}
          </div>

          <!-- Consumibles -->
          <div>
            <h4 class="text-xs font-bold text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-2">
              <i class="fa-solid fa-boxes-stacked text-amber-400"></i> Repuestos & Insumos Utilizados
            </h4>
            ${htmlConsumibles}
          </div>

          <!-- Resumen Total -->
          <div class="p-4 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
            <div>
              <p class="text-xs text-slate-400 font-bold uppercase">Facturación Total Cobrada</p>
              <p class="text-xl font-mono font-bold text-white">S/ ${totalFacturado.toFixed(2)}</p>
            </div>
            <div class="text-right">
              <p class="text-xs text-slate-400 font-bold uppercase">Ganancia Líquida del Taller</p>
              <p class="text-xl font-mono font-black ${gananciaReal >= 0 ? 'text-emerald-400' : 'text-red-400'}">
                ${gananciaReal >= 0 ? '+' : ''}S/ ${gananciaReal.toFixed(2)}
              </p>
            </div>
          </div>
        </div>
      `;

      modal.classList.remove('hidden');
    } catch (err) {
      console.error('Error cargando detalle:', err);
      App.toast('No se pudo cargar el desglose de la orden', 'error');
    }
  },

  // Anular orden
  async anularMovimiento(idMov) {
    if (!confirm(`¿Estás seguro de anular la orden #${idMov}? Esta acción eliminará los detalles asociados de SQL Server.`)) {
      return;
    }

    try {
      await API.eliminarMovimiento(idMov);
      App.toast(`Orden #${idMov} anulada correctamente`, 'success');
      await this.loadMovimientos();
      App.refreshCajaStatus();
    } catch (err) {
      console.error('Error anulando orden:', err);
      App.toast(err.message || 'Error anulando orden', 'error');
    }
  }
};
