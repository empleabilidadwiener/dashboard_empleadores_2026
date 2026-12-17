// js/app.js — Router de la dashboard de empleadores (mismo esquema que la de egresados).
// Las rutas usan el hash: #resumen, #comparativos, #ficha-tecnica, #carrera/<slug>, #facultad/<slug>.
// Las carreras mencionadas aparecen como pestañas en el menú (sección "Por Carrera"), agrupadas
// por facultad en el orden Salud → Negocios → Ingeniería → Derecho. Las páginas estáticas
// carrera/<slug>/ y facultad/<slug>/ (con window.VISTA_FIJA) siguen disponibles para enlaces directos.
import { loadResumenPage } from './pages/resumen.js?v=20261216f';
import { loadFichaTecnicaPage } from './pages/ficha-tecnica.js?v=20261216f';
import { loadResultadosGeneralesPage } from './pages/resultados-generales.js?v=20261216f';
import { loadCarreraPage } from './pages/carrera.js?v=20261216f';
import { loadCualitativoPage } from './pages/cualitativo.js?v=20261216f';
import { loadComparativosPage } from './pages/comparativos.js?v=20261216f';
import { rutasPorCarrera } from './rutas.js?v=20261216f';

const DATA_URL = 'data/base_empleadores.xlsx?v=20261216f';

