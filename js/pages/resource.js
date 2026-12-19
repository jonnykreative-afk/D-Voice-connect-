import { StateView } from '../utility/state-view.js';
import { showToast, showToastWithUndo } from '../utility/toast.js';
import { publicApi } from '../network/public.js';
import { renderResourceDetail } from '../components/resource-detail.js';

function initResourcePage() {
  const container = document.querySelector('[data-state="resource-page-content"]');
  const stateView = new StateView(container);
  
  const params = new URLSearchParams(window.location.search);
  const resourceId = params.get('id'); // UUID string from backend
  
  if (!resourceId) {
    stateView.setEmpty();
    return;
  }

  async function loadResource() {
    stateView.setLoading();
    try {
      // 1. Fetch resource details 
      // (Ensure your backend's detail endpoint returns an `isSaved` boolean based on the user)
      const resource = await publicApi.resources.detail(resourceId);
      
      const dataContainer = stateView.getDataContainer();
      dataContainer.innerHTML = renderResourceDetail(resource, { 
        isSaved: resource.isSaved || false,
        showOpenPageLink: false
      });
      stateView.setData();

      // 2. Wire Download Action
      const downloadBtn = dataContainer.querySelector('[data-action="download"]');
      if (downloadBtn) {
        downloadBtn.addEventListener('click', async () => {
          try {
            // Fetch presigned URL from backend
            const { url } = await publicApi.resources.fileUrl(resourceId);
            
            // Trigger browser download using a temporary anchor tag
            const a = document.createElement('a');
            a.href = url;
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            
            showToast('Download started');
          } catch (err) {
            showToast('Failed to get download link');
          }
        });
      }

      // 3. Wire Save Action
      const saveBtn = dataContainer.querySelector('[data-action="save"]');
      if (saveBtn) {
        saveBtn.addEventListener('click', async () => {
          const isCurrentlySaved = saveBtn.classList.contains('saved');
          
          try {
            if (isCurrentlySaved) {
              // Unsave via API
              await publicApi.resources.unsave(resourceId);
              
              // Show toast with Undo option using your showToastWithUndo
              showToastWithUndo('Removed from library', async () => {
                try {
                  await publicApi.resources.save(resourceId);
                  updateSaveButton(true);
                  showToast('Saved to library');
                } catch (e) {
                  showToast('Failed to restore');
                }
              });
              
              updateSaveButton(false);
            } else {
              // Save via API
              await publicApi.resources.save(resourceId);
              showToast('Saved to library');
              updateSaveButton(true);
            }
          } catch (err) {
            showToast('Failed to update library');
          }
        });
      }

      // 4. Wire Share Action
      const shareBtn = dataContainer.querySelector('[data-action="share"]');
      if (shareBtn) {
        shareBtn.addEventListener('click', async () => {
          const url = window.location.href;
          try {
            await navigator.clipboard.writeText(url);
            showToast('Link copied');
          } catch (err) {
            showToast('Could not copy link');
          }
        });
      }

    } catch (err) {
      stateView.setError();
    }
  }

  function updateSaveButton(isSaved) {
    const saveBtn = document.querySelector('[data-action="save"]');
    if (saveBtn) {
      saveBtn.className = `btn-secondary ${isSaved ? 'saved' : ''}`;
      saveBtn.innerHTML = `<i class="ri-${isSaved ? 'bookmark-fill' : 'bookmark-line'}"></i> <span>${isSaved ? 'Saved' : 'Save'}</span>`;
    }
  }

  // Wire back button
  const backBtn = document.getElementById('resource-back');
  if (backBtn) {
    backBtn.addEventListener('click', () => {
      window.history.back();
    });
  }

  loadResource();
}

initResourcePage();