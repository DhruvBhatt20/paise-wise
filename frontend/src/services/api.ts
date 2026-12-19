import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || '/api';

const api = axios.create({ baseURL: API_URL, withCredentials: true });

// Attach token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Auto-refresh on 401
api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const original = err.config;
    if (err.response?.status === 401 && !original._retry) {
      original._retry = true;
      try {
        const refreshToken = localStorage.getItem('refreshToken');
        const { data } = await axios.post(`${API_URL}/auth/refresh`, { refreshToken });
        localStorage.setItem('accessToken', data.accessToken);
        localStorage.setItem('refreshToken', data.refreshToken);
        original.headers.Authorization = `Bearer ${data.accessToken}`;
        return api(original);
      } catch {
        localStorage.clear();
        window.location.href = '/login';
      }
    }
    return Promise.reject(err);
  }
);

export default api;

// Auth
export const authApi = {
  register: (data: { email: string; password: string; name: string; currency: string; monthlyIncome: number }) =>
    api.post('/auth/register', data),
  login: (data: { email: string; password: string }) => api.post('/auth/login', data),
  logout: () => api.post('/auth/logout', { refreshToken: localStorage.getItem('refreshToken') }),
  getMe: () => api.get('/auth/me'),
  updateProfile: (data: Partial<{ name: string; currency: string; monthlyIncome: number }>) =>
    api.put('/auth/profile', data),
};

// Transactions
export const transactionApi = {
  getAll: (params?: Record<string, unknown>) => api.get('/transactions', { params }),
  create: (data: Record<string, unknown>) => api.post('/transactions', data),
  update: (id: string, data: Record<string, unknown>) => api.put(`/transactions/${id}`, data),
  delete: (id: string) => api.delete(`/transactions/${id}`),
  exportCsv: () => api.get('/transactions/export/csv', { responseType: 'blob' }),
};

// Analytics
export const analyticsApi = {
  getDashboard: () => api.get('/analytics/dashboard'),
  getTrend: () => api.get('/analytics/trend'),
  getCategories: (months?: number) => api.get('/analytics/categories', { params: { months } }),
  getNetWorth: () => api.get('/analytics/net-worth'),
};

// Budgets
export const budgetApi = {
  getAll: (month?: number, year?: number) => api.get('/budgets', { params: { month, year } }),
  upsert: (data: { category: string; amount: number; month?: number; year?: number }) =>
    api.post('/budgets', data),
  delete: (id: string) => api.delete(`/budgets/${id}`),
};

// AI
export const aiApi = {
  getChats: () => api.get('/ai/chats'),
  getChatById: (id: string) => api.get(`/ai/chats/${id}`),
  deleteChat: (id: string) => api.delete(`/ai/chats/${id}`),
  generateReport: () => api.post('/ai/report'),
};

// Alerts
export const alertApi = {
  getAll: (unreadOnly?: boolean) => api.get('/alerts', { params: { unreadOnly } }),
  getUnreadCount: () => api.get('/alerts/unread-count'),
  markAsRead: (id: string) => api.patch(`/alerts/${id}/read`),
};

// Plaid
export const plaidApi = {
  createLinkToken: () => api.post('/plaid/link-token'),
  exchangeToken: (data: { public_token: string; institution?: { name: string } }) =>
    api.post('/plaid/exchange-token', data),
  sync: () => api.post('/plaid/sync'),
  getAccounts: () => api.get('/plaid/accounts'),
  disconnect: (itemId: string) => api.delete(`/plaid/accounts/${itemId}`),
};

// Currency
export const currencyApi = {
  getRates: (base?: string) => api.get('/currency/rates', { params: { base } }),
  convert: (from: string, to: string, amount: number) =>
    api.get('/currency/convert', { params: { from, to, amount } }),
};
