import { request } from './request.js';

export const publicApi = {
  landing: {
    get: () => request('/public/landing'),
  },
  
  resources: {
    // Example params: { q: 'calculus', faculty: 'Science', page: 1, limit: 12 }
    list: (params = {}) => {
      const query = new URLSearchParams(params).toString();
      return request(`/resources${query ? `?${query}` : ''}`);
    },
    
    detail: (id) => request(`/resources/${id}`),
    fileUrl: (id) => request(`/resources/${id}/file-url`),
    save: (id) => request(`/resources/${id}/save`, { method: 'POST' }),
    unsave: (id) => request(`/resources/${id}/unsave`, { method: 'POST' }),
  },

  groups: {
    list: () => request('/groups'),
  },

  news: {
    // Example params: { page: 1, limit: 10 }
    list: (params = {}) => {
      const query = new URLSearchParams(params).toString();
      return request(`/news${query ? `?${query}` : ''}`);
    },
    detail: (id) => request(`/news/${id}`),
  },
};