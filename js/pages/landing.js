import { StateView } from '../utility/state-view.js';
import { publicApi } from '../network/public.js';

function initLanding() {
  loadCatalogue();
}

async function loadCatalogue() {
  const container = document.querySelector('[data-state="landing-proof"]');
  const stateView = new StateView(container);
  const statsEl = document.getElementById('landing-stats');
  const facultiesEl = document.getElementById('landing-faculties');

  stateView.setLoading();
  try {
    // Expected backend response: { stats: { total, types }, faculties: [], proof: [] }
    const data = await publicApi.landing.get();

    // Stats
    if (statsEl) {
      if (!data.stats || data.stats.total === 0) {
        statsEl.textContent = '';
      } else {
        statsEl.textContent = `${data.stats.total} resource${data.stats.total === 1 ? '' : 's'} across ${data.stats.types} material types.`;
      }
    }

    // Faculty chips
    if (facultiesEl) {
      facultiesEl.innerHTML = '';
      (data.faculties || []).forEach(name => {
        const chip = document.createElement('span');
        chip.className = 'landing-faculty-chip';
        chip.textContent = name;
        facultiesEl.appendChild(chip);
      });
    }

    // Proof strip
    const proof = data.proof || [];
    if (!proof.length) {
      stateView.setEmpty();
      return;
    }

    const dataContainer = stateView.getDataContainer();
    const row = document.createElement('div');
    row.className = 'landing-proof-row';
    proof.forEach(resource => row.appendChild(renderProofCard(resource)));
    
    dataContainer.innerHTML = '';
    dataContainer.appendChild(row);
    stateView.setData();
  } catch (err) {
    stateView.setError();
    if (statsEl) statsEl.textContent = '';
  }
}

function renderProofCard(resource) {
  const card = document.createElement('button');
  card.className = 'proof-card';
  card.type = 'button';
  card.innerHTML = `<span class="card-type">${resource.type}</span> <span class="card-title">${resource.title}</span> <span class="card-code">${resource.code}</span>`;
  card.addEventListener('click', () => {
    window.location.href = `resource.html?id=${resource.id}`;
  });
  return card;
}

initLanding();