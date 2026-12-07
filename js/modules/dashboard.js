/**
 * MOTOPRO ENTERPRISE - DASHBOARD MODULE
 * Gráficos y métricas financieras en tiempo real con datos de SQL Server
 * Soporte de filtros por fecha: Hoy, Esta semana, Este mes, Mes anterior, Lapso personalizado
 */

const DashboardModule = {
  chartFinanciero: null,
  chartMetodosPago: null,
  filtroActual: {
    preset: 'todos',
    desde: null,
    hasta: null
  },

  async init() {
    // Fecha en banner
    const fechaEl = document.getElementById('currentDateStr');
    if (fechaEl) {
      const hoy = new Date();
      fechaEl.innerText = hoy.toLocaleDateString('es-PE', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
    }

    this.initDefaultDates();
    await this.loadStats();
  },

  initDefaultDates() {
    const hoy = new Date();
    const hoyStr = this.formatDateISO(hoy);
    const sieteAtras = new Date(hoy);
    sieteAtras.setDate(sieteAtras.getDate() - 7);

    const inputDesde = document.getElementById('dashFechaDesde');
    if (inputDesde && !inputDesde.value) inputDesde.value = this.formatDateISO(sieteAtras);

    const inputHasta = document.getElementById('dashFechaHasta');
    if (inputHasta && !inputHasta.value) inputHasta.value = hoyStr;
  },

  formatDateISO(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  },

  onPeriodoChange() {
    const sel = document.getElementById('dashFiltroPeriodo');
    const preset = sel ? sel.value : 'todos';
    this.filtroActual.preset = preset;

    const contLapso = document.getElementById('dashContenedorLapso');
    if (contLapso) {
      if (preset === 'lapso') {
        contLapso.classList.remove('hidden');
      } else {
        contLapso.classList.add('hidden');
      }
    }

    this.calcularYRecargar();
  },

  aplicarFiltroLapso() {
    const d = document.getElementById('dashFechaDesde')?.value;
    const h = document.getElementById('dashFechaHasta')?.value;
    this.filtroActual.desde = d || null;
    this.filtroActual.hasta = h || null;
    this.loadStats();
  },

  calcularYRecargar() {
    const preset = this.filtroActual.preset;
    const hoy = new Date();
    let desde = null;
    let hasta = null;
    let label = 'Analizando: Todo el Historial';

    switch (preset) {
      case 'hoy': {
        const hoyStr = this.formatDateISO(hoy);
        desde = hoyStr;
        hasta = hoyStr;
        label = `Analizando: Hoy (${hoy.toLocaleDateString('es-PE')})`;
        break;
      }
      case 'esta_semana': {
        const diaSemana = hoy.getDay();
        const diffAlLunes = diaSemana === 0 ? -6 : 1 - diaSemana;
        const lunes = new Date(hoy);
        lunes.setDate(hoy.getDate() + diffAlLunes);
        const domingo = new Date(lunes);
        domingo.setDate(lunes.getDate() + 6);

        desde = this.formatDateISO(lunes);
        hasta = this.formatDateISO(domingo);
        label = `Analizando: Esta Semana (${lunes.toLocaleDateString('es-PE')} al ${domingo.toLocaleDateString('es-PE')})`;
        break;
      }
      case 'este_mes': {
        const y = hoy.getFullYear();
        const m = hoy.getMonth();
        const primerDia = new Date(y, m, 1);
        const ultimoDia = new Date(y, m + 1, 0);

        desde = this.formatDateISO(primerDia);
        hasta = this.formatDateISO(ultimoDia);
        const mesStr = hoy.toLocaleDateString('es-PE', { month: 'long', year: 'numeric' });
        label = `Analizando: Este Mes (${mesStr})`;
        break;
      }
      case 'mes_pasado': {
        const y = hoy.getFullYear();
        const m = hoy.getMonth() - 1;
        const primerDia = new Date(y, m, 1);
        const ultimoDia = new Date(y, m + 1, 0);

        desde = this.formatDateISO(primerDia);
        hasta = this.formatDateISO(ultimoDia);
        const mesStr = primerDia.toLocaleDateString('es-PE', { month: 'long', year: 'numeric' });
        label = `Analizando: Mes Pasado (${mesStr})`;
        break;
      }
      case 'lapso': {
        const d = document.getElementById('dashFechaDesde')?.value;
        const h = document.getElementById('dashFechaHasta')?.value;
        desde = d || null;
        hasta = h || null;
        label = `Analizando Lapso: ${d || '...'} al ${h || '...'}`;
        break;
      }
      case 'todos':
      default:
        desde = null;
        hasta = null;
        label = 'Analizando: Todo el Historial';
        break;
    }

    this.filtroActual.desde = desde;
    this.filtroActual.hasta = hasta;

    const lbl = document.getElementById('dashPeriodoActivoLabel');
    if (lbl) lbl.innerText = label;

    this.loadStats();
  },

  async loadStats() {
    try {
      const filters = {};
      if (this.filtroActual.desde) filters.desde = this.filtroActual.desde;
      if (this.filtroActual.hasta) filters.hasta = this.filtroActual.hasta;

      const data = await API.getDashboardStats(filters);
      const stats = data.stats || {};
      const metodos = data.metodos || [];

      const ingresos = parseFloat(stats.total_ingresos_brutos || 0);
      const costo = parseFloat(stats.total_costo_consumibles || 0);
      const egresos = parseFloat(stats.total_gastos_operativos || 0);
      const ganancia = parseFloat(stats.total_ganancia_liquida || 0);
      const rentabilidad = ingresos > 0 ? ((ganancia / ingresos) * 100).toFixed(1) : 0;

      // Actualizar KPIs principales
      const elIngresos = document.getElementById('kpiIngresosBrutos');
      if (elIngresos) elIngresos.innerText = `S/ ${ingresos.toFixed(2)}`;

      const elCosto = document.getElementById('kpiCostoConsumibles');
      if (elCosto) elCosto.innerText = `S/ ${costo.toFixed(2)}`;

      const elEgresos = document.getElementById('kpiEgresos');
      if (elEgresos) elEgresos.innerText = `S/ ${egresos.toFixed(2)}`;

      const elGanancia = document.getElementById('kpiGananciaReal');
      if (elGanancia) {
        elGanancia.innerText = `S/ ${ganancia.toFixed(2)}`;
        elGanancia.className = `text-2xl sm:text-3xl font-black mt-2 font-mono ${ganancia >= 0 ? 'text-emerald-300' : 'text-red-400'}`;
      }

      const elRent = document.getElementById('kpiRentabilidad');
      if (elRent) elRent.innerText = `${rentabilidad}%`;

      const elOps = document.getElementById('kpiOpsCount');
      if (elOps) elOps.innerText = `${stats.total_operaciones || 0} operaciones`;

      // Resumen secundario
      const elCli = document.getElementById('dashClientesCount');
      if (elCli) elCli.innerText = stats.total_clientes || 0;

      const elRep = document.getElementById('dashRepuestosCount');
      if (elRep) elRep.innerText = stats.total_repuestos || 0;

      const elSrv = document.getElementById('dashServiciosCount');
      if (elSrv) elSrv.innerText = stats.total_servicios || 0;

      // Renderizar Gráficos con los datos del período
      this.renderCharts(ingresos, costo, egresos, ganancia, metodos);

    } catch (err) {
      console.error('Error cargando métricas de dashboard:', err);
      App.toast('No se pudieron obtener métricas en vivo de la BD', 'error');
    }
  },

  renderCharts(ingresos, costo, egresos, ganancia, metodos) {
    // 1. Chart Financiero
    const ctxFin = document.getElementById('chartFinanciero');
    if (ctxFin) {
      if (this.chartFinanciero) {
        this.chartFinanciero.destroy();
      }

      this.chartFinanciero = new Chart(ctxFin, {
        type: 'bar',
        data: {
          labels: ['Facturación Bruta', 'Costo Repuestos', 'Gastos Taller', 'Ganancia Líquida'],
          datasets: [{
            data: [ingresos, costo, egresos, Math.max(0, ganancia)],
            backgroundColor: [
              'rgba(59, 130, 246, 0.85)',
              'rgba(245, 158, 11, 0.85)',
              'rgba(239, 68, 68, 0.85)',
              'rgba(16, 185, 129, 0.85)'
            ],
            borderColor: [
              '#3b82f6',
              '#f59e0b',
              '#ef4444',
              '#10b981'
            ],
            borderWidth: 1.5,
            borderRadius: 8
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (ctx) => ` S/ ${ctx.parsed.y.toFixed(2)}`
              }
            }
          },
          scales: {
            y: {
              grid: { color: 'rgba(51, 65, 85, 0.4)' },
              ticks: {
                color: '#94a3b8',
                callback: (val) => `S/ ${val}`
              }
            },
            x: {
              grid: { display: false },
              ticks: { color: '#cbd5e1' }
            }
          }
        }
      });
    }

    // 2. Chart Métodos de Pago
    const ctxMet = document.getElementById('chartMetodosPago');
    if (ctxMet) {
      if (this.chartMetodosPago) {
        this.chartMetodosPago.destroy();
      }

      const labels = metodos.map(m => m.descripcion);
      const dataVals = metodos.map(m => parseFloat(m.total || 0));
      const colores = [
        '#10b981', // Efectivo
        '#8b5cf6', // Yape
        '#06b6d4', // Plin
        '#f97316', // Transferencia
        '#ec4899'  // Tarjeta
      ];

      this.chartMetodosPago = new Chart(ctxMet, {
        type: 'doughnut',
        data: {
          labels,
          datasets: [{
            data: dataVals.length ? dataVals : [1],
            backgroundColor: colores,
            borderWidth: 2,
            borderColor: '#0f172a'
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '70%',
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (ctx) => ` S/ ${parseFloat(ctx.raw || 0).toFixed(2)}`
              }
            }
          }
        }
      });

      // Leyenda
      const legEl = document.getElementById('metodosPagoLegend');
      if (legEl) {
        legEl.innerHTML = metodos.map((m, idx) => `
          <div class="flex items-center gap-1.5 truncate">
            <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background: ${colores[idx % colores.length]}"></span>
            <span class="truncate text-slate-300 font-medium">${m.descripcion}:</span>
            <strong class="font-mono text-white ml-auto">S/ ${parseFloat(m.total || 0).toFixed(0)}</strong>
          </div>
        `).join('');
      }
    }
  }
};
