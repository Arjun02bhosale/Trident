import { api } from './client';

export const checklistApi = {
  /** Built-in templates, plus the organisation's own when `organisation` is given (its admins only). */
  templates: (organisation) =>
    api.get('/checklist-templates', { params: organisation ? { organisation } : undefined }).then((r) => r.data.templates),
  list: (projectId) => api.get(`/projects/${projectId}/checklist`).then((r) => r.data.items),
  create: (projectId, data) => api.post(`/projects/${projectId}/checklist`, data).then((r) => r.data.item),
  update: (projectId, itemId, data) => api.patch(`/projects/${projectId}/checklist/${itemId}`, data).then((r) => r.data.item),
  remove: (projectId, itemId) => api.delete(`/projects/${projectId}/checklist/${itemId}`).then((r) => r.data),
};

/** Organisation checklist templates (Templates section, org admins). */
export const templatesApi = {
  list: (orgId) => api.get(`/organisations/${orgId}/templates`).then((r) => r.data.templates),
  create: (orgId, data) => api.post(`/organisations/${orgId}/templates`, data).then((r) => r.data.template),
  update: (orgId, id, data) => api.patch(`/organisations/${orgId}/templates/${id}`, data).then((r) => r.data.template),
  remove: (orgId, id) => api.delete(`/organisations/${orgId}/templates/${id}`).then((r) => r.data),
};
