// admin/js/faculty.js — Faculty surface
// Level 1: list. Level 2: detail + resources.
// Enforces the 3-published-resource floor.

import { MOCK_RESOURCES, FILTER_OPTIONS } from '/js/network/api.js';
import { openForm, closeSheet, openPreview } from '/js/utility/sheet.js';
import { showToast } from '/js/utility/toast.js';
import { Combobox } from '/js/utility/combobox.js';
import { onRouteChange, navigate } from './router.js';
import { confirmModal } from './components/confirm.js';
import {
  facultyRow, resourceRow, emptyState,
} from './components/cards.js';
import {
  buildFacultyForm, readFacultyForm,
  buildResourceForm, readResourceForm,
} from './components/forms.js';

let faculties = [];
let resources = [];
let currentFacultyId = null;
let intentMode = false;

let showDeleted = false; // faculty detail only
let addAnotherToggle = false;

/* ---------- Init ---------- */
export function initFaculty() {
  seedAdminState();
  wireEvents();
  onRouteChange(handleFacultyRoute);
}

function wireEvents() {
  document.getElementById('create-faculty-btn')?.addEventListener('click', openCreateFacultySheet);

  document.getElementById('faculty-back-btn')?.addEventListener('click', () => navigate('faculty'));

  document.getElementById('add-resource-btn')?.addEventListener('click', () => {
    openResourceSheet(null, currentFacultyId);
  });

  document.getElementById('faculty-show-deleted')?.addEventListener('change', (e) => {
    showDeleted = e.target.checked;
    const f = faculties.find(x => x.id === currentFacultyId);
    if (f) renderFacultyDetail(f);
  });

  document.getElementById('faculty-detail-name')?.addEventListener('click', startInlineRename);

  window.addEventListener('admin:enter-intent-mode', enterIntentMode);

  window.addEventListener('admin:add-resource-requested', () => {
    if (currentFacultyId) openResourceSheet(null, currentFacultyId);
  });
}

function seedAdminState() {
  const facultyNames = [...new Set(MOCK_RESOURCES.map(r => r.faculty))];
  faculties = facultyNames.map((name, i) => {
    const rows = MOCK_RESOURCES.filter(r => r.faculty === name);
    const publishedCount = rows.filter(r => !r.unavailable).length;
    return {
      id: i + 1,
      name,
      status: publishedCount >= 3 ? 'public' : 'unlisted',
      publishedCount,
      studentCount: Math.floor(Math.random() * 500) + 50,
      created_at: new Date(Date.now() - Math.random() * 90 * 86400000).toISOString(),
    };
  });

  resources = MOCK_RESOURCES.map(r => ({
    ...r,
    status: 'published',
    updated_at: new Date(r.date).toISOString(),
    faculty_id: faculties.find(f => f.name === r.faculty)?.id,
  }));
}

/* ---------- Route handling ---------- */
function handleFacultyRoute({ name, params }) {
  if (name !== 'faculty') return;
  const id = params?.id ? parseInt(params.id, 10) : null;
  if (id) showFacultyDetail(id);
  else showFacultyList();
}

function showFacultyList() {
  currentFacultyId = null;
  document.getElementById('faculty-list-view').hidden = false;
  document.getElementById('faculty-detail-view').hidden = true;
  renderFacultyList();
}

function showFacultyDetail(id) {
  const faculty = faculties.find(f => f.id === id);
  if (!faculty) { navigate('faculty'); return; }
  currentFacultyId = id;
  document.getElementById('faculty-list-view').hidden = true;
  document.getElementById('faculty-detail-view').hidden = false;
  renderFacultyDetail(faculty);
}

/* ---------- Level 1 ---------- */
function renderFacultyList() {
  const container = document.getElementById('faculty-list-container');
  if (!container) return;
  container.innerHTML = '';

  if (intentMode) {
    const prompt = document.createElement('div');
    prompt.className = 'intent-prompt';
    prompt.textContent = 'Pick a faculty to add a resource to.';
    container.appendChild(prompt);
  }

  if (!faculties.length) {
    container.appendChild(emptyState({
      icon: '◈',
      title: 'No faculties yet',
      body: 'Create one to start adding resources.',
      actionLabel: 'Create faculty',
      onAction: openCreateFacultySheet,
    }));
    return;
  }

  const sorted = [...faculties].sort((a, b) => {
    if (a.status !== b.status) return a.status === 'unlisted' ? -1 : 1;
    if (a.status === 'unlisted') return a.publishedCount - b.publishedCount;
    return a.name.localeCompare(b.name);
  });

  sorted.forEach((faculty) => {
    container.appendChild(facultyRow({
      faculty,
      onClick: (f) => {
        if (intentMode) {
          intentMode = false;
          openResourceSheet(null, f.id);
        } else {
          navigate(`faculty/${f.id}`);
        }
      },
    }));
  });
}

