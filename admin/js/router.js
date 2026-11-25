// admin/js/router.js — tiny hash router with :id params
// parse('/#/faculty/3') → { name: 'faculty', params: { id: '3' } }

const listeners = new Set();

export function parseRoute(hash = window.location.hash) {
  // '#/faculty/3' → ['faculty', '3']
  const clean = hash.replace(/^#\/?/, '').replace(/\/$/, '');
  if (!clean) return { name: '', params: {} };

  const parts = clean.split('/');
  const name = parts[0];
  const params = {};

  // Convention: #/faculty/:id
  if (parts[1] !== undefined) params.id = parts[1];

  return { name, params };
}

export function navigate(path) {
  const hash = path.startsWith('#') ? path : `#/${path}`;
  if (window.location.hash === hash) return;
  window.location.hash = hash;
}

export function onRouteChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function startRouter() {
  const fire = () => {
    const route = parseRoute();
    for (const fn of listeners) fn(route);
  };
  window.addEventListener('hashchange', fire);
  // Fire once on boot (after callers have subscribed)
  queueMicrotask(fire);
  return fire;
}