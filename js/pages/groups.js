import { StateView } from '../utility/state-view.js';
import { publicApi } from '../network/public.js';
import { renderGroupRow } from '../components/group-row.js';

function initGroupsPage() {
  const container = document.querySelector('[data-state="groups-page-content"]');
  const stateView = new StateView(container);

  async function loadGroups() {
    stateView.setLoading();
    try {
      // Expected backend response: { groups: [...] } or just an array [...]
      const data = await publicApi.groups.list();
      const groups = data.groups || data; 
      
      if (!groups.length) { stateView.setEmpty(); return; }
      
      const dataContainer = stateView.getDataContainer();
      dataContainer.innerHTML = '';
      
      const list = document.createElement('div');
      list.className = 'groups-list';
      groups.forEach(g => list.appendChild(renderGroupRow(g)));
      
      dataContainer.appendChild(list);
      stateView.setData();
    } catch (err) {
      stateView.setError();
    }
  }

  document.getElementById('groups-back').addEventListener('click', () => window.history.back());
  document.getElementById('groups-retry').addEventListener('click', loadGroups);
  
  loadGroups();
}

initGroupsPage();