import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { checklistApi, templatesApi } from '@/api/checklist';
import { getErrorMessage } from '@/lib/utils';

const key = (projectId) => ['checklist', projectId];

export function useChecklistTemplates({ enabled = true, organisation } = {}) {
  return useQuery({
    queryKey: ['checklist-templates', organisation || 'builtin'],
    queryFn: () => checklistApi.templates(organisation),
    staleTime: 60_000,
    enabled,
  });
}

/** Template → [{ title, section }] (sectioned templates, or a plain list with no section). */
export function templateItems(template) {
  if (!template) return [];
  if (template.sections?.length) return template.sections.flatMap((s) => s.items.map((title) => ({ title, section: s.name })));
  return (template.items || []).map((title) => ({ title, section: '' }));
}

export function useOrgTemplates(orgId) {
  return useQuery({ queryKey: ['org-templates', orgId], queryFn: () => templatesApi.list(orgId), enabled: Boolean(orgId) });
}

function useTemplateMutation(orgId, fn, success, error) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['org-templates', orgId] });
      qc.invalidateQueries({ queryKey: ['checklist-templates'] });
      if (success) toast.success(typeof success === 'function' ? success(res) : success);
    },
    onError: (err) => toast.error(getErrorMessage(err, error)),
  });
}

export const useCreateTemplate = (orgId) =>
  useTemplateMutation(orgId, (data) => templatesApi.create(orgId, data), (t) => `Template “${t.name}” saved`, 'Could not save the template');
export const useUpdateTemplate = (orgId) =>
  useTemplateMutation(orgId, ({ id, data }) => templatesApi.update(orgId, id, data), 'Template updated', 'Could not update the template');
export const useDeleteTemplate = (orgId) =>
  useTemplateMutation(orgId, (id) => templatesApi.remove(orgId, id), 'Template deleted', 'Could not delete the template');

export function useChecklist(projectId) {
  return useQuery({ queryKey: key(projectId), queryFn: () => checklistApi.list(projectId), enabled: Boolean(projectId) });
}

function useRefresh(projectId) {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: key(projectId) });
    qc.invalidateQueries({ queryKey: ['project', projectId] });
    qc.invalidateQueries({ queryKey: ['projects'] });
  };
}

export function useCreateChecklistItem(projectId) {
  const refresh = useRefresh(projectId);
  return useMutation({
    // Accepts a title, or { title, section }.
    mutationFn: (input) => checklistApi.create(projectId, typeof input === 'string' ? { title: input } : input),
    onSuccess: refresh,
    onError: (err) => toast.error(getErrorMessage(err, 'Could not add the item')),
  });
}

/** Optimistic toggle / rename / reorder. */
export function useUpdateChecklistItem(projectId) {
  const qc = useQueryClient();
  const refresh = useRefresh(projectId);
  return useMutation({
    mutationFn: ({ itemId, data }) => checklistApi.update(projectId, itemId, data),
    onMutate: async ({ itemId, data }) => {
      await qc.cancelQueries({ queryKey: key(projectId) });
      const previous = qc.getQueryData(key(projectId));
      qc.setQueryData(key(projectId), (old = []) => old.map((i) => (i._id === itemId ? { ...i, ...data } : i)));
      return { previous };
    },
    onError: (err, _v, ctx) => {
      if (ctx?.previous) qc.setQueryData(key(projectId), ctx.previous);
      toast.error(getErrorMessage(err, 'Could not update the item'));
    },
    onSuccess: (item) => qc.setQueryData(key(projectId), (old = []) => old.map((i) => (i._id === item._id ? item : i))),
    onSettled: refresh,
  });
}

export function useDeleteChecklistItem(projectId) {
  const refresh = useRefresh(projectId);
  return useMutation({
    mutationFn: (itemId) => checklistApi.remove(projectId, itemId),
    onSuccess: refresh,
    onError: (err) => toast.error(getErrorMessage(err, 'Could not delete the item')),
  });
}
