// sheet.js — D'voice Admin bottom sheet with caller-context modes
// Modes: viewer | form | preview
// The sheet adjusts its chrome based on who called it.

import { StateView } from './state-view.js';

let sheetStateView;
let currentMode = null;
let currentResourceId = null;
let originElement = null;
let actionBarEl = null;
let handleEl = null;

// Mode configurations
const MODES = {
  viewer: {
    showHandle: true,
    showActionBar: false,
    dismissOnOverlay: true,
    dismissOnEscape: true,
  },
  form: {
    showHandle: true,
    showActionBar: true,
    dismissOnOverlay: false, // prevent accidental data loss
    dismissOnEscape: true,
  },
  preview: {
    showHandle: true,
    showActionBar: true,
    dismissOnOverlay: true,
    dismissOnEscape: true,
  },
};

export function initSheet() {
  const container = document.querySelector('[data-state="sheet-content"]');
  if (!container) return;

  sheetStateView = new StateView(container);
  actionBarEl = document.getElementById('sheet-actions');
  handleEl = document.getElementById('sheet-handle');

  const overlay = document.getElementById('sheet-overlay');

  // Overlay click — mode-dependent dismiss
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay && MODES[currentMode]?.dismissOnOverlay) {
      closeSheet();
    }
  });

  // Escape — mode-dependent dismiss
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && overlay.classList.contains('open')) {
      if (MODES[currentMode]?.dismissOnEscape) {
        closeSheet();
      }
    }
  });
}

/**
 * Open the sheet in a specific mode.
 *
 * @param {Object} options
 * @param {string} options.mode — 'viewer' | 'form' | 'preview'
 * @param {string|number} [options.resourceId] — resource identifier (viewer/preview)
 * @param {HTMLElement} [options.origin] — element to return focus to on close
 * @param {Function} [options.render] — async fn returning HTML string OR HTMLElement
 * @param {HTMLElement} [options.element] — pre-built content node (takes precedence over render)
 * @param {Function} [options.afterMount] — called with the data container after content mounts
 * @param {Array} [options.actions] — [{ label, variant, onClick, disabled }] for form/preview modes
 * @param {string} [options.title] — accessible title for the sheet dialog
 */
export async function openSheet(options) {
  const {
    mode = 'viewer',
    resourceId = null,
    origin = null,
    render = null,
    element = null,
    afterMount = null,
    actions = [],
    title = 'Sheet',
  } = options;

  if (!MODES[mode]) {
    console.warn(`sheet.js: unknown mode "${mode}", falling back to viewer`);
  }

  currentMode = MODES[mode] ? mode : 'viewer';
  currentResourceId = resourceId;
  originElement = origin;

  const overlay = document.getElementById('sheet-overlay');
  const sheet = overlay.querySelector('.sheet');
  const config = MODES[currentMode];

  // Apply mode chrome
  sheet.setAttribute('aria-label', title);
  handleEl.style.display = config.showHandle ? '' : 'none';
  if (actionBarEl) {
    actionBarEl.hidden = !config.showActionBar
  
    // Build action bar (always clear it, even if empty, so stale buttons don't linger)
    actionBarEl.innerHTML = '';
    if (config.showActionBar && actions.length) {
      actions.forEach((action) => {
        const btn = document.createElement('button');
        btn.className = `btn btn-${action.variant || 'secondary'}`;
        btn.textContent = action.label;
        btn.disabled = !!action.disabled;
        if (action.onClick) {
          btn.addEventListener('click', action.onClick);
        }
        actionBarEl.appendChild(btn);
      });
    }
  }

  // Show overlay
  overlay.classList.add('open');
  document.body.style.overflow = 'hidden';

  // ---------- Content mounting ----------
  const host = sheetStateView.getDataContainer();

  function mountContent(node) {
    sheetStateView.setData();
    host.innerHTML = '';
    if (node instanceof HTMLElement) {
      host.appendChild(node);
    } else {
      // Back-compat: render() returned a string
      host.innerHTML = node;
    }
    if (typeof afterMount === 'function') {
      afterMount(host);
    }
  }

  // 1) Pre-built element wins
  if (element instanceof HTMLElement) {
    mountContent(element);
    return;
  }

  // 2) render() — supports sync/async, string/HTMLElement returns
  if (render && typeof render === 'function') {
    sheetStateView.setLoading();
    try {
      const result = await render(resourceId);
      mountContent(result);
    } catch (err) {
      console.error('sheet.js render error:', err);
      sheetStateView.setError();
    }
    return;
  }

  // 3) Nothing to show
  sheetStateView.setEmpty();
}

export function closeSheet() {
  const overlay = document.getElementById('sheet-overlay');
  overlay.classList.remove('open');
  document.body.style.overflow = '';
  currentMode = null;
  currentResourceId = null;
  window.dispatchEvent(new Event('sheet:closed'));
  if (originElement) { originElement.focus(); originElement = null; }
}

// ---------- Convenience wrappers (dual-API) ----------
// Accepts BOTH:
//   old positional: openForm(origin, renderFn, actions, title)
//   new object:     openForm({ element, actions, title, afterMount })
//
// Once the student app migrates to the object form, delete the positional branch.

function isOptionsObject(arg) {
  return arg !== null && typeof arg === 'object' && !(arg instanceof HTMLElement) && !Array.isArray(arg);
}

export function openViewer(a, b, c, d) {
  if (isOptionsObject(a)) {
    return openSheet({ mode: 'viewer', title: 'Resource detail', ...a });
  }
  // legacy positional: (resourceId, origin, renderFn, title)
  return openSheet({ mode: 'viewer', resourceId: a, origin: b, render: c, title: d || 'Resource detail' });
}

export function openForm(a, b, c, d) {
  if (isOptionsObject(a)) {
    return openSheet({ mode: 'form', title: 'Edit', ...a });
  }
  // legacy positional: (origin, renderFn, actions, title)
  return openSheet({ mode: 'form', origin: a, render: b, actions: c || [], title: d || 'Edit' });
}

export function openPreview(a, b, c, d, e) {
  if (isOptionsObject(a)) {
    return openSheet({ mode: 'preview', title: 'Preview', ...a });
  }
  // legacy positional: (resourceId, origin, renderFn, actions, title)
  return openSheet({ mode: 'preview', resourceId: a, origin: b, render: c, actions: d || [], title: e || 'Preview' });
}

// ---------- Getters ----------
export function getSheetStateView() {
  return sheetStateView;
}

export function getCurrentResourceId() {
  return currentResourceId;
}

export function getCurrentMode() {
  return currentMode;
}

export function isSheetOpen() {
  return document.getElementById('sheet-overlay')?.classList.contains('open') || false;
}