/* ---------- Level 2 ---------- */
function renderFacultyDetail(faculty) {
  const nameEl = document.getElementById('faculty-detail-name');
  nameEl.textContent = faculty.name;
  nameEl.contentEditable = 'false';
  nameEl.classList.remove('editing');

  updateFacultyBadge(faculty);

  document.getElementById('faculty-detail-meta').textContent =
    `${faculty.publishedCount} published resource${faculty.publishedCount !== 1 ? 's' : ''} · ${faculty.studentCount} students signed up`;

  document.getElementById('faculty-show-deleted').checked = showDeleted;

  renderResourceList(faculty);
}

function updateFacultyBadge(faculty) {
  const badge = document.getElementById('faculty-detail-badge');
  if (faculty.status === 'public') {
    badge.className = 'badge badge-public';
    badge.textContent = 'Public';
  } else {
    badge.className = 'badge badge-unlisted';
    badge.textContent = `Unlisted (${faculty.publishedCount}/3)`;
  }
}

function renderResourceList(faculty) {
  const container = document.getElementById('faculty-resources-container');
  container.innerHTML = '';

  const own = resources.filter(r => r.faculty_id === faculty.id);
  const visible = showDeleted ? own : own.filter(r => r.status !== 'deleted');

  if (!visible.length) {
    container.appendChild(emptyState({
      icon: '◈',
      title: 'No resources yet',
      body: 'Add the first resource to this faculty.',
    }));
    return;
  }

  const order = { published: 0, draft: 1, deleted: 2 };
  const sorted = [...visible].sort((a, b) => {
    if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
    return new Date(b.updated_at) - new Date(a.updated_at);
  });

  sorted.forEach((resource) => {
    const actions = [];
    if (resource.status === 'draft') {
      actions.push({ label: 'Publish', onClick: () => publishResource(resource.id) });
    }
    if (resource.status !== 'deleted') {
      actions.push({ label: 'Edit', onClick: () => openResourceSheet(resource.id, faculty.id) });
      actions.push({ label: 'Soft-delete', variant: 'danger', onClick: () => confirmSoftDeleteResource(resource.id) });
    } else {
      actions.push({ label: 'Restore', onClick: () => restoreResource(resource.id) });
    }

    container.appendChild(resourceRow({
      resource,
      onEdit: (r) => openResourceSheet(r.id, faculty.id),
      actions,
    }));
  });
}

/* ---------- Create faculty ---------- */
function openCreateFacultySheet() {
  const form = buildFacultyForm();

  openForm({
    element: form,
    title: 'Create faculty',
    actions: [
      { label: 'Cancel', variant: 'secondary', onClick: closeSheet },
      {
        label: 'Create',
        variant: 'primary',
        onClick: () => {
          const { name } = readFacultyForm(form);
          if (!name) return;

          const newFaculty = {
            id: Math.max(0, ...faculties.map(f => f.id)) + 1,
            name,
            status: 'unlisted',
            publishedCount: 0,
            studentCount: 0,
            created_at: new Date().toISOString(),
          };
          faculties.push(newFaculty);
          closeSheet();
          showToast(`${name} created.`);

          if (intentMode) {
            intentMode = false;
            openResourceSheet(null, newFaculty.id);
          } else {
            renderFacultyList();
          }
        },
      },
    ],
  });
}

