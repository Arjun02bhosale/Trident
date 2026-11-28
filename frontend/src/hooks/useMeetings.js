import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { meetingsApi } from '@/api/meetings';
import { getErrorMessage } from '@/lib/utils';

const key = (projectId) => ['meetings', projectId];

export function useMeetings(projectId) {
  return useQuery({
    queryKey: key(projectId),
    queryFn: () => meetingsApi.list(projectId),
    enabled: Boolean(projectId),
  });
}

function useRefresh(projectId) {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: key(projectId) });
    qc.invalidateQueries({ queryKey: ['project', projectId] });
  };
}

export function useCreateMeeting(projectId) {
  const refresh = useRefresh(projectId);
  return useMutation({
    mutationFn: (data) => meetingsApi.create(projectId, data),
    onSuccess: () => {
      refresh();
      toast.success('Meeting scheduled');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Could not schedule the meeting')),
  });
}

export function useUpdateMeeting(projectId) {
  const refresh = useRefresh(projectId);
  return useMutation({
    mutationFn: ({ meetingId, data }) => meetingsApi.update(projectId, meetingId, data),
    onSuccess: () => {
      refresh();
      toast.success('Meeting saved');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Could not save the meeting')),
  });
}

export function useDeleteMeeting(projectId) {
  const refresh = useRefresh(projectId);
  return useMutation({
    mutationFn: (meetingId) => meetingsApi.remove(projectId, meetingId),
    onSuccess: () => {
      refresh();
      toast.success('Meeting cancelled');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Could not cancel the meeting')),
  });
}
