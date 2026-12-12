// admin/js/news.js — News surface
import { api } from '/js/network/admin.js';
import { openForm, closeSheet } from '/js/utility/sheet.js';
import { showToast } from '/js/utility/toast.js';
import { confirmModal } from './components/confirm.js';
import { newsRow, emptyState } from './components/cards.js';
import { buildNewsForm, readNewsForm } from './components/forms.js';

let news = [];
let showDeleted = false;

export async function initNews() {
  document.getElementById('add-news-btn')?.addEventListener('click', () => openNewsSheet(null));
  document.getElementById('news-show-deleted')?.addEventListener('change', (e) => {
    showDeleted = e.target.checked;
    renderNewsList();
  });
  window.addEventListener('admin:add-news', () => openNewsSheet(null));
  
  await seedNewsState();
  renderNewsList();
}

async function seedNewsState() {
  try {
    news = await api.news.list(true);
  } catch (err) {
    console.error('[news] Failed to load news:', err);
    news = [];
  }
}

function renderNewsList() {
  const container = document.getElementById('news-list-container');
  if (!container) return;
  container.innerHTML = '';

  const visible = showDeleted ? news : news.filter(n => n.status !== 'deleted');

  if (!visible.length) {
    container.appendChild(emptyState({
      icon: '◈',
      title: 'No news yet',
      body: 'Publish the first item.',
      actionLabel: 'Add news item',
      onAction: () => openNewsSheet(null),
    }));
    return;
  }

  const sorted = [...visible].sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));
  sorted.forEach((item) => {
    const actions = [];
    if (item.status === 'draft') actions.push({ label: 'Publish', onClick: () => publishNews(item.id) });
    if (item.status !== 'deleted') {
      actions.push({ label: 'Edit', onClick: () => openNewsSheet(item.id) });
      actions.push({ label: 'Soft-delete', variant: 'danger', onClick: () => confirmSoftDeleteNews(item.id) });
    } else {
      actions.push({ label: 'Restore', onClick: () => restoreNews(item.id) });
    }

    container.appendChild(newsRow({
      item,
      onEdit: (n) => openNewsSheet(n.id),
      actions,
    }));
  });
}

function openNewsSheet(newsId) {
  const isEdit = newsId !== null;
  const item = isEdit ? news.find(n => n.id === newsId) : null;
  const form = buildNewsForm({ item, isEdit });

  openForm({
    element: form,
    title: isEdit ? 'Edit news item' : 'Add news item',
    actions: [
      { label: 'Cancel', variant: 'secondary', onClick: closeSheet },
      ...(isEdit && item?.status === 'draft' ? [] : [{ label: 'Save as draft', variant: 'secondary', onClick: () => saveNews(form, isEdit, newsId, true) }]),
      { label: isEdit ? 'Save' : 'Publish', variant: 'primary', onClick: () => saveNews(form, isEdit, newsId, false) },
    ],
  });
}

async function saveNews(form, isEdit, newsId, asDraft) {
  const data = readNewsForm(form);
  if (!data.headline || !data.body.length) return;

  try {
    if (isEdit) {
      const updated = await api.news.update(newsId, data);
      const idx = news.findIndex(x => x.id === newsId);
      if (idx !== -1) {
        news[idx] = { ...news[idx], ...updated };
        news[idx].status = asDraft ? 'draft' : 'published';
      }
      closeSheet();
      showToast(asDraft ? `${data.headline} saved as draft.` : `${data.headline} published.`);
    } else {
      const payload = { 
        ...data, 
        excerpt: data.body[0]?.slice(0, 100) + '...' || '', 
        imageAlt: '',
        status: asDraft ? 'draft' : 'published' 
      };
      const newItem = await api.news.create(payload);
      news.push(newItem);
      closeSheet();
      showToast(asDraft ? `${data.headline} saved as draft.` : `${data.headline} published.`);
    }
  } catch (err) {
    console.error('[news] Save failed:', err);
    showToast('Failed to save news. Check console.');
    return;
  }

  renderNewsList();
}

async function publishNews(id) {
  const item = news.find(n => n.id === id);
  if (!item) return;

  try {
    await api.news.publish(id);
    item.status = 'published';
    item.updated_at = new Date().toISOString();
    showToast(`${item.headline} published.`);
  } catch (err) {
    console.error('[news] Publish failed:', err);
    showToast('Failed to publish news.');
    return;
  }

  renderNewsList();
}

async function confirmSoftDeleteNews(newsId) {
  const item = news.find(n => n.id === newsId);
  if (!item) return;

  const ok = await confirmModal({
    title: 'Remove news item?',
    body: `<p>Remove <strong>${escape(item.headline)}</strong> from the app? It can be restored later.</p>`,
    confirmLabel: 'Remove',
    variant: 'danger',
  });
  if (!ok) return;

  try {
    await api.news.softDelete(newsId);
    item.status = 'deleted';
    item.updated_at = new Date().toISOString();
    showToast(`${item.headline} removed.`);
  } catch (err) {
    console.error('[news] Soft-delete failed:', err);
    showToast('Failed to remove news.');
    return;
  }

  renderNewsList();
}

async function restoreNews(newsId) {
  const item = news.find(n => n.id === newsId);
  if (!item) return;

  try {
    await api.news.restore(newsId);
    item.status = 'draft';
    item.updated_at = new Date().toISOString();
    showToast(`${item.headline} restored.`);
  } catch (err) {
    console.error('[news] Restore failed:', err);
    showToast('Failed to restore news.');
    return;
  }

  renderNewsList();
}

function escape(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}