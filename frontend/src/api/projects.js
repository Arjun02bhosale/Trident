import { api } from './client';

export const projectsApi = {
  list: (organisation) =>
    api.get('/projects', { params: organisation ? { organisation } : {} }).then((r) => r.data.projects),
  get: (id) => api.get(`/projects/${id}`).then((r) => r.data.project),
  create: (data) => api.post('/projects', data).then((r) => r.data.project),
  update: (id, data) => api.patch(`/projects/${id}`, data).then((r) => r.data.project),
  remove: (id) => api.delete(`/projects/${id}`).then((r) => r.data),
  assign: (id, userIds) => api.post(`/projects/${id}/assign`, { userIds }).then((r) => r.data.project),
  unassign: (id, userId) => api.delete(`/projects/${id}/assign/${userId}`).then((r) => r.data.project),
};
