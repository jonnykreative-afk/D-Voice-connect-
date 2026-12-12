// admin/js/overview.js — Overview surface
import { api } from '/js/network/admin.js';
import { navigate } from './router.js';
import { facultyHealthRow, recentRow, emptyState } from './components/cards.js';

let faculties = [];
let recentChanges = [];

export async function initOverview() {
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
    // Re-fetch and render when underlying data changes
    seedOverviewState().then(renderOverview);
  });

  await seedOverviewState();
  renderOverview();
}

async function seedOverviewState() {
  try {
    // Assuming your backend's /overview endpoint returns pre-calculated data.
    // Expected shape: { faculties: [...], recentChanges: [...] }
    const data = await api.overview.summary();
    faculties = data.faculties || [];
    recentChanges = data.recentChanges || [];
  } catch (err) {
    console.error('[overview] Failed to load summary:', err);
    faculties = [];
    recentChanges = [];
  }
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
          // UUIDs work perfectly here since it's just string interpolation
          onClick: () => navigate(`faculty/${f.id}`), 
        }));
      });
    }
  }

  /* Recently changed */
  const recentEl = document.getElementById('overview-recent-container');
  if (recentEl) {
    recentEl.innerHTML = '';
    
    // Filter out deleted just in case the backend includes them in the summary
    const visible = recentChanges.filter(r => r.status !== 'deleted');

    if (!visible.length) {
      const p = document.createElement('p');
      p.className = 'overview-empty';
      p.textContent = 'Nothing changed yet.';
      recentEl.appendChild(p);
    } else {
      visible.forEach((record) => {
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