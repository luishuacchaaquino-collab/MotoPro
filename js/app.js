/**
 * MOTOPRO ENTERPRISE - MAIN APP CONTROLLER & SPA ROUTER
 * Orquestador principal, enrutamiento dinámico de interfaces y estado global
 */

const App = {
  currentView: 'dashboard',
  viewsCache: {},
  currentUser: null,
  ignoreHashChange: false,

  // --- GESTIÓN DE SESIÓN Y AUTENTICACIÓN ---
  getAuthUser() {
    if (this.currentUser) return this.currentUser;
    try {
      const stored = localStorage.getItem('motopro_auth_user');
      if (stored) {
        this.currentUser = JSON.parse(stored);
        return this.currentUser;
      }
    } catch (_) {}
    return null;
  },

  setAuthUser(user) {
    this.currentUser = user;
    if (user) {
      localStorage.setItem('motopro_auth_user', JSON.stringify(user));
      this.updateUserProfileUI(user);
    } else {
      localStorage.removeItem('motopro_auth_user');
    }
  },

  updateUserProfileUI(user) {
    if (!user) return;
    const initialsEl = document.getElementById('userAvatarInitials');
    const nameEl = document.getElementById('userProfileName');
    const roleEl = document.getElementById('userProfileRole');

    const fullName = `${user.nombre || ''} ${user.apellidos || ''}`.trim() || user.nombre_usuario;
    const n = (user.nombre || '').trim();
    const a = (user.apellidos || '').trim();
    const initials = (n.charAt(0) + (a ? a.charAt(0) : n.charAt(1) || '')).toUpperCase() || 'US';

    if (initialsEl) initialsEl.textContent = initials;
    if (nameEl) nameEl.textContent = fullName;
    if (roleEl) roleEl.textContent = user.rol || 'Colaborador';

    // Auto-completar el responsable de apertura de caja
    const aperturaResp = document.getElementById('aperturaResponsable');
    if (aperturaResp) aperturaResp.value = fullName;
  },

  logout() {
    const user = this.getAuthUser();
    const nombre = user ? (user.nombre || user.nombre_usuario) : 'usuario';
    if (confirm(`¿Desea cerrar la sesión de ${nombre}?`)) {
      this.setAuthUser(null);
      window.location.replace('/login.html');
    }
  },

  async init() {
    console.log('[MotoPro Enterprise] Inicializando aplicación...');

    // 1. Control de acceso: Verificar si el usuario está autenticado
    const user = this.getAuthUser();
    if (!user) {
      window.location.replace('/login.html');
      return;
    }

    this.updateUserProfileUI(user);

    // 2. Cargar modales centralizados en el root
    await this.loadModals();

    // 3. Escuchar navegación SPA por hash en la URL
    window.addEventListener('hashchange', () => {
      if (this.ignoreHashChange) {
        this.ignoreHashChange = false;
        return;
      }
      if (!this.getAuthUser()) {
        window.location.replace('/login.html');
        return;
      }
      const route = window.location.hash.replace('#', '') || 'dashboard';
      this.navigateTo(route);
    });

    // 4. Cargar vista inicial según URL o dashboard por defecto
    const initialRoute = window.location.hash.replace('#', '') || 'dashboard';
    await this.navigateTo(initialRoute);

    // 5. Actualizar estado de caja en el Header
    this.refreshCajaStatus();
  },

  async loadModals() {
    try {
      const res = await fetch('/views/modals.html');
      if (res.ok) {
        const html = await res.text();
        const root = document.getElementById('modals-root');
        if (root) root.innerHTML = html;
      }
    } catch (err) {
      console.error('Error cargando modales:', err);
    }
  },

  async navigateTo(viewName) {
    if (!this.getAuthUser()) {
      window.location.replace('/login.html');
      return;
    }

    const validViews = ['dashboard', 'caja', 'movimientos', 'clientes', 'consumibles', 'servicios', 'personal', 'sqlserver'];
    const target = validViews.includes(viewName) ? viewName : 'dashboard';
    this.currentView = target;

    // Actualizar hash sin disparar bucle reentrante
    if (window.location.hash !== `#${target}`) {
      this.ignoreHashChange = true;
      window.location.hash = `#${target}`;
    }

    // Actualizar botones de navegación en sidebar
    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.classList.remove('nav-btn-active');
    });
    const activeBtn = document.getElementById(`nav-${target}`);
    if (activeBtn) {
      activeBtn.classList.add('nav-btn-active');
    }

    // Cargar contenido HTML de la vista modular
    const container = document.getElementById('view-container');
    if (!container) return;

    // Mostrar loader ligero
    container.innerHTML = `
      <div class="flex items-center justify-center py-20 text-slate-400">
        <i class="fa-solid fa-circle-notch fa-spin text-2xl mr-3 text-orange-500"></i>
        <span class="text-sm font-medium">Cargando interfaz...</span>
      </div>
    `;

    try {
      let viewHtml = this.viewsCache[target];
      if (!viewHtml) {
        const res = await fetch(`/views/${target}.html`);
        if (!res.ok) throw new Error(`No se pudo cargar la vista /views/${target}.html`);
        viewHtml = await res.text();
        this.viewsCache[target] = viewHtml;
      }

      container.innerHTML = viewHtml;

      // Inicializar módulo correspondiente
      switch (target) {
        case 'dashboard':
          if (typeof DashboardModule !== 'undefined') await DashboardModule.init();
          break;
        case 'caja':
          if (typeof CajaModule !== 'undefined') await CajaModule.init();
          break;
        case 'movimientos':
          if (typeof MovimientosModule !== 'undefined') await MovimientosModule.init();
          break;
        case 'clientes':
          if (typeof ClientesModule !== 'undefined') await ClientesModule.init();
          break;
        case 'consumibles':
          if (typeof ConsumiblesModule !== 'undefined') await ConsumiblesModule.init();
          break;
        case 'servicios':
          if (typeof ServiciosModule !== 'undefined') await ServiciosModule.init();
          break;
        case 'personal':
          if (typeof PersonalModule !== 'undefined') await PersonalModule.init();
          break;
        case 'sqlserver':
          if (typeof SqlServerModule !== 'undefined') await SqlServerModule.init();
          break;
      }

    } catch (err) {
      console.error(`Error montando vista ${target}:`, err);
      container.innerHTML = `
        <div class="p-8 text-center text-red-400 bg-red-950/20 border border-red-800 rounded-xl m-4">
          <i class="fa-solid fa-triangle-exclamation text-2xl mb-2"></i>
          <p class="font-bold">Error al cargar la interfaz</p>
          <p class="text-xs text-slate-400 mt-1">${err.message}</p>
        </div>
      `;
    }

    // Cerrar menú móvil si está visible
    const navMenu = document.getElementById('navMenu');
    if (navMenu && !navMenu.classList.contains('hidden') && window.innerWidth < 768) {
      navMenu.classList.add('hidden');
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  },

  async refreshCurrentView() {
    await this.refreshCajaStatus();
    switch (this.currentView) {
      case 'dashboard':
        if (typeof DashboardModule !== 'undefined') await DashboardModule.loadStats();
        break;
      case 'caja':
        if (typeof CajaModule !== 'undefined') await CajaModule.loadCajaData();
        break;
      case 'movimientos':
        if (typeof MovimientosModule !== 'undefined') await MovimientosModule.loadMovimientos();
        break;
      case 'clientes':
        if (typeof ClientesModule !== 'undefined') await ClientesModule.loadClientes();
        break;
      case 'consumibles':
        if (typeof ConsumiblesModule !== 'undefined') await ConsumiblesModule.loadStock();
        break;
      case 'servicios':
        if (typeof ServiciosModule !== 'undefined') await ServiciosModule.loadServicios();
        break;
      case 'personal':
        if (typeof PersonalModule !== 'undefined') await PersonalModule.loadPersonal();
        break;
    }
  },

  async refreshCajaStatus() {
    try {
      const [caja, statusInfo] = await Promise.all([
        API.getCajaActiva(),
        API.getStatus().catch(() => null)
      ]);
      this.actualizarCajaHeader(caja);
      const dbEl = document.getElementById('headerDbName');
      if (dbEl && statusInfo && statusInfo.db) {
        dbEl.textContent = statusInfo.db;
      }
    } catch (_) {}
  },

  actualizarCajaHeader(caja) {
    const topBadge = document.getElementById('topCajaIndicator');
    const navDot = document.getElementById('navCajaStatusDot');

    if (caja) {
      if (topBadge) {
        topBadge.className = 'flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-950/80 text-emerald-400 border border-emerald-800/80';
        topBadge.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span><span>CAJA ABIERTA: #${caja.id_caja_sesion}</span>`;
      }
      if (navDot) {
        navDot.className = 'ml-auto w-2.5 h-2.5 rounded-full bg-emerald-500 badge-pulse-green';
      }
    } else {
      if (topBadge) {
        topBadge.className = 'flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold bg-red-950/80 text-red-400 border border-red-800/80';
        topBadge.innerHTML = `<span class="w-2 h-2 rounded-full bg-red-500"></span><span>CAJA CERRADA</span>`;
      }
      if (navDot) {
        navDot.className = 'ml-auto w-2.5 h-2.5 rounded-full bg-red-500';
      }
    }
  },

  toggleMobileNav() {
    const navMenu = document.getElementById('navMenu');
    if (navMenu) navMenu.classList.toggle('hidden');
  },

  // Sistema de Notificaciones Toast Flotantes
  toast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const id = 'toast_' + Date.now();
    const toast = document.createElement('div');
    toast.id = id;

    let icon = 'fa-info-circle';
    let borderColor = 'border-slate-700';
    let bgColor = 'bg-slate-900';
    let textColor = 'text-white';

    if (type === 'success') {
      icon = 'fa-circle-check text-emerald-400';
      borderColor = 'border-emerald-600/50';
      bgColor = 'bg-slate-900';
    } else if (type === 'error') {
      icon = 'fa-circle-xmark text-red-400';
      borderColor = 'border-red-600/50';
      bgColor = 'bg-slate-900';
    } else if (type === 'warning') {
      icon = 'fa-triangle-exclamation text-amber-400';
      borderColor = 'border-amber-600/50';
      bgColor = 'bg-slate-900';
    }

    toast.className = `p-3.5 rounded-xl border ${borderColor} ${bgColor} ${textColor} text-xs sm:text-sm font-medium shadow-2xl flex items-center gap-3 transition-all duration-300 animate-slide-up max-w-sm pointer-events-auto`;
    toast.innerHTML = `
      <i class="fa-solid ${icon} text-base shrink-0"></i>
      <span class="flex-1">${message}</span>
      <button onclick="document.getElementById('${id}').remove()" class="text-slate-500 hover:text-white p-1">
        <i class="fa-solid fa-xmark text-xs"></i>
      </button>
    `;

    container.appendChild(toast);

    setTimeout(() => {
      const el = document.getElementById(id);
      if (el) {
        el.style.opacity = '0';
        el.style.transform = 'translateY(10px)';
        setTimeout(() => el.remove(), 300);
      }
    }, 4000);
  }
};

// Autoarranque al cargar el DOM
document.addEventListener('DOMContentLoaded', () => {
  App.init();
});
