export const API_BASE = 'http://localhost:39217/api';

export async function request(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const { headers, ...rest } = options;
  const finalHeaders = { ...headers };

  if (rest.body && !finalHeaders['content-type']) {
    finalHeaders['content-type'] = 'application/json';
  }

  let res;
  try {
    res = await fetch(url, { ...rest, headers: finalHeaders });
  } catch (err) {
    const detail = {
      url,
      method: rest.method || 'GET',
      hint: 'Network/CORS failure. Check server status and CORS headers.',
      originalError: err,
    };
    console.error('[api] fetch threw', detail);
    throw new Error(`Network request failed: ${rest.method || 'GET'} ${url} — ${err.message}.`);
  }

  let raw = '';
  try {
    raw = await res.text();
  } catch (err) {
    throw new Error(`Failed to read response body from ${url}`);
  }

  let json;
  try {
    json = raw ? JSON.parse(raw) : null;
  } catch (err) {
    throw new Error(`${url} returned non-JSON (HTTP ${res.status}). Body: ${raw.slice(0, 120)}`);
  }

  if (!res.ok || json?.success === false) {
    const msg = json?.error || res.statusText || 'Request failed';
    throw new Error(`${url} → HTTP ${res.status}: ${msg}`);
  }

  return json?.data ?? json;
}