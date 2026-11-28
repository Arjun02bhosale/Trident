import { api } from './client';

export const organisationsApi = {
  list: () => api.get('/organisations').then((r) => r.data.organisations),
};
