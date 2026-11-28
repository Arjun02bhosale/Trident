import { api } from './client';

export const meetingsApi = {
  list: (projectId) => api.get(`/projects/${projectId}/meetings`).then((r) => r.data.meetings),
  create: (projectId, data) => api.post(`/projects/${projectId}/meetings`, data).then((r) => r.data.meeting),
  update: (projectId, meetingId, data) =>
    api.patch(`/projects/${projectId}/meetings/${meetingId}`, data).then((r) => r.data.meeting),
  remove: (projectId, meetingId) =>
    api.delete(`/projects/${projectId}/meetings/${meetingId}`).then((r) => r.data),
};
