// admin/js/overview.js — Overview surface
// Quick actions + faculty health + recently changed.

import { MOCK_RESOURCES, MOCK_GROUPS, MOCK_NEWS } from '/js/network/api.js';
import { navigate } from './router.js';
import { facultyHealthRow, recentRow, emptyState } from './components/cards.js';

let faculties = [];
let resources = [];
let news = [];
let groups = [];

export function initOverview() {
  seedOverviewState();
  renderOverview();

  document.getElementById('overview-quick-actions')?.addEventListener('click', (e) => {
    const action = e.target.closest('[data-quick-action]')?.dataset.quickAction;
    if (!action) return;

    if (action === 'add-resource') {
      navigate('faculty');
      window.dispatchEvent(new CustomEvent('admin:enter-intent-mode'));
    } else if (action === 'add-news') {
      navigate('news');
      window.dispatchEvent(new CustomEvent('admin:add-news'));
    } else if (action === 'add-group') {
      navigate('groups');
      window.dispatchEvent(new CustomEvent('admin:add-group'));
    }
  });

  window.addEventListener('admin:state-changed', () => {
    seedOverviewState();
    renderOverview();
  });
}

function seedOverviewState() {
  const facultyNames = [...new Set(MOCK_RESOURCES.map(r => r.faculty))];
  faculties = facultyNames.map((name, i) => {
    const rows = MOCK_RESOURCES.filter(r => r.faculty === name);
    const publishedCount = rows.filter(r => !r.unavailable).length;
    return {
      id: i + 1,
      name,
      status: publishedCount >= 3 ? 'public' : 'unlisted',
      publishedCount,
    };
  });

  resources = MOCK_RESOURCES.map(r => ({
    ...r,
    status: 'published',
    updated_at: new Date(r.date).toISOString(),
    faculty_id: faculties.find(f => f.name === r.faculty)?.id,
    recordType: 'resource',
  }));

  news = MOCK_NEWS.map(n => ({
    ...n,
    status: 'published',
    updated_at: new Date(n.date).toISOString(),
    recordType: 'news',
  }));

  groups = MOCK_GROUPS.map(g => ({
    ...g,
    status: 'live',
    updated_at: new Date(Date.now() - Math.random() * 30 * 86400000).toISOString(),
    recordType: 'group',
  }));
}

function renderOverview() {
  /* Faculty health */
  const healthEl = document.getElementById('overview-faculty-container');
  if (healthEl) {
    healthEl.innerHTML = '';
    const sorted = [...faculties].sort((a, b) => {
      if (a.status !== b.status) return a.status === 'unlisted' ? -1 : 1;
      if (a.status === 'unlisted') return a.publishedCount - b.publishedCount;
      return a.name.localeCompare(b.name);
    });

    if (!sorted.length) {
      healthEl.appendChild(emptyState({
        icon: '◈',
        title: 'No faculties yet',
        body: 'Create one on the Faculty surface.',
        actionLabel: 'Go to Faculty',
        onAction: () => navigate('faculty'),
      }));
    } else {
      sorted.forEach((f) => {
        healthEl.appendChild(facultyHealthRow({
          faculty: f,
          onClick: () => navigate(`faculty/${f.id}`),
        }));
      });
    }
  }

  /* Recently changed */
  const recentEl = document.getElementById('overview-recent-container');
  if (recentEl) {
    recentEl.innerHTML = '';
    const all = [
      ...resources.map(r => ({ ...r, name: r.title })),
      ...news.map(n => ({ ...n, name: n.headline })),
      ...groups.map(g => ({ ...g, name: g.name })),
    ]
      .filter(r => r.status !== 'deleted')
      .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at))
      .slice(0, 8);

    if (!all.length) {
      const p = document.createElement('p');
      p.className = 'overview-empty';
      p.textContent = 'Nothing changed yet.';
      recentEl.appendChild(p);
    } else {
      all.forEach((record) => {
        recentEl.appendChild(recentRow({
          record,
          action: record.status === 'draft' ? 'Saved as draft' : 'Edited',
          onClick: navigateToRecord,
        }));
      });
    }
  }
}

function navigateToRecord(record) {
  if (record.recordType === 'resource') navigate(`faculty/${record.faculty_id}`);
  else if (record.recordType === 'news') navigate('news');
  else if (record.recordType === 'group') navigate('groups');
}