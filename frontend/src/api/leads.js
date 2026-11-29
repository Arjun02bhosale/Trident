import { api } from './client';

export const leadsApi = {
  list: (orgId) => api.get(`/organisations/${orgId}/leads`).then((r) => r.data.leads),
  get: (orgId, leadId) => api.get(`/organisations/${orgId}/leads/${leadId}`).then((r) => r.data),
  create: (orgId, data) => api.post(`/organisations/${orgId}/leads`, data).then((r) => r.data.lead),
  update: (orgId, leadId, data) => api.patch(`/organisations/${orgId}/leads/${leadId}`, data).then((r) => r.data.lead),
  remove: (orgId, leadId) => api.delete(`/organisations/${orgId}/leads/${leadId}`).then((r) => r.data),
  addNote: (orgId, leadId, message) =>
    api.post(`/organisations/${orgId}/leads/${leadId}/notes`, { message }).then((r) => r.data.activity),
};