/* ---------- Rename ---------- */
function startInlineRename() {
  const nameEl = document.getElementById('faculty-detail-name');
  const faculty = faculties.find(f => f.id === currentFacultyId);
  if (!faculty) return;

  const original = faculty.name;
  nameEl.contentEditable = 'true';
  nameEl.classList.add('editing');
  nameEl.focus();

  const range = document.createRange();
  range.selectNodeContents(nameEl);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);

  function finish() {
    nameEl.contentEditable = 'false';
    nameEl.classList.remove('editing');
    nameEl.removeEventListener('blur', finish);
    nameEl.removeEventListener('keydown', onKey);

    const next = nameEl.textContent.trim();
    if (!next || next === original) {
      nameEl.textContent = original;
      return;
    }
    confirmRename(faculty, original, next);
  }

  function onKey(e) {
    if (e.key === 'Enter') { e.preventDefault(); nameEl.blur(); }
    else if (e.key === 'Escape') { nameEl.textContent = original; nameEl.blur(); }
  }

  nameEl.addEventListener('blur', finish);
  nameEl.addEventListener('keydown', onKey);
}

async function confirmRename(faculty, oldName, newName) {
  const affected = resources.filter(r => r.faculty_id === faculty.id && r.status === 'published').length;

  const ok = await confirmModal({
    title: 'Rename faculty?',
    body: `<p>Renaming <strong>${escape(oldName)}</strong> to <strong>${escape(newName)}</strong> changes the public label on ${affected} published resource${affected !== 1 ? 's' : ''} and ${faculty.studentCount} student sign-ups.</p>`,
    confirmLabel: 'Rename',
    variant: 'primary',
  });

  if (!ok) {
    document.getElementById('faculty-detail-name').textContent = oldName;
    return;
  }

  faculty.name = newName;
  resources.forEach(r => { if (r.faculty_id === faculty.id) r.faculty = newName; });
  document.getElementById('faculty-detail-name').textContent = newName;
  document.getElementById('faculty-detail-meta').textContent =
    `${faculty.publishedCount} published resource${faculty.publishedCount !== 1 ? 's' : ''} · ${faculty.studentCount} students signed up`;
  showToast(`${oldName} renamed to ${newName}`);
}

/* ---------- Resource sheet ---------- */
function openResourceSheet(resourceId, facultyId) {
  const isEdit = resourceId !== null;
  const resource = isEdit ? resources.find(r => r.id === resourceId) : null;
  const faculty = faculties.find(f => f.id === (facultyId || resource?.faculty_id));
  if (!faculty) return;

  const form = buildResourceForm({ resource, faculty, isEdit, addAnother: addAnotherToggle });

  openForm({
    element: form,
    title: isEdit ? 'Edit resource' : 'Add resource',
    afterMount: () => wireResourceForm(form, { isEdit, resource, faculty, resourceId }),
    actions: [
      { label: 'Cancel', variant: 'secondary', onClick: closeSheet },
      ...(isEdit ? [] : [{ label: 'Save as draft', variant: 'secondary', onClick: () => saveResource(form, { isEdit, resource, faculty, resourceId, asDraft: true }) }]),
      {
        label: isEdit ? 'Save' : 'Publish',
        variant: 'primary',
        onClick: () => saveResource(form, { isEdit, resource, faculty, resourceId, asDraft: false }),
      },
    ],
  });
}

function wireResourceForm(form, ctx) {
  const facultyInput = form.querySelector('[name="facultyInput"]');
  const menu = form.querySelector('[data-faculty-menu]');

  const combobox = new Combobox({
    inputEl: facultyInput,
    menuEl: menu,
    source: faculties.map(f => ({ id: f.id, name: f.name })),
    placeholder: 'Select faculty',
    allowEmpty: true,
    onChange: (picked) => {
      if (picked) facultyInput.dataset.facultyId = picked.value;
    },
  });
  combobox.setValue(ctx.faculty.id, ctx.faculty.name);
  facultyInput.dataset.facultyId = ctx.faculty.id;

  // Add-another toggle
  const toggle = form.querySelector('[data-add-another]');
  toggle?.addEventListener('click', () => {
    addAnotherToggle = !addAnotherToggle;
    toggle.classList.toggle('on', addAnotherToggle);
  });

  // A2 warning (edit mode)
  if (ctx.isEdit && ctx.resource) {
    const warningEl = form.querySelector('[data-warning]');
    const levelSelect = form.querySelector('[name="level"]');
    const saveBtn = document.querySelector('#sheet-actions .btn-primary');

    function checkBlock() {
      const newFacultyId = parseInt(facultyInput.dataset.facultyId, 10);
      const newLevel = levelSelect.value;
      const facultyChanged = newFacultyId !== ctx.faculty.id;
      const levelChanged = newLevel !== ctx.resource.level;

      if (!facultyChanged && !levelChanged) {
        warningEl.hidden = true;
        saveBtn.disabled = false;
        return;
      }
      warningEl.hidden = false;
      warningEl.className = 'warning-banner';

      if (facultyChanged) {
        const originPublished = resources.filter(r => r.faculty_id === ctx.faculty.id && r.status === 'published' && r.id !== ctx.resource.id).length;
        if (originPublished < 3) {
          warningEl.classList.add('blocking');
          warningEl.textContent = `Saving this would leave ${ctx.faculty.name} with ${originPublished} published resources. Add another resource to ${ctx.faculty.name} or change another resource's faculty before moving this one.`;
          saveBtn.disabled = true;
          return;
        }
      }
      warningEl.textContent = 'This changes who sees this under "Recently added."';
      saveBtn.disabled = false;
    }

    facultyInput.addEventListener('change', checkBlock);
    levelSelect.addEventListener('change', checkBlock);
    new MutationObserver(checkBlock).observe(facultyInput, { attributes: true, attributeFilter: ['data-faculty-id'] });
  }
}