const App = {
  currentPage: 'resumen',
  rutasCarrera: {}, // slug -> { tipo, nombre }

  async init() {
    this.setupSidebarToggle();
    this.setupMobileMenu();
    const loading = document.getElementById('loading');
    loading?.classList.remove('hidden');
    try {
      await window.DataLoader.load(DATA_URL);
      loading?.classList.add('hidden');
      this.registrarRutasCarrera();
      const vistaFija = window.VISTA_FIJA;
      if (vistaFija && this.rutasCarrera[vistaFija]) {
        // Página oculta: muestra solo su vista. Los enlaces del menú llevan a la dashboard completa.
        this.navigateTo(vistaFija, false);
        return;
      }
      this.renderNavCarreras();
      this.setupNavigation();
      window.addEventListener('hashchange', () => this.navigateTo(this.paginaDesdeHash(), false));
      this.navigateTo(this.paginaDesdeHash(), false);
    } catch (err) {
      console.error('No se pudieron cargar los datos:', err);
      loading?.classList.add('hidden');
      const box = document.getElementById('load-error');
      const det = document.getElementById('load-error-detail');
      if (det && err?.message) det.textContent = err.message;
      box?.classList.remove('hidden');
    }
  },

  paginaDesdeHash() {
    const h = decodeURIComponent((window.location.hash || '').replace(/^#/, ''));
    return h || 'resumen';
  },

  /** Rutas por facultad y carrera. Se omiten las carreras sin menciones. */
  registrarRutasCarrera() {
    this.rutas = rutasPorCarrera(window.DataLoader);
    this.rutas.forEach(r => { this.rutasCarrera[r.ruta] = { tipo: r.tipo, nombre: r.nombre }; });
  },

  /** Pestañas del menú: una por carrera mencionada, agrupadas por facultad en el orden pedido. */
  renderNavCarreras() {
    const cont = document.getElementById('nav-carreras');
    if (!cont || !this.rutas) return;
    const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    let html = '<div class="nav-section">Por Carrera</div>';
    this.rutas.forEach(r => {
      if (r.tipo === 'facultad') {
        html += `<div class="nav-facultad">${esc(r.nombre)}</div>`;
        return;
      }
      const etiqueta = `${r.n} ${r.n === 1 ? 'empleador' : 'empleadores'}`;
      html += `<a href="#${esc(r.ruta)}" class="nav-item nav-item-carrera" data-page="${esc(r.ruta)}" title="${esc(r.nombre)} (${etiqueta})">
        <i class="fas fa-graduation-cap"></i>
        <span>${esc(r.nombre)}</span>
        <span class="nav-badge">${r.n}</span>
      </a>`;
    });
    cont.innerHTML = html;
  },

  setupNavigation() {
    document.querySelectorAll('.nav-item[data-page], .bottom-nav-item[data-page]').forEach(item => {
      item.addEventListener('click', (e) => {
        e.preventDefault();
        this.navigateTo(item.dataset.page);
      });
    });
  },

  setupMobileMenu() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebar-overlay');
    const abrir = () => { sidebar?.classList.add('open'); overlay?.classList.add('active'); };
    const cerrar = () => { sidebar?.classList.remove('open'); overlay?.classList.remove('active'); };
    const alternar = () => (sidebar?.classList.contains('open') ? cerrar() : abrir());
    document.getElementById('mobile-btn-menu')?.addEventListener('click', alternar);
    document.getElementById('bottom-menu-toggle')?.addEventListener('click', alternar);
    document.getElementById('sidebar-mobile-close-btn')?.addEventListener('click', cerrar);
    overlay?.addEventListener('click', cerrar);
  },

  setupSidebarToggle() {
    const appContainer = document.querySelector('.app-container') || document.body;
    const toggle = (forzar) => {
      if (window.innerWidth <= 1024) return;
      const colapsar = forzar !== undefined ? forzar : !appContainer.classList.contains('sidebar-collapsed');
      appContainer.classList.toggle('sidebar-collapsed', colapsar);
      localStorage.setItem('emp_sidebar_collapsed', String(colapsar));
      [0, 150, 320].forEach(t => setTimeout(() => window.dispatchEvent(new Event('resize')), t));
    };
    document.getElementById('sidebar-collapse-btn')?.addEventListener('click', (e) => { e.stopPropagation(); toggle(true); });
    document.getElementById('sidebar-expand-btn')?.addEventListener('click', (e) => { e.stopPropagation(); toggle(false); });
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        const a = document.activeElement;
        if (a && ['INPUT', 'TEXTAREA', 'SELECT'].includes(a.tagName)) return;
        e.preventDefault();
        toggle();
      }
    });
    if (window.innerWidth > 1024 && localStorage.getItem('emp_sidebar_collapsed') === 'true') appContainer.classList.add('sidebar-collapsed');
  },

  navigateTo(page, actualizarHash = true) {
    const conocidas = ['resumen', 'resultados-generales', 'cualitativo', 'comparativos', 'ficha-tecnica'];
    if (!conocidas.includes(page) && !this.rutasCarrera[page]) page = 'resumen';
    this.currentPage = page;
    if (actualizarHash && this.paginaDesdeHash() !== page) {
      history.pushState(null, '', '#' + page);
    }
    document.querySelectorAll('.nav-item, .bottom-nav-item[data-page]').forEach(item => {
      const activo = item.dataset.page === page;
      item.classList.toggle('active', activo);
      if (activo && item.closest('.sidebar-nav')) item.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
    document.getElementById('sidebar')?.classList.remove('open');
    document.getElementById('sidebar-overlay')?.classList.remove('active');
    this.loadPage(page);
  },

  loadPage(page) {
    const cont = document.getElementById('page-content');
    if (!cont) return;
    const registros = window.DataLoader.registros;
    window.Graficos.destruirTodos();
    try {
      if (page === 'resumen') loadResumenPage(cont, registros);
      else if (page === 'resultados-generales') loadResultadosGeneralesPage(cont, registros);
      else if (page === 'cualitativo') loadCualitativoPage(cont, registros);
      else if (page === 'comparativos') loadComparativosPage(cont, registros);
      else if (page === 'ficha-tecnica') loadFichaTecnicaPage(cont, registros);
      else if (this.rutasCarrera[page]) loadCarreraPage(cont, registros, this.rutasCarrera[page]);
      window.scrollTo({ top: 0, behavior: 'instant' });
      if (window.Charts?.attachFullscreenButtons) setTimeout(() => window.Charts.attachFullscreenButtons(), 120);
    } catch (err) {
      console.error(`Error cargando la página ${page}:`, err);
      cont.innerHTML = `
        <div class="empty-state" style="padding:60px 20px;text-align:center;">
          <i class="fas fa-exclamation-circle" style="font-size:48px;color:#ef4444;margin-bottom:16px;"></i>
          <h3>Error al cargar la página</h3>
          <p>${String(err.message || 'Error inesperado.').replace(/</g, '&lt;')}</p>
        </div>`;
    }
  }
};

window.App = App;
document.addEventListener('DOMContentLoaded', () => App.init());
