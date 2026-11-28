import { api } from './client';

export const tasksApi = {
  list: (projectId) => api.get(`/projects/${projectId}/tasks`).then((r) => r.data.tasks),
  create: (projectId, data) => api.post(`/projects/${projectId}/tasks`, data).then((r) => r.data.task),
  update: (projectId, taskId, data) =>
    api.patch(`/projects/${projectId}/tasks/${taskId}`, data).then((r) => r.data.task),
  remove: (projectId, taskId) => api.delete(`/projects/${projectId}/tasks/${taskId}`).then((r) => r.data),
};
