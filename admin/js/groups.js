// admin/js/groups.js — Groups surface

import { MOCK_GROUPS } from '/js/network/api.js';
import { openForm, closeSheet } from '/js/utility/sheet.js';
import { showToast } from '/js/utility/toast.js';
import { confirmModal } from './components/confirm.js';
import { groupRow, emptyState } from './components/cards.js';
import { buildGroupForm, readGroupForm } from './components/forms.js';

let groups = [];
let showDeleted = false;

export function initGroups() {
  seedGroupsState();

  document.getElementById('add-group-btn')?.addEventListener('click', () => openGroupSheet(null));

  document.getElementById('groups-show-deleted')?.addEventListener('change', (e) => {
    showDeleted = e.target.checked;
    renderGroupsList();
  });

  window.addEventListener('admin:add-group', () => openGroupSheet(null));

  renderGroupsList();
}

function seedGroupsState() {
  groups = MOCK_GROUPS.map(g => ({
    ...g,
    status: 'live',
    updated_at: new Date(Date.now() - Math.random() * 30 * 86400000).toISOString(),
  }));
}

function renderGroupsList() {
  const container = document.getElementById('groups-list-container');
  if (!container) return;
  container.innerHTML = '';

  const visible = showDeleted ? groups : groups.filter(g => g.status !== 'deleted');

  if (!visible.length) {
    container.appendChild(emptyState({
      icon: '◈',
      title: 'No groups yet',
      body: 'Add the first indigenous group.',
      actionLabel: 'Add group',
      onAction: () => openGroupSheet(null),
    }));
    return;
  }

  const sorted = [...visible].sort((a, b) => a.name.localeCompare(b.name));

  sorted.forEach((group) => {
    const actions = [];
    if (group.status !== 'deleted') {
      actions.push({ label: 'Edit', onClick: () => openGroupSheet(group.id) });
      actions.push({ label: 'Soft-delete', variant: 'danger', onClick: () => confirmSoftDeleteGroup(group.id) });
    } else {
      actions.push({ label: 'Restore', onClick: () => restoreGroup(group.id) });
    }

    container.appendChild(groupRow({
      group,
      onEdit: (g) => openGroupSheet(g.id),
      actions,
    }));
  });
}

function openGroupSheet(groupId) {
  const isEdit = groupId !== null;
  const group = isEdit ? groups.find(g => g.id === groupId) : null;
  const form = buildGroupForm({ group, isEdit });

  // Group-specific validation: at least one link
  const banner = form.querySelector('[data-validation]');
  const saveBtn = () => document.querySelector('#sheet-actions .btn-primary');
  const wa = form.querySelector('[name="whatsapp"]');
  const ext = form.querySelector('[name="external"]');

  function check() {
    const ok = (wa.value.trim() || ext.value.trim());
    banner.hidden = !!ok;
    const btn = saveBtn();
    if (btn) btn.disabled = !ok;
  }
  wa.addEventListener('input', check);
  ext.addEventListener('input', check);

  openForm({
    element: form,
    title: isEdit ? 'Edit group' : 'Add group',
    afterMount: () => check(),
    actions: [
      { label: 'Cancel', variant: 'secondary', onClick: closeSheet },
      { label: 'Save', variant: 'primary', onClick: () => saveGroup(form, isEdit, groupId) },
    ],
  });
}

function saveGroup(form, isEdit, groupId) {
  const data = readGroupForm(form);
  if (!data.name) return;
  if (!data.whatsapp && !data.external) return;

  if (isEdit) {
    const g = groups.find(x => x.id === groupId);
    if (!g) return;
    Object.assign(g, { ...data, updated_at: new Date().toISOString() });
    closeSheet();
    showToast(`${data.name} updated.`);
  } else {
    groups.push({
      id: Math.max(0, ...groups.map(g => g.id)) + 1,
      ...data,
      status: 'live',
      updated_at: new Date().toISOString(),
    });
    closeSheet();
    showToast(`${data.name} added.`);
  }
  renderGroupsList();
}

async function confirmSoftDeleteGroup(groupId) {
  const group = groups.find(g => g.id === groupId);
  if (!group) return;

  const ok = await confirmModal({
    title: 'Remove group?',
    body: `<p>Remove <strong>${escape(group.name)}</strong> from the app? It can be restored later.</p>`,
    confirmLabel: 'Remove',
    variant: 'danger',
  });
  if (!ok) return;

  group.status = 'deleted';
  group.updated_at = new Date().toISOString();
  showToast(`${group.name} removed.`);
  renderGroupsList();
}

function restoreGroup(groupId) {
  const group = groups.find(g => g.id === groupId);
  if (!group) return;
  group.status = 'live';
  group.updated_at = new Date().toISOString();
  showToast(`${group.name} restored.`);
  renderGroupsList();
}

function escape(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}