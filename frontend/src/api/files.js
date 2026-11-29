import { api } from './client';

export const filesApi = {
  list: (projectId) => api.get(`/projects/${projectId}/files`).then((r) => r.data.files),
  upload: (projectId, files, onProgress) => {
    const form = new FormData();
    files.forEach((file) => form.append('files', file));
    return api
      .post(`/projects/${projectId}/files`, form, {
        skipSlowTracking: true,
        timeout: 5 * 60_000,
        onUploadProgress: (e) => onProgress?.(e.total ? Math.round((e.loaded / e.total) * 100) : 0),
      })
      .then((r) => r.data.files);
  },
  /** Fetches the bytes through the access-checked API endpoint. */
  blob: (projectId, fileId, { inline = false } = {}) =>
    api
      .get(`/projects/${projectId}/files/${fileId}/download`, {
        params: inline ? { inline: 1 } : undefined,
        responseType: 'blob',
        skipSlowTracking: true,
        timeout: 5 * 60_000,
      })
      .then((r) => r.data),
  remove: (projectId, fileId) => api.delete(`/projects/${projectId}/files/${fileId}`).then((r) => r.data),
};
