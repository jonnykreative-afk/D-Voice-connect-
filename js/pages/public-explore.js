import { StateView } from '../utility/state-view.js';
import { publicApi } from '../network/public.js';
import { renderResourceCard, renderFilterChip } from '../components/resource-card.js';

// Moved here from the old mock api.js
const FILTER_OPTIONS = {
  faculty: ['Science', 'Engineering', 'Arts', 'Social Sciences', 'Health Sciences', 'Law'],
  level: ['100', '200', '300', '400'],
  type: ['Past question', 'Lecture note', 'Summary / study guide', 'Textbook / reference', 'Slide / presentation'],
  format: ['PDF', 'PPTX', 'DOCX']
};

const exploreState = {
  searchQuery: '',
  filters: { faculty: [], level: [], type: [], format: [] },
  currentPage: 1,
  pageSize: 12,
  isLoading: false,
  hasMore: true
};

function initPublicExplore() {
  const container = document.querySelector('[data-state="explore-content"]');
  if (!container) return;
  
  const stateView = new StateView(container);
  const filterRow = document.getElementById('filter-row');
  const resultSummary = document.getElementById('result-summary');
  const loadMoreContainer = document.getElementById('load-more-container');
  const loadMoreBtn = document.getElementById('load-more-btn');
  const endOfList = document.getElementById('end-of-list');
  const searchInput = document.getElementById('explore-search');

  const params = new URLSearchParams(window.location.search);
  if (params.get('q')) {
    exploreState.searchQuery = params.get('q');
    searchInput.value = exploreState.searchQuery;
  }
  if (params.get('faculty')) {
    exploreState.filters.faculty.push(params.get('faculty'));
  }

  function renderFilters() {
    filterRow.innerHTML = '';
    ['faculty', 'level', 'type', 'format'].forEach(key => {
      const active = exploreState.filters[key];
      if (active.length === 0) {
        const chip = document.createElement('button');
        chip.className = 'chip filter active';
        chip.textContent = `All ${key === 'type' ? 'types' : key === 'format' ? 'formats' : key}`;
        filterRow.appendChild(chip);
      }
      FILTER_OPTIONS[key].forEach(value => {
        const isActive = active.includes(value);
        const chip = renderFilterChip(value, value, isActive, key);
        chip.addEventListener('click', () => {
          const i = exploreState.filters[key].indexOf(value);
          if (i > -1) exploreState.filters[key].splice(i, 1);
          else exploreState.filters[key].push(value);
          
          // Reset and fetch from server
          loadResources(false); 
          renderFilters();
        });
        filterRow.appendChild(chip);
      });
    });
  }

  function renderResultSummary(total) {
    let text = `${total} resource${total !== 1 ? 's' : ''}`;
    const active = [];
    if (exploreState.filters.faculty.length) active.push(exploreState.filters.faculty.join(', '));
    if (exploreState.filters.level.length) active.push(`Level ${exploreState.filters.level.join(', ')}`);
    if (exploreState.filters.type.length) active.push(exploreState.filters.type.join(', '));
    if (exploreState.filters.format.length) active.push(exploreState.filters.format.join(', '));
    if (active.length) text += ` · ${active.join(' · ')}`;
    resultSummary.textContent = text;
  }

  async function loadResources(append = false) {
    if (exploreState.isLoading) return;
    exploreState.isLoading = true;

    if (!append) {
      stateView.setLoading();
      exploreState.currentPage = 1;
      exploreState.hasMore = true;
      const list = stateView.getDataContainer().querySelector('#resource-list');
      if (list) list.innerHTML = '';
    }

    // Build query params for the server
    const queryParams = {
      page: exploreState.currentPage,
      limit: exploreState.pageSize
    };
    if (exploreState.searchQuery) queryParams.q = exploreState.searchQuery;
    if (exploreState.filters.faculty.length) queryParams.faculty = exploreState.filters.faculty.join(',');
    if (exploreState.filters.level.length) queryParams.level = exploreState.filters.level.join(',');
    if (exploreState.filters.type.length) queryParams.type = exploreState.filters.type.join(',');
    if (exploreState.filters.format.length) queryParams.format = exploreState.filters.format.join(',');

    try {
      // Expected backend response: { resources: [...], total: 100 }
      const data = await publicApi.resources.list(queryParams);
      const resources = data.resources || [];
      const total = data.total || 0;

      renderResultSummary(total);
      const list = stateView.getDataContainer().querySelector('#resource-list');

      if (!append && resources.length === 0) {
        stateView.setEmpty();
        loadMoreContainer.hidden = true;
        endOfList.hidden = true;
        exploreState.isLoading = false;
        return;
      }

      stateView.setData();

      resources.forEach(resource => {
        const card = renderResourceCard(resource);
        card.addEventListener('click', () => {
          window.location.href = `resource.html?id=${resource.id}`;
        });
        list.appendChild(card);
      });

      // Determine if we should show "Load More"
      const loadedCount = list.children.length;
      if (loadedCount >= total || resources.length < exploreState.pageSize) {
        exploreState.hasMore = false;
        loadMoreContainer.hidden = true;
        endOfList.hidden = false;
      } else {
        loadMoreContainer.hidden = false;
        endOfList.hidden = true;
      }
    } catch (err) {
      if (!append) stateView.setError();
      console.error('Failed to load resources:', err);
    } finally {
      exploreState.isLoading = false;
    }
  }

  // Event Listeners
  let searchTimeout;
  searchInput.addEventListener('input', (e) => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
      exploreState.searchQuery = e.target.value;
      loadResources(false); // Fetch from server
    }, 300);
  });

  loadMoreBtn.addEventListener('click', () => {
    exploreState.currentPage++;
    loadResources(true); // Append next page
  });

  const retryBtn = container.querySelector('[data-retry]');
  if (retryBtn) retryBtn.addEventListener('click', () => loadResources(false));

  const clearBtn = container.querySelector('[data-clear-filters]');
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      exploreState.filters = { faculty: [], level: [], type: [], format: [] };
      exploreState.searchQuery = '';
      searchInput.value = '';
      renderFilters();
      loadResources(false);
    });
  }

  renderFilters();
  loadResources(false);
}

initPublicExplore();