import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { tasksApi } from '@/api/tasks';
import { getErrorMessage } from '@/lib/utils';

const key = (projectId) => ['tasks', projectId];

export function useTasks(projectId) {
  return useQuery({ queryKey: key(projectId), queryFn: () => tasksApi.list(projectId), enabled: Boolean(projectId) });
}

function useRefreshProject(projectId) {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: key(projectId) });
    qc.invalidateQueries({ queryKey: ['project', projectId] });
    qc.invalidateQueries({ queryKey: ['projects'] });
  };
}

export function useCreateTask(projectId) {
  const refresh = useRefreshProject(projectId);
  return useMutation({
    mutationFn: (data) => tasksApi.create(projectId, data),
    onSuccess: () => {
      refresh();
      toast.success('Task added');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Could not add the task')),
  });
}

/**
 * Optimistic: the board/list updates instantly and rolls back if the server rejects it.
 * Pass { silent: true } in variables to skip the success toast (used for drag-and-drop).
 */
export function useUpdateTask(projectId) {
  const qc = useQueryClient();
  const refresh = useRefreshProject(projectId);
  return useMutation({
    mutationFn: ({ taskId, data }) => tasksApi.update(projectId, taskId, data),
    // `previous` may be passed in when the caller already applied the change synchronously (drag-and-drop).
    onMutate: async ({ taskId, data, previous: given }) => {
      const previous = given ?? qc.getQueryData(key(projectId));
      await qc.cancelQueries({ queryKey: key(projectId) });
      qc.setQueryData(key(projectId), (old = []) =>
        // Keep the populated assignee object until the server returns the fresh task.
        old.map((t) => (t._id === taskId ? { ...t, ...data, assignee: t.assignee } : t))
      );
      return { previous };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.previous) qc.setQueryData(key(projectId), ctx.previous);
      toast.error(getErrorMessage(err, 'Could not update the task'));
    },
    onSuccess: (task, { silent }) => {
      qc.setQueryData(key(projectId), (old = []) => old.map((t) => (t._id === task._id ? task : t)));
      if (!silent) toast.success('Task saved');
    },
    onSettled: refresh,
  });
}

export function useDeleteTask(projectId) {
  const refresh = useRefreshProject(projectId);
  return useMutation({
    mutationFn: (taskId) => tasksApi.remove(projectId, taskId),
    onSuccess: () => {
      refresh();
      toast.success('Task deleted');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Could not delete the task')),
  });
}
