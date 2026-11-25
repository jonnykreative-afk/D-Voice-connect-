// admin/js/components/forms.js — admin form builders + readers
// buildXForm({ data }) → HTMLElement
// readXForm(el) → plain object

import { escapeHtml } from './confirm.js';
import { FILTER_OPTIONS } from '/js/network/api.js';

function formRoot() {
  const root = document.createElement('div');
  root.className = 'form-root';
  root.style.padding = '20px';
  return root;
}

function field(label, inputHtml, hint) {
  return `
    <div class="form-group">
      <label class="form-label">${label}</label>
      ${inputHtml}
      ${hint ? `<p class="form-hint">${hint}</p>` : ''}
    </div>
  `;
}

/* ---------- Faculty ---------- */
export function buildFacultyForm({ name = '' } = {}) {
  const root = formRoot();
  root.innerHTML = `
    <h3 class="form-heading">Create faculty</h3>
    ${field('Faculty name', `<input type="text" class="form-input" name="name" value="${escapeHtml(name)}" placeholder="e.g. Science" autocomplete="off">`)}
  `;
  return root;
}

export function readFacultyForm(root) {
  return {
    name: root.querySelector('[name="name"]')?.value.trim() || '',
  };
}

/* ---------- Resource ---------- */
export function buildResourceForm({ resource = null, faculty, isEdit, addAnother = false } = {}) {
  const root = formRoot();
  const r = resource || {};
  const facultyName = faculty?.name || '';

  root.innerHTML = `
    <h3 class="form-heading">${isEdit ? 'Edit resource' : 'Add resource'}</h3>

    <div class="warning-banner" data-warning hidden></div>

    ${field('Title', `<input type="text" class="form-input" name="title" value="${escapeHtml(r.title || '')}" placeholder="e.g. Calculus II Past Questions 2024">`)}
    ${field('Course code', `<input type="text" class="form-input" name="code" value="${escapeHtml(r.code || '')}" placeholder="e.g. MTH 201">`)}
    ${field('Course title', `<input type="text" class="form-input" name="courseTitle" value="${escapeHtml(r.courseTitle || '')}" placeholder="e.g. Calculus II">`)}

    ${field('Content type', `
      <select class="form-select" name="type">
        ${FILTER_OPTIONS.type.map(t => `<option value="${escapeHtml(t)}" ${r.type === t ? 'selected' : ''}>${escapeHtml(t)}</option>`).join('')}
      </select>
    `)}

    ${field('Format', `
      <select class="form-select" name="format">
        ${FILTER_OPTIONS.format.map(f => `<option value="${escapeHtml(f)}" ${r.format === f ? 'selected' : ''}>${escapeHtml(f)}</option>`).join('')}
      </select>
    `)}

    ${field('Level', `
      <select class="form-select" name="level">
        ${FILTER_OPTIONS.level.map(l => `<option value="${escapeHtml(l)}" ${r.level === l ? 'selected' : ''}>${escapeHtml(l)}</option>`).join('')}
      </select>
    `)}

    ${field('Faculty', `
      <div class="combobox-wrapper">
        <input type="text" class="form-input" name="facultyInput" value="${escapeHtml(facultyName)}" placeholder="Select faculty" autocomplete="off">
        <div class="combobox-menu" data-faculty-menu></div>
      </div>
    `)}

    ${field('Contributor', `<input type="text" class="form-input" name="contributor" value="${escapeHtml(r.contributor || '')}" placeholder="e.g. Dr. Adebayo">`)}

    ${field('Description <span class="form-label-optional">(optional)</span>', `<textarea class="form-textarea" name="description" placeholder="Brief description...">${escapeHtml(r.description || '')}</textarea>`)}

    ${field('File reference', `<input type="text" class="form-input" name="file" value="${escapeHtml(r.file || '')}" placeholder="mock-file-reference.pdf">`, 'Mock string in MVP — no upload yet.')}

    ${!isEdit ? `
      <div class="add-another-row">
        <span class="add-another-label">Add another</span>
        <button type="button" class="toggle ${addAnother ? 'on' : ''}" data-add-another aria-label="Toggle add another">
          <span class="toggle-knob"></span>
        </button>
      </div>
    ` : ''}
  `;

  return root;
}

