import { StateView } from '../utility/state-view.js';
import { publicApi } from '../network/public.js';
import { renderNewsCard } from '../components/news-card.js';
import { formatDate } from '../utility/format.js';

const PAGE_SIZE = 10;

function initNewsPage() {
  const container = document.querySelector('[data-state="news-page-content"]');
  const stateView = new StateView(container);
  const titleEl = document.getElementById('news-page-title');
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');

  document.getElementById('news-back').addEventListener('click', () => {
    window.history.back();
  });

  if (id !== null) {
    titleEl.textContent = 'Article';
    loadDetail(id);
  } else {
    titleEl.textContent = 'News';
    loadList();
  }

  // ---------- LIST MODE ----------
  async function loadList() {
    stateView.setLoading();
    try {
      // Expected backend response: { news: [...], total: 50 }
      const data = await publicApi.news.list({ page: 1, limit: PAGE_SIZE });
      const items = data.news || [];
      const total = data.total || items.length;

      if (!items.length) { stateView.setEmpty(); return; }
      renderListData(items, total);
      stateView.setData();
    } catch (err) {
      bindRetry(loadList);
      stateView.setError();
    }
  }

  function renderListData(initialItems, total) {
    const data = stateView.getDataContainer();
    data.innerHTML = '';
    
    const list = document.createElement('div');
    list.className = 'news-list-page';
    list.setAttribute('aria-live', 'polite');

    let shown = initialItems.length;
    let currentPage = 1;
    let loading = false;

    const endNote = document.createElement('div');
    endNote.className = 'news-end-note';
    endNote.textContent = "You're all caught up";
    endNote.hidden = true;

    function appendBatch() {
      if (loading || shown >= total) return;
      loading = true;
      currentPage++;

      publicApi.news.list({ page: currentPage, limit: PAGE_SIZE })
        .then(data => {
          const items = data.news || [];
          if (!items.length) {
            endNote.hidden = false;
            observer.disconnect();
            loading = false;
            return;
          }
          
          items.forEach(item => list.appendChild(renderNewsCard(item)));
          shown += items.length;
          
          if (shown >= total || items.length < PAGE_SIZE) {
            endNote.hidden = false;
            observer.disconnect();
          }
          loading = false;
        })
        .catch(err => {
          console.error('Failed to load more news:', err);
          loading = false;
        });
    }

    const sentinel = document.createElement('div');
    sentinel.className = 'news-scroll-sentinel';
    sentinel.setAttribute('aria-hidden', 'true');

    const observer = new IntersectionObserver(
      (entries) => { if (entries.some(e => e.isIntersecting)) appendBatch(); },
      { rootMargin: '200px 0px' }
    );

    // Render initial batch
    initialItems.forEach(item => list.appendChild(renderNewsCard(item)));
    if (shown >= total) endNote.hidden = false;

    data.appendChild(list);
    data.appendChild(sentinel);
    data.appendChild(endNote);
    
    observer.observe(sentinel);
  }

  // ---------- DETAIL MODE ----------
  async function loadDetail(id) {
    stateView.setLoading();
    try {
      const item = await publicApi.news.detail(id);
      renderDetailData(item);
      stateView.setData();
    } catch (err) {
      if (err && err.message.includes('404')) { // Adjust based on your request.js error format
        stateView.setNotFound();
      } else {
        bindRetry(() => loadDetail(id));
        stateView.setError();
      }
    }
  }

  function renderDetailData(item) {
    const data = stateView.getDataContainer();
    const article = document.createElement('article');
    article.className = 'news-article';
    article.innerHTML = `
      ${item.source ? `<div class="news-article-source">${item.source}</div>` : ''}
      <h1 class="news-article-headline">${item.headline}</h1>
      <div class="news-article-date">${formatDate(item.date)}</div>
      ${item.image ? `
        <div class="news-article-media">
          <img src="${item.image}" alt="${item.imageAlt ?? ''}" />
        </div>
      ` : ''}
      <div class="news-article-body">
        ${item.body.map(p => `<p>${p}</p>`).join('')}
      </div>
    `;
    data.innerHTML = '';
    data.appendChild(article);
  }

  function bindRetry(fn) {
    const retry = document.getElementById('news-retry');
    if (retry) retry.onclick = fn;
  }
}

initNewsPage();