function saveResource(form, ctx) {
  const data = readResourceForm(form);
  if (!data.title || !data.code || !data.courseTitle || !data.facultyId) return;

  const faculty = faculties.find(f => f.id === data.facultyId);
  if (!faculty) return;

  if (ctx.isEdit) {
    const r = resources.find(x => x.id === ctx.resourceId);
    if (!r) return;
    const origin = faculties.find(f => f.id === r.faculty_id);
    const facultyChanged = data.facultyId !== r.faculty_id;

    if (facultyChanged && origin) {
      const after = resources.filter(x => x.faculty_id === origin.id && x.status === 'published' && x.id !== r.id).length;
      if (after < 3) return;
    }

    const wasPublished = r.status === 'published';
    Object.assign(r, {
      ...data,
      faculty: faculty.name,
      updated_at: new Date().toISOString(),
    });

    closeSheet();

    if (wasPublished && !ctx.asDraft) showToast(`${data.title} updated.`);
    else if (ctx.asDraft) { r.status = 'draft'; showToast(`${data.title} saved as draft.`); }
    else { r.status = 'published'; showToast(`${data.title} published.`); }

    updateFacultyCounts();
    const cur = faculties.find(f => f.id === currentFacultyId);
    if (cur) renderFacultyDetail(cur);
    return;
  }

  // Add mode
  const newResource = {
    id: Math.max(0, ...resources.map(r => r.id)) + 1,
    ...data,
    faculty: faculty.name,
    date: new Date().toISOString().split('T')[0],
    downloads: 0,
    status: ctx.asDraft ? 'draft' : 'published',
    updated_at: new Date().toISOString(),
  };
  resources.push(newResource);
  updateFacultyCounts();

  if (ctx.asDraft) {
    closeSheet();
    showToast(`${data.title} saved as draft.`);
  } else if (addAnotherToggle) {
    clearResourceForm(form);
    showToast(`Published to ${faculty.name} · ${data.level} level`);
    checkFacultyPublic(faculty);
  } else {
    closeSheet();
    showToast(`Published to ${faculty.name} · ${data.level} level`);
    checkFacultyPublic(faculty);
    showResourcePreview(newResource.id);
  }

  const cur = faculties.find(f => f.id === currentFacultyId);
  if (cur) renderFacultyDetail(cur);
}

function clearResourceForm(form) {
  ['title', 'code', 'courseTitle', 'contributor', 'description', 'file'].forEach(n => {
    const input = form.querySelector(`[name="${n}"]`);
    if (input) input.value = '';
  });
  ['type', 'format', 'level'].forEach(n => {
    const sel = form.querySelector(`[name="${n}"]`);
    if (sel) sel.selectedIndex = 0;
  });
}

function checkFacultyPublic(faculty) {
  const count = resources.filter(r => r.faculty_id === faculty.id && r.status === 'published').length;
  faculty.publishedCount = count;
  if (count >= 3 && faculty.status !== 'public') {
    faculty.status = 'public';
    setTimeout(() => showToast(`${faculty.name} is now public`), 500);
  } else if (count < 3 && faculty.status === 'public') {
    faculty.status = 'unlisted';
  }
}

function updateFacultyCounts() {
  faculties.forEach((f) => {
    f.publishedCount = resources.filter(r => r.faculty_id === f.id && r.status === 'published').length;
    f.status = f.publishedCount >= 3 ? 'public' : 'unlisted';
  });
}

