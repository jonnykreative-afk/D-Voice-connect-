// admin/js/shell.js — admin SPA shell
// Responsibility: sidebar chrome, view switching, init order. Nothing else.

import { startRouter, onRouteChange, parseRoute } from './router.js';
import { initSheet } from '/js/utility/sheet.js';
import { initOverview } from './overview.js';
import { initFaculty } from './faculty.js';
import { initNews } from './news.js';
import { initGroups } from './groups.js';

const ROUTES = {
  overview: { title: 'Overview' },
  faculty:  { title: 'Faculty' },
  news:     { title: 'News' },
  groups:   { title: 'Groups' },
};
const DEFAULT_ROUTE = 'overview';

/* ---------- DOM refs ---------- */
const sidebar        = document.getElementById('admin-sidebar');
const sidebarOverlay = document.getElementById('sidebar-overlay');
const menuTrigger    = document.getElementById('menu-trigger');
const topbarTitle    = document.getElementById('topbar-title');
const navItems       = document.querySelectorAll('.nav-item');
const views          = document.querySelectorAll('.admin-view');

/* ---------- Sidebar chrome ---------- */
function openSidebar() {
  sidebar.classList.add('open');
  sidebarOverlay.classList.add('open');
  menuTrigger.setAttribute('aria-expanded', 'true');
  document.body.style.overflow = 'hidden';
}
function closeSidebar() {
  sidebar.classList.remove('open');
  sidebarOverlay.classList.remove('open');
  menuTrigger.setAttribute('aria-expanded', 'false');
  document.body.style.overflow = '';
}
menuTrigger.addEventListener('click', () => {
  sidebar.classList.contains('open') ? closeSidebar() : openSidebar();
});
sidebarOverlay.addEventListener('click', closeSidebar);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && sidebar.classList.contains('open')) {
    closeSidebar();
    menuTrigger.focus();
  }
});
navItems.forEach((item) => {
  item.addEventListener('click', () => {
    if (window.innerWidth < 768) closeSidebar();
  });
});

/* ---------- View switching ---------- */
function setActiveView(routeName) {
  const known = ROUTES[routeName] ? routeName : DEFAULT_ROUTE;

  navItems.forEach((item) => {
    const isActive = item.dataset.route === known;
    item.classList.toggle('active', isActive);
    isActive ? item.setAttribute('aria-current', 'page') : item.removeAttribute('aria-current');
  });

  views.forEach((view) => {
    view.classList.toggle('active', view.dataset.view === known);
  });

  topbarTitle.textContent = ROUTES[known].title;
  document.title = `D'voice Admin — ${ROUTES[known].title}`;
}

/* ---------- Boot ---------- */
function boot() {
  initSheet();
  initOverview();
  initFaculty();
  initNews();
  initGroups();

  // Route → view mapping (shell concern only)
  onRouteChange(({ name }) => {
    setActiveView(name || DEFAULT_ROUTE);
  });

  // Ensure a hash exists before starting
  if (!window.location.hash) {
    window.location.hash = `#/${DEFAULT_ROUTE}`;
  }
  startRouter();
}

boot();