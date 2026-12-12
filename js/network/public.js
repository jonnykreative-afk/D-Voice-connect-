import { request } from './request.js';

export const publicApi = {
  landing: {
    // Special route for landing page stats + top 5 resources
    get: () => request('/public/landing'),
  },
  
  resources: {
    // Server-side search, filter, and pagination
    // Example params: { q: 'calculus', faculty: 'Science', page: 1, limit: 12 }
    list: (params = {}) => {
      const query = new URLSearchParams(params).toString();
      return request(`/resources${query ? `?${query}` : ''}`);
    },
    // For the resource detail page
    detail: (id) => request(`/resources/${id}`),
  },

  groups: {
    // MVP: Get all groups
    list: () => request('/groups'),
  },

  news: {
    // Server-side pagination for the news feed
    // Example params: { page: 1, limit: 10 }
    list: (params = {}) => {
      const query = new URLSearchParams(params).toString();
      return request(`/news${query ? `?${query}` : ''}`);
    },
    // For the news detail page
    detail: (id) => request(`/news/${id}`),
  },
};