/* ---------- Preview ---------- */
function showResourcePreview(resourceId) {
  const resource = resources.find(r => r.id === resourceId);
  if (!resource) return;

  const body = document.createElement('div');
  body.style.padding = '20px';
  body.innerHTML = `
    <div style="display:flex;gap:8px;margin-bottom:12px;">
      <span class="badge badge-${resource.status === 'published' ? 'published' : 'draft'}">${resource.status === 'published' ? 'Published' : 'Draft'}</span>
      <span class="badge badge-draft">${escape(resource.format)}</span>
    </div>
    <h3 style="font-size:18px;font-weight:700;margin-bottom:8px;">${escape(resource.title)}</h3>
    <p style="color:var(--text-muted);font-size:14px;margin-bottom:4px;">${escape(resource.code)} · ${escape(resource.courseTitle)}</p>
    <p style="color:var(--text-muted);font-size:14px;margin-bottom:16px;">${escape(resource.faculty)} · ${escape(resource.level)} level · ${escape(resource.type)}</p>
    ${resource.description ? `<p style="font-size:14px;line-height:1.6;margin-bottom:16px;">${escape(resource.description)}</p>` : ''}
    <p style="font-size:13px;color:var(--text-dim);">Contributed by ${escape(resource.contributor || 'Unknown')}</p>
  `;

  openPreview({
    resourceId,
    element: body,
    title: 'Resource preview',
    actions: [
      { label: 'Close', variant: 'secondary', onClick: closeSheet },
      {
        label: 'Add another',
        variant: 'primary',
        onClick: () => {
          closeSheet();
          openResourceSheet(null, currentFacultyId);
        },
      },
    ],
  });
}

/* ---------- Publish draft ---------- */
function publishResource(resourceId) {
  const r = resources.find(x => x.id === resourceId);
  if (!r) return;
  r.status = 'published';
  r.updated_at = new Date().toISOString();
  const f = faculties.find(x => x.id === r.faculty_id);
  showToast(`${r.title} published.`);
  checkFacultyPublic(f);
  updateFacultyCounts();
  const cur = faculties.find(x => x.id === currentFacultyId);
  if (cur) renderFacultyDetail(cur);
}

/* ---------- Soft-delete ---------- */
async function confirmSoftDeleteResource(resourceId) {
  const resource = resources.find(r => r.id === resourceId);
  if (!resource) return;
  const faculty = faculties.find(f => f.id === resource.faculty_id);
  const after = resources.filter(r => r.faculty_id === faculty.id && r.status === 'published' && r.id !== resourceId).length;
  const wouldDrop = after < 3;

  const ok = await confirmModal({
    title: 'Remove resource?',
    body: `
      <p>This removes <strong>${escape(resource.title)}</strong> from ${escape(faculty.name)}. ${escape(faculty.name)} has ${faculty.publishedCount} published resources; deleting this one would leave ${after}.</p>
      ${wouldDrop
        ? `<p class="modal-warning">This would drop ${escape(faculty.name)} below the 3-resource minimum. Add another published resource first, or edit another resource's faculty.</p>`
        : '<p>It can be restored later.</p>'}
    `,
    confirmLabel: 'Remove',
    variant: 'danger',
    confirmDisabled: wouldDrop,
  });

  if (!ok) return;
  resource.status = 'deleted';
  resource.updated_at = new Date().toISOString();
  showToast(`${resource.title} removed.`);
  updateFacultyCounts();
  const cur = faculties.find(f => f.id === currentFacultyId);
  if (cur) renderFacultyDetail(cur);
}

/* ---------- Restore ---------- */
function restoreResource(resourceId) {
  const r = resources.find(x => x.id === resourceId);
  if (!r) return;
  r.status = 'draft';
  r.updated_at = new Date().toISOString();
  showToast(`${r.title} restored.`);
  updateFacultyCounts();
  const cur = faculties.find(f => f.id === currentFacultyId);
  if (cur) renderFacultyDetail(cur);
}

/* ---------- Intent mode ---------- */
export function enterIntentMode() {
  intentMode = true;
  navigate('faculty');
  if (document.getElementById('faculty-list-view').hidden === false) renderFacultyList();
}

/* ---------- Util ---------- */
function escape(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}