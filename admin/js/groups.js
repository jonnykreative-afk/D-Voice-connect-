// admin/js/groups.js — Groups surface
import { api } from '/js/network/admin.js';
import { openForm, closeSheet } from '/js/utility/sheet.js';
import { showToast } from '/js/utility/toast.js';
import { confirmModal } from './components/confirm.js';
import { groupRow, emptyState } from './components/cards.js';
import { buildGroupForm, readGroupForm } from './components/forms.js';

let groups = [];
let showDeleted = false;

export async function initGroups() {
  document.getElementById('add-group-btn')?.addEventListener('click', () => openGroupSheet(null));
  document.getElementById('groups-show-deleted')?.addEventListener('change', (e) => {
    showDeleted = e.target.checked;
    renderGroupsList();
  });
  window.addEventListener('admin:add-group', () => openGroupSheet(null));
  
  await seedGroupsState();
  renderGroupsList();
}

async function seedGroupsState() {
  try {
    // Fetch all groups (including deleted) so the local toggle works instantly
    groups = await api.groups.list(true); 
  } catch (err) {
    console.error('[groups] Failed to load groups:', err);
    groups = [];
  }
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

async function saveGroup(form, isEdit, groupId) {
  const data = readGroupForm(form);
  if (!data.name) return;
  if (!data.whatsapp && !data.external) return;

  try {
    if (isEdit) {
      const updated = await api.groups.update(groupId, data);
      const idx = groups.findIndex(x => x.id === groupId);
      if (idx !== -1) groups[idx] = { ...groups[idx], ...updated };
      closeSheet();
      showToast(`${data.name} updated.`);
    } else {
      // Backend generates the UUID, we just push the response
      const newGroup = await api.groups.create(data);
      groups.push(newGroup);
      closeSheet();
      showToast(`${data.name} added.`);
    }
  } catch (err) {
    console.error('[groups] Save failed:', err);
    showToast('Failed to save group. Check console.');
    return; // Don't render or close if it failed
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

  try {
    await api.groups.softDelete(groupId);
    group.status = 'deleted';
    group.updated_at = new Date().toISOString();
    showToast(`${group.name} removed.`);
  } catch (err) {
    console.error('[groups] Soft-delete failed:', err);
    showToast('Failed to remove group.');
    return;
  }
  
  renderGroupsList();
}

async function restoreGroup(groupId) {
  const group = groups.find(g => g.id === groupId);
  if (!group) return;

  try {
    await api.groups.restore(groupId);
    group.status = 'live';
    group.updated_at = new Date().toISOString();
    showToast(`${group.name} restored.`);
  } catch (err) {
    console.error('[groups] Restore failed:', err);
    showToast('Failed to restore group.');
    return;
  }
  
  renderGroupsList();
}

function escape(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}