import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:5000/api',
  headers: { 'Content-Type': 'application/json' },
});

// Request interceptor: attach token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('hpdn_token');
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: handle 401
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('hpdn_token');
      delete axios.defaults.headers.common['Authorization'];
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// ── Auth ──────────────────────────────────────────────────────────────────────
export const auth = {
  login:    (email, password)           => api.post('/auth/login',    { email, password }),
  register: (username, email, password) => api.post('/auth/register', { username, email, password }),
  getMe:    ()                          => api.get('/auth/me'),
};

// ── Projects ──────────────────────────────────────────────────────────────────
export const projects = {
  getAll:       ()                          => api.get('/projects'),
  getById:      (id)                        => api.get(`/projects/${id}`),
  create:       (data)                      => api.post('/projects', data),
  update:       (id, data)                  => api.put(`/projects/${id}`, data),
  delete:       (id)                        => api.delete(`/projects/${id}`),
  getMembers:   (id)                        => api.get(`/projects/${id}/members`),
  addMember:    (id, data)                  => api.post(`/projects/${id}/members`, data),
  removeMember: (id, userId)                => api.delete(`/projects/${id}/members/${userId}`),
  getActivity:  (id)                        => api.get(`/projects/${id}/activity`),
};

// ── Tasks ─────────────────────────────────────────────────────────────────────
export const tasks = {
  getByProject: (projectId)              => api.get(`/projects/${projectId}/tasks`),
  create:       (projectId, data)        => api.post(`/projects/${projectId}/tasks`, data),
  update:       (taskId, data)           => api.put(`/tasks/${taskId}`, data),
  delete:       (taskId)                 => api.delete(`/tasks/${taskId}`),
};

// ── Notifications ─────────────────────────────────────────────────────────────
export const notifications = {
  getAll:       ()    => api.get('/notifications'),
  markAsRead:   (id)  => api.put(`/notifications/${id}/read`),
  markAllAsRead: ()   => api.put('/notifications/read-all'),
};

// ── Dashboard ─────────────────────────────────────────────────────────────────
export const dashboard = {
  get: () => api.get('/dashboard'),
};

// ── AI Analysis ───────────────────────────────────────────────────────────────
export const ai = {
  analyzeProject: (id) => api.post(`/ai/projects/${id}/analyze`),
};

export default api;
