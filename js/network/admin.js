// admin/js/network/admin.js
import { request } from './request.js';
/*
const BASE = 'http://localhost:39217/api';
async function request(path, options = {}) {
  const url = `${BASE}${path}`;
  const { headers, ...rest } = options;

  const finalHeaders = { ...headers };
  if (rest.body && !finalHeaders['content-type']) {
    finalHeaders['content-type'] = 'application/json';
  }

  let res;
  try {
    res = await fetch(url, { ...rest, headers: finalHeaders });
  } catch (err) {
    // This is where CORS / offline / DNS / mixed-content failures land.
    // The browser deliberately hides the reason, but we can surface context.
    const detail = {
      url,
      method: rest.method || 'GET',
      // `err.message` is usually "Failed to fetch" — not useful alone.
      // The likely causes:
      hint:
        'Network/CORS failure. Check: (1) is the server running on ' +
        BASE + '? (2) does it send Access-Control-Allow-Origin for this origin? ' +
        '(3) does it answer OPTIONS preflight with Access-Control-Allow-Headers: content-type? ' +
        '(4) is the admin page served over http(s), not file://?',
      originalError: err,
    };
    console.error('[api] fetch threw', detail);
    throw new Error(
      `Network request failed: ${rest.method || 'GET'} ${url} — ${err.message}. ` +
      `See console for full detail.`
    );
  }

  // Read body as text first so we can show it even if it's not JSON.
  let raw = '';
  try {
    raw = await res.text();
  } catch (err) {
    console.error('[api] failed reading response body', { url, status: res.status, err });
    throw new Error(`Failed to read response body from ${url}`);
  }

  let json;
  try {
    json = raw ? JSON.parse(raw) : null;
  } catch (err) {
    console.error('[api] response was not JSON', {
      url,
      status: res.status,
      statusText: res.statusText,
      contentType: res.headers.get('content-type'),
      bodyPreview: raw.slice(0, 500),
    });
    throw new Error(
      `${url} returned non-JSON (HTTP ${res.status}). ` +
      `Content-Type: ${res.headers.get('content-type') || 'none'}. ` +
      `Body starts: ${raw.slice(0, 120)}`
    );
  }

  if (!res.ok || json?.success === false) {
    const msg = json?.error || res.statusText || 'Request failed';
    console.error('[api] request failed', {
      url,
      status: res.status,
      statusText: res.statusText,
      body: json,
    });
    throw new Error(`${url} → HTTP ${res.status} ${res.statusText}: ${msg}`);
  }

  return json?.data ?? json;
}
*/
export const api = {
  faculty: {
    list: () => request('/faculty'),
    detail: (id) => request(`/faculty/${id}`),
    create: (data) => request('/faculty', { method: 'POST', body: JSON.stringify(data) }),
    rename: (id, name) => request(`/faculty/${id}`, { method: 'PATCH', body: JSON.stringify({ name }) }),
    resources: (id, showDeleted = false) =>
      request(`/faculty/${id}/resources?showDeleted=${showDeleted ? '1' : '0'}`),
  },
  resources: {
    create: (data) => request('/resources', { method: 'POST', body: JSON.stringify(data) }),
    update: (id, data) => request(`/resources/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    publish: (id) => request(`/resources/${id}/publish`, { method: 'POST' }),
    softDelete: (id) => request(`/resources/${id}/soft-delete`, { method: 'POST' }),
    restore: (id) => request(`/resources/${id}/restore`, { method: 'POST' }),
    uploadUrl: (data) => request('/resources/upload-url', { method: 'POST', body: JSON.stringify(data) }),
    fileUrl: (id) => request(`/resources/${id}/file-url`),
  },
  groups: {
    list: async (showDeleted = false) => {
      const res = await request(`/groups?showDeleted=${showDeleted ? '1' : '0'}`);
      return res.groups || res;
    },
    create: (data) => request('/groups', { method: 'POST', body: JSON.stringify(data) }),
    update: (id, data) => request(`/groups/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    softDelete: (id) => request(`/groups/${id}/soft-delete`, { method: 'POST' }),
    restore: (id) => request(`/groups/${id}/restore`, { method: 'POST' }),
  },
  news: {
    list: async (showDeleted = false) => {
      const res = await request(`/news?showDeleted=${showDeleted ? '1' : '0'}`);
      return res.news;
    },
    detail: (id) => request(`/news/${id}`),
    create: (data) => request('/news', { method: 'POST', body: JSON.stringify(data) }),
    update: (id, data) => request(`/news/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    publish: (id) => request(`/news/${id}/publish`, { method: 'POST' }),
    softDelete: (id) => request(`/news/${id}/soft-delete`, { method: 'POST' }),
    restore: (id) => request(`/news/${id}/restore`, { method: 'POST' }),
  },
  overview: {
    summary: () => request('/overview'),
  },
};