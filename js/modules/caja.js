/**
 * MOTOPRO ENTERPRISE - CAJA MODULE
 * Control de aperturas, arqueo, sesiones y diferencias de caja
 */

const CajaModule = {
  cajaActiva: null,
  todosHistorial: [],

  async init() {
    await this.loadCajaData();
  },

  async loadCajaData() {
    try {
      const [activa, historial, movs] = await Promise.all([
        API.getCajaActiva(),
        API.getCajasHistorial(),
        API.getMovimientos()
      ]);

      this.cajaActiva = activa;
      this.todosHistorial = historial || [];
      App.actualizarCajaHeader(activa);

      this.renderBanner(activa);
      this.renderLiveMetrics(activa, movs);
      this.filtrarHistorial();

    } catch (err) {
      console.error('Error cargando caja:', err);
      App.toast('Error cargando sesiones de caja', 'error');
    }
  },

  onPeriodoChange() {
    const preset = document.getElementById('filtroCajaPeriodo')?.value || 'todos';
    const contLapso = document.getElementById('cajaLapsoContainer');
    if (contLapso) {
      if (preset === 'lapso') {
        contLapso.classList.remove('hidden');
      } else {
        contLapso.classList.add('hidden');
      }
    }
    this.filtrarHistorial();
  },

  filtrarHistorial() {
    const preset = document.getElementById('filtroCajaPeriodo')?.value || 'todos';
    const hoy = new Date();
    const formatISO = (d) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };

    let desde = null;
    let hasta = null;

    if (preset === 'hoy') {
      desde = formatISO(hoy);
      hasta = formatISO(hoy);
    } else if (preset === 'esta_semana') {
      const diaSemana = hoy.getDay();
      const diffAlLunes = diaSemana === 0 ? -6 : 1 - diaSemana;
      const lunes = new Date(hoy);
      lunes.setDate(hoy.getDate() + diffAlLunes);
      const domingo = new Date(lunes);
      domingo.setDate(lunes.getDate() + 6);
      desde = formatISO(lunes);
      hasta = formatISO(domingo);
    } else if (preset === 'este_mes') {
      const primerDia = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
      const ultimoDia = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0);
      desde = formatISO(primerDia);
      hasta = formatISO(ultimoDia);
    } else if (preset === 'lapso') {
      desde = document.getElementById('cajaFechaDesde')?.value || null;
      hasta = document.getElementById('cajaFechaHasta')?.value || null;
    }

    const filtrados = this.todosHistorial.filter(c => {
      if (desde || hasta) {
        if (!c.fecha_apertura) return false;
        const dObj = new Date(c.fecha_apertura);
        if (isNaN(dObj.getTime())) return false;
        const cDate = formatISO(dObj);
        if (desde && cDate < desde) return false;
        if (hasta && cDate > hasta) return false;
      }
      return true;
    });

    this.renderHistorial(filtrados);
  },

  renderBanner(caja) {
    const banner = document.getElementById('cajaStatusBanner');
    if (!banner) return;

    if (caja) {
      const fecha = new Date(caja.fecha_apertura);
      const fechaStr = `${fecha.toLocaleDateString('es-PE')} ${fecha.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}`;

      banner.className = 'p-6 rounded-2xl bg-gradient-to-r from-emerald-950/60 via-slate-900 to-slate-900 border border-emerald-600/50 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6';
      banner.innerHTML = `
        <div class="flex items-start gap-4">
          <div class="w-12 h-12 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-2xl border border-emerald-500/30">
            <i class="fa-solid fa-cash-register"></i>
          </div>
          <div>
            <div class="flex items-center gap-3">
              <h3 class="text-xl font-bold text-white">Sesión de Caja Activa: #${caja.id_caja_sesion}</h3>
              <span class="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">ABIERTA</span>
            </div>
            <p class="text-sm text-slate-300 mt-1">
              Aperturada por <span class="font-semibold text-white">${caja.usuario_apertura}</span> el <span class="text-emerald-400 font-mono">${fechaStr}</span>
            </p>
            <p class="text-xs text-slate-400 mt-1">
              Fondo Base de Apertura: <strong class="text-orange-400 font-bold">S/ ${parseFloat(caja.monto_inicial || 0).toFixed(2)}</strong>
              ${caja.observaciones ? `&bull; <em>${caja.observaciones}</em>` : ''}
            </p>
          </div>
        </div>
        <div class="flex items-center gap-3">
          <button onclick="ModalsModule.abrirModalCierreCaja()" class="px-4 py-2.5 bg-red-600 hover:bg-red-500 text-white font-bold text-xs sm:text-sm rounded-lg shadow-lg shadow-red-600/25 transition flex items-center gap-2 active:scale-95">
            <i class="fa-solid fa-calculator"></i>
            <span>Arqueo y Cierre de Turno</span>
          </button>
        </div>
      `;
    } else {
      banner.className = 'p-6 rounded-2xl bg-gradient-to-r from-red-950/60 via-slate-900 to-slate-900 border border-red-800/60 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6';
      banner.innerHTML = `
        <div class="flex items-start gap-4">
          <div class="w-12 h-12 rounded-xl bg-red-500/20 text-red-400 flex items-center justify-center text-2xl border border-red-500/30">
            <i class="fa-solid fa-lock"></i>
          </div>
          <div>
            <div class="flex items-center gap-3">
              <h3 class="text-xl font-bold text-white">No hay ninguna Sesión de Caja Abierta</h3>
              <span class="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-red-500/20 text-red-300 border border-red-500/40">CERRADA</span>
            </div>
            <p class="text-sm text-slate-300 mt-1">
              Para registrar nuevos cobros en efectivo o ventas en mostrador, debe iniciar un turno de caja.
            </p>
          </div>
        </div>
        <div>
          <button onclick="ModalsModule.abrirModalAperturaCaja()" class="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm rounded-lg shadow-lg shadow-emerald-600/25 transition flex items-center gap-2 active:scale-95">
            <i class="fa-solid fa-lock-open"></i>
            <span>Aperturar Nueva Caja</span>
          </button>
        </div>
      `;
    }
  },

  renderLiveMetrics(caja, movs) {
    const elFondo = document.getElementById('cajaFondoInicial');
    const elCobros = document.getElementById('cajaCobrosEfectivo');
    const elEsperado = document.getElementById('cajaMontoEsperado');

    if (!caja) {
      if (elFondo) elFondo.innerText = 'S/ 0.00';
      if (elCobros) elCobros.innerText = 'S/ 0.00';
      if (elEsperado) elEsperado.innerText = 'S/ 0.00';
      return;
    }

    const inicial = parseFloat(caja.monto_inicial || 0);

    // Filtrar movimientos de esta sesión de caja
    const movsCaja = (movs || []).filter(m => m.id_caja_sesion === caja.id_caja_sesion);

    // Sumar ingresos en efectivo (id_metodo_pago === 1) y restar salidas en efectivo
    let cobrosEfectivo = 0;
    movsCaja.forEach(m => {
      const ganancia = parseFloat(m.total_ganancia_real || 0);
      const totalMov = parseFloat(m.total_servicios || 0) + parseFloat(m.total_consumibles_venta || 0);
      const montoEfectivo = totalMov > 0 ? totalMov : ganancia;

      if (m.id_metodo_pago === 1) {
        if (ganancia >= 0) {
          cobrosEfectivo += montoEfectivo;
        } else {
          cobrosEfectivo += ganancia; // restará
        }
      }
    });

    const esperado = inicial + cobrosEfectivo;

    if (elFondo) elFondo.innerText = `S/ ${inicial.toFixed(2)}`;
    if (elCobros) elCobros.innerText = `S/ ${cobrosEfectivo.toFixed(2)}`;
    if (elEsperado) elEsperado.innerText = `S/ ${esperado.toFixed(2)}`;
  },

  renderHistorial(historial) {
    const tbody = document.getElementById('tablaHistorialCajas');
    if (!tbody) return;

    if (!historial || historial.length === 0) {
      tbody.innerHTML = `<tr><td colspan="9" class="text-center py-6 text-slate-500">No hay sesiones de caja registradas en la base de datos.</td></tr>`;
      return;
    }

    tbody.innerHTML = historial.map(c => {
      const abierta = c.estado === 'Abierta';
      const fechaA = new Date(c.fecha_apertura).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
      const dif = c.diferencia != null ? parseFloat(c.diferencia) : null;

      let badgeDif = '<span class="text-slate-500">-</span>';
      if (dif !== null) {
        if (dif === 0) {
          badgeDif = '<span class="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-950 text-emerald-400 border border-emerald-800">S/ 0.00 (Exacto)</span>';
        } else if (dif < 0) {
          badgeDif = `<span class="px-2 py-0.5 rounded text-[11px] font-bold bg-red-950 text-red-400 border border-red-800 font-mono">S/ ${dif.toFixed(2)} (Faltante)</span>`;
        } else {
          badgeDif = `<span class="px-2 py-0.5 rounded text-[11px] font-bold bg-blue-950 text-blue-400 border border-blue-800 font-mono">+S/ ${dif.toFixed(2)} (Sobrante)</span>`;
        }
      }

      return `
        <tr class="hover:bg-slate-800/40 transition">
          <td class="py-3 px-4 font-mono font-bold text-orange-400">#${c.id_caja_sesion}</td>
          <td class="py-3 px-4 font-medium text-white">${c.usuario_apertura}</td>
          <td class="py-3 px-4 text-slate-400 font-mono text-xs">${fechaA}</td>
          <td class="py-3 px-4 text-right font-mono text-slate-300">S/ ${parseFloat(c.monto_inicial || 0).toFixed(2)}</td>
          <td class="py-3 px-4 text-right font-mono text-slate-300">${c.monto_esperado != null ? 'S/ ' + parseFloat(c.monto_esperado).toFixed(2) : '-'}</td>
          <td class="py-3 px-4 text-right font-mono font-bold text-white">${c.monto_real != null ? 'S/ ' + parseFloat(c.monto_real).toFixed(2) : '-'}</td>
          <td class="py-3 px-4 text-center">${badgeDif}</td>
          <td class="py-3 px-4 text-center">
            <span class="px-2 py-0.5 rounded text-[11px] font-bold ${abierta ? 'bg-emerald-950 text-emerald-400 border border-emerald-800 animate-pulse' : 'bg-slate-800 text-slate-400 border border-slate-700'}">
              ${c.estado}
            </span>
          </td>
          <td class="py-3 px-4 text-xs text-slate-400 truncate max-w-xs">${c.observaciones || 'Sin observaciones'}</td>
        </tr>
      `;
    }).join('');
  }
};