export function readResourceForm(root) {
  const get = (name) => root.querySelector(`[name="${name}"]`);
  const facultyInput = get('facultyInput');
  return {
    title: get('title')?.value.trim() || '',
    code: get('code')?.value.trim() || '',
    courseTitle: get('courseTitle')?.value.trim() || '',
    type: get('type')?.value || '',
    format: get('format')?.value || '',
    level: get('level')?.value || '',
    facultyId: parseInt(facultyInput?.dataset.facultyId, 10) || null,
    contributor: get('contributor')?.value.trim() || '',
    description: get('description')?.value.trim() || '',
    file: get('file')?.value.trim() || '',
  };
}

/* ---------- News ---------- */
export function buildNewsForm({ item = null, isEdit } = {}) {
  const root = formRoot();
  const n = item || {};
  const bodyText = Array.isArray(n.body) ? n.body.join('\n\n') : '';
  const today = new Date().toISOString().split('T')[0];

  root.innerHTML = `
    <h3 class="form-heading">${isEdit ? 'Edit news item' : 'Add news item'}</h3>

    ${field('Headline', `<input type="text" class="form-input" name="headline" value="${escapeHtml(n.headline || '')}" placeholder="e.g. Faculty of Science opens new computer lab">`)}

    ${field('Body', `<textarea class="form-textarea" name="body" style="min-height: 120px;" placeholder="News body text...">${escapeHtml(bodyText)}</textarea>`)}

    ${field('Source', `<input type="text" class="form-input" name="source" value="${escapeHtml(n.source || '')}" placeholder="Office of the Founder">`, 'Defaults to "Office of the Founder" if left empty.')}

    ${field('Image <span class="form-label-optional">(optional)</span>', `<input type="text" class="form-input" name="image" value="${escapeHtml(n.image || '')}" placeholder="https://... or leave empty">`, 'Mock reference in MVP — no upload yet.')}

    ${field('Date', `<input type="date" class="form-input" name="date" value="${n.date || today}">`)}
  `;

  return root;
}

export function readNewsForm(root) {
  const get = (name) => root.querySelector(`[name="${name}"]`);
  const bodyText = get('body')?.value.trim() || '';
  return {
    headline: get('headline')?.value.trim() || '',
    body: bodyText.split('\n\n').filter(p => p.trim()),
    source: get('source')?.value.trim() || 'Office of the Founder',
    image: get('image')?.value.trim() || null,
    date: get('date')?.value || new Date().toISOString().split('T')[0],
  };
}

/* ---------- Group ---------- */
export function buildGroupForm({ group = null, isEdit } = {}) {
  const root = formRoot();
  const g = group || {};

  root.innerHTML = `
    <h3 class="form-heading">${isEdit ? 'Edit group' : 'Add group'}</h3>

    <div class="warning-banner" data-validation hidden>Add at least one link — WhatsApp or external.</div>

    ${field('Group name', `<input type="text" class="form-input" name="name" value="${escapeHtml(g.name || '')}" placeholder="e.g. Igbo Students Association">`)}

    ${field('Description <span class="form-label-optional">(optional)</span>', `<textarea class="form-textarea" name="description" placeholder="Brief description...">${escapeHtml(g.description || '')}</textarea>`)}

    ${field('WhatsApp link <span class="form-label-optional">(optional)</span>', `<input type="url" class="form-input" name="whatsapp" value="${escapeHtml(g.whatsapp || '')}" placeholder="https://chat.whatsapp.com/...">`)}

    ${field('External link <span class="form-label-optional">(optional)</span>', `<input type="url" class="form-input" name="external" value="${escapeHtml(g.external || '')}" placeholder="https://...">`)}
  `;

  return root;
}

export function readGroupForm(root) {
  const get = (name) => root.querySelector(`[name="${name}"]`);
  return {
    name: get('name')?.value.trim() || '',
    description: get('description')?.value.trim() || null,
    whatsapp: get('whatsapp')?.value.trim() || null,
    external: get('external')?.value.trim() || null,
  };
}