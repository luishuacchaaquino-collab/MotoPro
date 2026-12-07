/**
 * MOTOPRO ENTERPRISE - MODALS MODULE
 * Orquestación de modales, cálculo reactivo de órdenes y mutaciones en SQL Server
 */

const ModalsModule = {
  serviciosCache: [],
  consumiblesCache: [],
  clientesCache: [],
  empleadosCache: [],

  abrirModal(modalId) {
    const el = document.getElementById(modalId);
    if (el) el.classList.remove('hidden');
  },

  cerrarModal(modalId) {
    const el = document.getElementById(modalId);
    if (el) el.classList.add('hidden');
  },

  // =====================================================================
  // 1. MODAL: NUEVA ORDEN / VENTA DE TALLER
  // =====================================================================
  async abrirNuevaOrden() {
    try {
      // 1. Verificar si hay caja abierta
      const caja = await API.getCajaActiva();
      if (!caja) {
        if (confirm('No hay ninguna sesión de caja abierta actualmente. ¿Desea aperturar una caja ahora para registrar la orden?')) {
          this.abrirModalAperturaCaja();
        }
        return;
      }

      // 2. Cargar catálogos desde SQL Server
      const [clientes, empleados, servicios, consumibles] = await Promise.all([
        API.getClientes(),
        API.getEmpleados(),
        API.getServicios(),
        API.getConsumibles()
      ]);

      this.clientesCache = clientes || [];
      this.empleadosCache = empleados || [];
      this.serviciosCache = servicios || [];
      this.consumiblesCache = consumibles || [];

      // 3. Poblar select de clientes
      const selCli = document.getElementById('ordenIdCliente');
      if (selCli) {
        selCli.innerHTML = '<option value="">Seleccione Cliente / Placa...</option>' +
          this.clientesCache.map(c => `<option value="${c.id_cliente}">[${c.placa}] ${c.nombre} ${c.apellidos || ''}</option>`).join('');
      }

      // 4. Poblar select de mecánicos
      const selUsr = document.getElementById('ordenIdUsuario');
      const authUser = (typeof App !== 'undefined' && App.getAuthUser) ? App.getAuthUser() : null;
      if (selUsr) {
        selUsr.innerHTML = '<option value="">Seleccione Responsable...</option>' +
          this.empleadosCache.map(e => `<option value="${e.id_usuario || 1}">${e.nombre} ${e.apellidos} (${e.rol || 'Técnico'})</option>`).join('');
        if (authUser && authUser.id_usuario) {
          selUsr.value = authUser.id_usuario;
        }
      }

      // 5. Limpiar filas previas
      document.getElementById('contenedorServiciosOrden').innerHTML = '';
      document.getElementById('contenedorConsumiblesOrden').innerHTML = '';
      document.getElementById('ordenCategoria').value = 'Mantenimiento Preventivo';
      document.getElementById('ordenDescripcion').value = '';

      // Agregar 1 fila inicial de servicio y 1 de consumible por defecto
      this.agregarFilaServicio();
      this.agregarFilaConsumible();

      this.recalcularTotalesOrden();
      this.abrirModal('modalNuevaOrden');

    } catch (err) {
      console.error('Error preparando nueva orden:', err);
      App.toast('Error cargando catálogos para nueva orden', 'error');
    }
  },

  agregarFilaServicio(idServicioSeleccionado = '', precioCobrado = '') {
    const contenedor = document.getElementById('contenedorServiciosOrden');
    if (!contenedor) return;

    const rowId = 'srvRow_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4);

    const div = document.createElement('div');
    div.id = rowId;
    div.className = 'flex items-center gap-2 p-2 rounded-lg bg-slate-900 border border-slate-800 text-xs';

    div.innerHTML = `
      <select onchange="ModalsModule.onServicioSeleccionado('${rowId}', this.value)" class="flex-1 px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded text-white focus:outline-none focus:border-purple-500 srvSelect">
        <option value="">Seleccione Servicio de Mano de Obra...</option>
        ${this.serviciosCache.map(s => `
          <option value="${s.id_servicio}" ${s.id_servicio == idServicioSeleccionado ? 'selected' : ''}>
            ${s.nombre_servicio} (Sugerido: S/ ${parseFloat(s.precio_sugerido).toFixed(2)})
          </option>
        `).join('')}
      </select>
      <div class="flex items-center gap-1">
        <span class="text-slate-400 font-mono">S/</span>
        <input type="number" step="1.00" oninput="ModalsModule.recalcularTotalesOrden()" placeholder="Cobro" value="${precioCobrado}" class="w-24 px-2 py-1.5 bg-slate-950 border border-slate-700 rounded text-right font-mono font-bold text-white focus:outline-none focus:border-purple-500 srvPrecioInput">
      </div>
      <button type="button" onclick="document.getElementById('${rowId}').remove(); ModalsModule.recalcularTotalesOrden();" class="p-1.5 text-slate-500 hover:text-red-400 rounded">
        <i class="fa-solid fa-trash-can"></i>
      </button>
    `;

    contenedor.appendChild(div);
    this.recalcularTotalesOrden();
  },

  onServicioSeleccionado(rowId, idServicio) {
    const serv = this.serviciosCache.find(s => s.id_servicio == idServicio);
    if (serv) {
      const input = document.querySelector(`#${rowId} .srvPrecioInput`);
      if (input && !input.value) {
        input.value = parseFloat(serv.precio_sugerido || 0).toFixed(2);
      }
    }
    this.recalcularTotalesOrden();
  },

  agregarFilaConsumible(idConsumibleSeleccionado = '', cantidad = '1') {
    const contenedor = document.getElementById('contenedorConsumiblesOrden');
    if (!contenedor) return;

    const rowId = 'consRow_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4);

    const div = document.createElement('div');
    div.id = rowId;
    div.className = 'flex items-center gap-2 p-2 rounded-lg bg-slate-900 border border-slate-800 text-xs';

    div.innerHTML = `
      <select onchange="ModalsModule.onConsumibleSeleccionado('${rowId}', this.value)" class="flex-1 px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded text-white focus:outline-none focus:border-amber-500 consSelect">
        <option value="">Seleccione Repuesto o Insumo...</option>
        ${this.consumiblesCache.map(c => `
          <option value="${c.id_consumible}" ${c.id_consumible == idConsumibleSeleccionado ? 'selected' : ''}>
            ${c.nombre} (P.V: S/ ${parseFloat(c.precio_venta).toFixed(2)} | Stock: ${c.stock})
          </option>
        `).join('')}
      </select>
      <div class="flex items-center gap-1">
        <span class="text-slate-400">Cant:</span>
        <input type="number" min="1" oninput="ModalsModule.recalcularTotalesOrden()" value="${cantidad}" class="w-16 px-2 py-1.5 bg-slate-950 border border-slate-700 rounded text-center font-mono font-bold text-white focus:outline-none focus:border-amber-500 consCantInput">
      </div>
      <div class="w-24 text-right font-mono text-xs">
        <span class="text-slate-400 block text-[10px]">Subtotal:</span>
        <span class="font-bold text-amber-300 consSubtotalVenta">S/ 0.00</span>
      </div>
      <button type="button" onclick="document.getElementById('${rowId}').remove(); ModalsModule.recalcularTotalesOrden();" class="p-1.5 text-slate-500 hover:text-red-400 rounded">
        <i class="fa-solid fa-trash-can"></i>
      </button>
    `;

    contenedor.appendChild(div);
    this.recalcularTotalesOrden();
  },

  onConsumibleSeleccionado(rowId, idConsumible) {
    this.recalcularTotalesOrden();
  },

  recalcularTotalesOrden() {
    let totalServicios = 0;
    let totalConsumiblesVenta = 0;
    let totalConsumiblesCosto = 0;

    // Servicios
    const srvRows = document.querySelectorAll('#contenedorServiciosOrden > div');
    srvRows.forEach(row => {
      const precioInput = row.querySelector('.srvPrecioInput');
      const precio = parseFloat(precioInput?.value || 0);
      totalServicios += precio;
    });

    // Consumibles
    const consRows = document.querySelectorAll('#contenedorConsumiblesOrden > div');
    consRows.forEach(row => {
      const select = row.querySelector('.consSelect');
      const cantInput = row.querySelector('.consCantInput');
      const subLabel = row.querySelector('.consSubtotalVenta');

      const idCons = select?.value;
      const cant = parseInt(cantInput?.value || 1);
      const cons = this.consumiblesCache.find(c => c.id_consumible == idCons);

      if (cons && cant > 0) {
        const subVenta = parseFloat(cons.precio_venta || 0) * cant;
        const subCosto = parseFloat(cons.precio_compra || 0) * cant;
        totalConsumiblesVenta += subVenta;
        totalConsumiblesCosto += subCosto;
        if (subLabel) subLabel.innerText = `S/ ${subVenta.toFixed(2)}`;
      } else {
        if (subLabel) subLabel.innerText = `S/ 0.00`;
      }
    });

    const totalVenta = totalServicios + totalConsumiblesVenta;
    const totalCosto = totalConsumiblesCosto;
    const ganancia = totalVenta - totalCosto;

    const elVenta = document.getElementById('ordenTotalVenta');
    const elCosto = document.getElementById('ordenTotalCosto');
    const elGanancia = document.getElementById('ordenTotalGanancia');

    if (elVenta) elVenta.innerText = `S/ ${totalVenta.toFixed(2)}`;
    if (elCosto) elCosto.innerText = `S/ ${totalCosto.toFixed(2)}`;
    if (elGanancia) elGanancia.innerText = `S/ ${ganancia.toFixed(2)}`;
  },

  async guardarOrden(e) {
    e.preventDefault();

    try {
      const caja = await API.getCajaActiva();
      if (!caja) {
        App.toast('Debe haber una caja abierta para guardar la orden.', 'error');
        return;
      }

      const idCliente = document.getElementById('ordenIdCliente').value;
      const idUsuario = document.getElementById('ordenIdUsuario').value;
      const idMetodoPago = document.getElementById('ordenIdMetodoPago').value;
      const categoria = document.getElementById('ordenCategoria').value;
      const descripcion = document.getElementById('ordenDescripcion').value;

      // Extraer servicios
      const servicios = [];
      document.querySelectorAll('#contenedorServiciosOrden > div').forEach(row => {
        const idServ = row.querySelector('.srvSelect')?.value;
        const precio = parseFloat(row.querySelector('.srvPrecioInput')?.value || 0);
        if (idServ && precio >= 0) {
          servicios.push({ id_servicio: parseInt(idServ), precio_cobrado: precio });
        }
      });

      // Extraer consumibles
      const consumibles = [];
      document.querySelectorAll('#contenedorConsumiblesOrden > div').forEach(row => {
        const idCons = row.querySelector('.consSelect')?.value;
        const cant = parseInt(row.querySelector('.consCantInput')?.value || 1);
        const consObj = this.consumiblesCache.find(c => c.id_consumible == idCons);
        if (consObj && cant > 0) {
          consumibles.push({
            id_consumible: parseInt(idCons),
            cantidad: cant,
            subtotal_compra: parseFloat(consObj.precio_compra) * cant,
            subtotal_venta: parseFloat(consObj.precio_venta) * cant
          });
        }
      });

      if (servicios.length === 0 && consumibles.length === 0) {
        App.toast('Debe agregar al menos un servicio o un repuesto a la orden.', 'warning');
        return;
      }

      // Calcular ganancia real
      const totalVenta = servicios.reduce((acc, s) => acc + s.precio_cobrado, 0) +
                         consumibles.reduce((acc, c) => acc + c.subtotal_venta, 0);
      const totalCosto = consumibles.reduce((acc, c) => acc + c.subtotal_compra, 0);
      const gananciaReal = totalVenta - totalCosto;

      const ordenPayload = {
        id_caja_sesion: caja.id_caja_sesion,
        id_tipo_movimiento: 1, // Ingreso
        categoria,
        actividad_descripcion: descripcion,
        id_usuario: parseInt(idUsuario || (typeof App !== 'undefined' && App.getAuthUser && App.getAuthUser() ? App.getAuthUser().id_usuario : 1)),
        id_cliente: idCliente ? parseInt(idCliente) : null,
        id_metodo_pago: parseInt(idMetodoPago),
        total_ganancia_real: gananciaReal,
        servicios,
        consumibles
      };

      const res = await API.guardarMovimiento(ordenPayload);
      if (res.success) {
        App.toast(`Orden #${res.id_movimiento} guardada con éxito en SQL Server`, 'success');
        this.cerrarModal('modalNuevaOrden');
        App.refreshCurrentView();
      }

    } catch (err) {
      console.error('Error guardando orden:', err);
      App.toast(err.message || 'Error guardando orden en SQL Server', 'error');
    }
  },

  // =====================================================================
  // 2. MODAL: APERTURA Y CIERRE DE CAJA
  // =====================================================================
  abrirModalAperturaCaja() {
    const authUser = (typeof App !== 'undefined' && App.getAuthUser) ? App.getAuthUser() : null;
    const respInput = document.getElementById('aperturaResponsable');
    if (respInput && authUser) {
      respInput.value = `${authUser.nombre || ''} ${authUser.apellidos || ''}`.trim() || authUser.nombre_usuario;
    }
    this.abrirModal('modalAperturaCaja');
  },

  async guardarAperturaCaja(e) {
    e.preventDefault();
    try {
      const resp = document.getElementById('aperturaResponsable').value;
      const monto = parseFloat(document.getElementById('aperturaMontoInicial').value || 0);

      await API.abrirCaja({ usuario_apertura: resp, monto_inicial: monto });
      App.toast('Caja aperturada correctamente en SQL Server', 'success');
      this.cerrarModal('modalAperturaCaja');
      App.refreshCurrentView();
    } catch (err) {
      App.toast(err.message || 'Error al aperturar caja', 'error');
    }
  },

  async abrirModalCierreCaja() {
    try {
      const caja = await API.getCajaActiva();
      if (!caja) {
        App.toast('No hay ninguna caja abierta para cerrar.', 'warning');
        return;
      }

      const movs = await API.getMovimientos();
      const movsCaja = (movs || []).filter(m => m.id_caja_sesion === caja.id_caja_sesion);

      let cobrosEfectivo = 0;
      movsCaja.forEach(m => {
        const ganancia = parseFloat(m.total_ganancia_real || 0);
        const totalMov = parseFloat(m.total_servicios || 0) + parseFloat(m.total_consumibles_venta || 0);
        const montoEfectivo = totalMov > 0 ? totalMov : ganancia;
        if (m.id_metodo_pago === 1) {
          if (ganancia >= 0) cobrosEfectivo += montoEfectivo;
          else cobrosEfectivo += ganancia;
        }
      });

      const inicial = parseFloat(caja.monto_inicial || 0);
      const esperado = inicial + cobrosEfectivo;

      document.getElementById('cierreIdCaja').value = caja.id_caja_sesion;
      document.getElementById('cierreMontoInicial').innerText = `S/ ${inicial.toFixed(2)}`;
      document.getElementById('cierreMontoEsperado').innerText = `S/ ${esperado.toFixed(2)}`;
      document.getElementById('cierreMontoReal').value = esperado.toFixed(2);
      document.getElementById('cierreObservaciones').value = '';

      this.calcularDiferenciaArqueo();
      this.abrirModal('modalArqueoCaja');

    } catch (err) {
      App.toast('Error preparando arqueo de caja', 'error');
    }
  },

  calcularDiferenciaArqueo() {
    const espStr = document.getElementById('cierreMontoEsperado')?.innerText || '0';
    const esperado = parseFloat(espStr.replace('S/ ', '')) || 0;
    const real = parseFloat(document.getElementById('cierreMontoReal')?.value || 0);
    const dif = real - esperado;

    const elDif = document.getElementById('cierreDiferencia');
    if (elDif) {
      if (dif === 0) {
        elDif.className = 'font-mono font-bold text-base text-emerald-400';
        elDif.innerText = 'S/ 0.00 (Exacto)';
      } else if (dif < 0) {
        elDif.className = 'font-mono font-bold text-base text-red-400';
        elDif.innerText = `S/ ${dif.toFixed(2)} (Faltante)`;
      } else {
        elDif.className = 'font-mono font-bold text-base text-cyan-400';
        elDif.innerText = `+S/ ${dif.toFixed(2)} (Sobrante)`;
      }
    }
  },

  async guardarCierreCaja(e) {
    e.preventDefault();
    try {
      const authUser = (typeof App !== 'undefined' && App.getAuthUser) ? App.getAuthUser() : null;
      const usrCierre = authUser ? (`${authUser.nombre || ''} ${authUser.apellidos || ''}`.trim() || authUser.nombre_usuario) : 'Carlos Ramos';
      const idCaja = document.getElementById('cierreIdCaja').value;
      const espStr = document.getElementById('cierreMontoEsperado')?.innerText || '0';
      const esperado = parseFloat(espStr.replace('S/ ', '')) || 0;
      const real = parseFloat(document.getElementById('cierreMontoReal').value || 0);
      const dif = real - esperado;
      const obs = document.getElementById('cierreObservaciones').value;

      await API.cerrarCaja({
        id_caja_sesion: idCaja,
        usuario_cierre: usrCierre,
        monto_esperado: esperado,
        monto_real: real,
        diferencia: dif,
        observaciones: obs
      });

      App.toast('Turno de caja cerrado con éxito en SQL Server', 'success');
      this.cerrarModal('modalArqueoCaja');
      App.refreshCurrentView();
    } catch (err) {
      App.toast(err.message || 'Error al cerrar caja', 'error');
    }
  },

  // =====================================================================
  // 3. MODALES: CLIENTES, CONSUMIBLES, SERVICIOS, PERSONAL
  // =====================================================================
  abrirModalCliente() {
    document.getElementById('formCliente').reset();
    document.getElementById('clienteId').value = '';
    document.getElementById('modalClienteTitulo').innerHTML = '<i class="fa-solid fa-motorcycle text-cyan-400"></i> Registrar Cliente & Placa';
    this.abrirModal('modalCliente');
  },

  async editarCliente(idCli) {
    const clientes = await API.getClientes();
    const cli = clientes.find(c => c.id_cliente === idCli);
    if (!cli) return;

    document.getElementById('clienteId').value = cli.id_cliente;
    document.getElementById('clientePlaca').value = cli.placa;
    document.getElementById('clienteNombre').value = cli.nombre;
    document.getElementById('clienteApellidos').value = cli.apellidos || '';
    document.getElementById('clienteDni').value = cli.dni || '';
    document.getElementById('clienteTelefono').value = cli.telefono || '';
    document.getElementById('modalClienteTitulo').innerHTML = `<i class="fa-solid fa-pen-to-square text-cyan-400"></i> Editar Cliente #${cli.id_cliente}`;

    this.abrirModal('modalCliente');
  },

  async guardarCliente(e) {
    e.preventDefault();
    try {
      const id = document.getElementById('clienteId').value;
      await API.guardarCliente({
        id_cliente: id || undefined,
        placa: document.getElementById('clientePlaca').value,
        nombre: document.getElementById('clienteNombre').value,
        apellidos: document.getElementById('clienteApellidos').value,
        dni: document.getElementById('clienteDni').value,
        telefono: document.getElementById('clienteTelefono').value
      });
      App.toast('Cliente guardado en SQL Server', 'success');
      this.cerrarModal('modalCliente');
      if (typeof ClientesModule !== 'undefined' && ClientesModule.loadClientes) ClientesModule.loadClientes();
    } catch (err) {
      App.toast('Error guardando cliente', 'error');
    }
  },

  abrirModalConsumible() {
    document.getElementById('formConsumible').reset();
    document.getElementById('consumibleId').value = '';
    document.getElementById('modalConsumibleTitulo').innerHTML = '<i class="fa-solid fa-boxes-stacked text-amber-400"></i> Registrar Repuesto / Insumo';
    this.abrirModal('modalConsumible');
  },

  async editarConsumible(idCons) {
    const stock = await API.getConsumibles();
    const cons = stock.find(c => c.id_consumible === idCons);
    if (!cons) return;

    document.getElementById('consumibleId').value = cons.id_consumible;
    document.getElementById('consumibleNombre').value = cons.nombre;
    document.getElementById('consumiblePrecioCompra').value = cons.precio_compra;
    document.getElementById('consumiblePrecioVenta').value = cons.precio_venta;
    document.getElementById('consumibleStock').value = cons.stock;
    document.getElementById('modalConsumibleTitulo').innerHTML = `<i class="fa-solid fa-pen-to-square text-amber-400"></i> Editar Repuesto #${cons.id_consumible}`;

    this.abrirModal('modalConsumible');
  },

  async guardarConsumible(e) {
    e.preventDefault();
    try {
      const id = document.getElementById('consumibleId').value;
      await API.guardarConsumible({
        id_consumible: id || undefined,
        nombre: document.getElementById('consumibleNombre').value,
        precio_compra: document.getElementById('consumiblePrecioCompra').value,
        precio_venta: document.getElementById('consumiblePrecioVenta').value,
        stock: document.getElementById('consumibleStock').value
      });
      App.toast('Repuesto guardado en SQL Server', 'success');
      this.cerrarModal('modalConsumible');
      if (typeof ConsumiblesModule !== 'undefined' && ConsumiblesModule.loadStock) ConsumiblesModule.loadStock();
    } catch (err) {
      App.toast('Error guardando repuesto', 'error');
    }
  },

  abrirModalServicio() {
    document.getElementById('formServicio').reset();
    document.getElementById('servicioId').value = '';
    document.getElementById('modalServicioTitulo').innerHTML = '<i class="fa-solid fa-wrench text-purple-400"></i> Registrar Servicio de Taller';
    this.abrirModal('modalServicio');
  },

  async editarServicio(idServ) {
    const servicios = await API.getServicios();
    const serv = servicios.find(s => s.id_servicio === idServ);
    if (!serv) return;

    document.getElementById('servicioId').value = serv.id_servicio;
    document.getElementById('servicioNombre').value = serv.nombre_servicio;
    document.getElementById('servicioPrecio').value = serv.precio_sugerido;
    document.getElementById('modalServicioTitulo').innerHTML = `<i class="fa-solid fa-pen-to-square text-purple-400"></i> Editar Servicio #${serv.id_servicio}`;

    this.abrirModal('modalServicio');
  },

  async guardarServicio(e) {
    e.preventDefault();
    try {
      const id = document.getElementById('servicioId').value;
      await API.guardarServicio({
        id_servicio: id || undefined,
        nombre_servicio: document.getElementById('servicioNombre').value,
        precio_sugerido: document.getElementById('servicioPrecio').value
      });
      App.toast('Servicio guardado en SQL Server', 'success');
      this.cerrarModal('modalServicio');
      if (typeof ServiciosModule !== 'undefined' && ServiciosModule.loadServicios) ServiciosModule.loadServicios();
    } catch (err) {
      App.toast('Error guardando servicio', 'error');
    }
  },

  abrirModalPersonal() {
    document.getElementById('formPersonal').reset();
    document.getElementById('personalId').value = '';
    document.getElementById('modalPersonalTitulo').innerHTML = '<i class="fa-solid fa-id-badge text-pink-400"></i> Registrar Colaborador de Taller';
    this.abrirModal('modalPersonal');
  },

  async editarPersonal(idEmp) {
    const emps = await API.getEmpleados();
    const emp = emps.find(e => e.id_empleado === idEmp);
    if (!emp) return;

    document.getElementById('personalId').value = emp.id_empleado;
    document.getElementById('personalNombre').value = emp.nombre;
    document.getElementById('personalApellidos').value = emp.apellidos;
    document.getElementById('personalRol').value = emp.id_rol;
    document.getElementById('personalSeguro').value = emp.estado_seguro || 'Activo';
    document.getElementById('personalUsername').value = emp.nombre_usuario || '';
    document.getElementById('personalPassword').value = '';
    document.getElementById('modalPersonalTitulo').innerHTML = `<i class="fa-solid fa-pen-to-square text-pink-400"></i> Editar Colaborador #${emp.id_empleado}`;

    this.abrirModal('modalPersonal');
  },

  async guardarPersonal(e) {
    e.preventDefault();
    try {
      const id = document.getElementById('personalId').value;
      await API.guardarEmpleado({
        id_empleado: id || undefined,
        nombre: document.getElementById('personalNombre').value,
        apellidos: document.getElementById('personalApellidos').value,
        id_rol: document.getElementById('personalRol').value,
        estado_seguro: document.getElementById('personalSeguro').value,
        nombre_usuario: document.getElementById('personalUsername').value,
        contrasena: document.getElementById('personalPassword').value || undefined
      });
      App.toast('Colaborador guardado en SQL Server', 'success');
      this.cerrarModal('modalPersonal');
      if (typeof PersonalModule !== 'undefined' && PersonalModule.loadPersonal) PersonalModule.loadPersonal();
    } catch (err) {
      App.toast('Error guardando colaborador', 'error');
    }
  }
};
