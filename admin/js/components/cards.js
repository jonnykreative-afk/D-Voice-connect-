// admin/js/components/cards.js — all admin row/card builders
// Every builder returns an HTMLElement. Orchestrators call these + append.

import { escapeHtml } from './confirm.js';

function el(tag, className, html) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (html !== undefined) node.innerHTML = html;
  return node;
}

function makeActionBtn(label, onClick, variant = '') {
  const btn = el('button', `row-action-btn ${variant}`.trim(), escapeHtml(label));
  btn.type = 'button';
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    onClick(e);
  });
  return btn;
}

function attachActions(container, actions) {
  if (!actions || !actions.length) {
    container.hidden = true;
    return;
  }
  actions.forEach((a) => container.appendChild(makeActionBtn(a.label, a.onClick, a.variant)));
}

/* ---------- Faculty (level 1) ---------- */
export function facultyRow({ faculty, onClick }) {
  const row = el('div', 'faculty-row');
  const badgeLabel = faculty.status === 'public'
    ? 'Public'
    : `Unlisted (${faculty.publishedCount}/3)`;

  row.innerHTML = `
    <div class="faculty-row-primary">
      <div class="faculty-row-name">${escapeHtml(faculty.name)}</div>
      <div class="faculty-row-secondary">${faculty.publishedCount} published resource${faculty.publishedCount !== 1 ? 's' : ''}</div>
    </div>
    <span class="badge badge-${faculty.status}">${escapeHtml(badgeLabel)}</span>
  `;
  row.addEventListener('click', () => onClick(faculty));
  return row;
}

/* ---------- Resource row ---------- */
export function resourceRow({ resource, onEdit, actions = [] }) {
  const row = el('div', 'resource-row');
  const badgeClass = resource.status === 'published' ? 'badge-published'
    : resource.status === 'draft' ? 'badge-draft' : 'badge-deleted';
  const badgeText = resource.status === 'published' ? 'Published'
    : resource.status === 'draft' ? 'Draft' : 'Deleted';

  row.innerHTML = `
    <div class="resource-row-primary" data-action="edit">
      <div class="resource-row-title">${escapeHtml(resource.title)}</div>
      <div class="resource-row-secondary">${escapeHtml(resource.code)} · ${escapeHtml(resource.level)} level · ${escapeHtml(resource.type)}</div>
    </div>
    <span class="badge ${badgeClass}">${badgeText}</span>
    <div class="resource-row-actions"></div>
  `;

  row.querySelector('.resource-row-primary').addEventListener('click', () => onEdit(resource));
  attachActions(row.querySelector('.resource-row-actions'), actions);
  return row;
}

/* ---------- News row ---------- */
export function newsRow({ item, onEdit, actions = [] }) {
  const row = el('div', 'resource-row');
  const badgeClass = item.status === 'published' ? 'badge-published'
    : item.status === 'draft' ? 'badge-draft' : 'badge-deleted';
  const badgeText = item.status === 'published' ? 'Published'
    : item.status === 'draft' ? 'Draft' : 'Deleted';
  const sourceText = item.source || 'Office of the Founder';
  const hasImage = item.image ? ' · 📷' : '';

  row.innerHTML = `
    <div class="resource-row-primary" data-action="edit">
      <div class="resource-row-title">${escapeHtml(item.headline)}</div>
      <div class="resource-row-secondary">${escapeHtml(formatDate(item.date))} · ${escapeHtml(sourceText)}${hasImage}</div>
    </div>
    <span class="badge ${badgeClass}">${badgeText}</span>
    <div class="resource-row-actions"></div>
  `;

  row.querySelector('.resource-row-primary').addEventListener('click', () => onEdit(item));
  attachActions(row.querySelector('.resource-row-actions'), actions);
  return row;
}

/* ---------- Group row ---------- */
export function groupRow({ group, onEdit, actions = [] }) {
  const row = el('div', 'resource-row');
  const badgeHtml = group.status === 'deleted'
    ? '<span class="badge badge-deleted">Deleted</span>'
    : '';
  const linksText = [
    group.whatsapp ? 'WhatsApp' : null,
    group.external ? 'External' : null,
  ].filter(Boolean).join(' · ') || 'No links';

  row.innerHTML = `
    <div class="resource-row-primary" data-action="edit">
      <div class="resource-row-title">${escapeHtml(group.name)}</div>
      <div class="resource-row-secondary">${escapeHtml(linksText)}</div>
    </div>
    ${badgeHtml}
    <div class="resource-row-actions"></div>
  `;

  row.querySelector('.resource-row-primary').addEventListener('click', () => onEdit(group));
  attachActions(row.querySelector('.resource-row-actions'), actions);
  return row;
}

/* ---------- Overview: recent row ---------- */
export function recentRow({ record, action, onClick }) {
  const row = el('div', 'recent-row');
  const isDraft = record.status === 'draft';

  row.innerHTML = `
    <div class="recent-row-primary">
      <div class="recent-row-name">${escapeHtml(record.name)}</div>
      <div class="recent-row-meta">${escapeHtml(action)} · ${escapeHtml(formatRelativeTime(record.updated_at))}</div>
    </div>
    ${isDraft ? '<span class="badge badge-draft">Draft</span>' : ''}
  `;
  row.addEventListener('click', () => onClick(record));
  return row;
}

/* ---------- Overview: faculty health row (reuses facultyRow shape) ---------- */
export function facultyHealthRow({ faculty, onClick }) {
  return facultyRow({ faculty, onClick });
}

/* ---------- Utilities ---------- */
export function emptyState({ icon = '◈', title, body, actionLabel, onAction }) {
  const wrap = el('div', 'empty-state');
  wrap.innerHTML = `
    <i>${icon}</i>
    <h2>${escapeHtml(title)}</h2>
    <p>${escapeHtml(body)}</p>
  `;
  if (actionLabel && onAction) {
    const btn = el('button', 'btn btn-primary', escapeHtml(actionLabel));
    btn.type = 'button';
    btn.addEventListener('click', onAction);
    wrap.appendChild(btn);
  }
  return wrap;
}

function formatDate(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatRelativeTime(isoString) {
  const now = new Date();
  const then = new Date(isoString);
  const diffMs = now - then;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);
  if (diffMins < 1) return 'just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return then.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}