import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { filesApi } from '@/api/files';
import { getErrorMessage } from '@/lib/utils';

const key = (projectId) => ['files', projectId];

export function useFiles(projectId) {
  return useQuery({ queryKey: key(projectId), queryFn: () => filesApi.list(projectId), enabled: Boolean(projectId) });
}

export function useUploadFiles(projectId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ files, onProgress }) => filesApi.upload(projectId, files, onProgress),
    onSuccess: (files) => {
      qc.invalidateQueries({ queryKey: key(projectId) });
      qc.invalidateQueries({ queryKey: ['project', projectId] });
      toast.success(files.length === 1 ? `Uploaded ${files[0].originalName}` : `Uploaded ${files.length} files`);
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Upload failed')),
  });
}

export function useDeleteFile(projectId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (fileId) => filesApi.remove(projectId, fileId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: key(projectId) });
      qc.invalidateQueries({ queryKey: ['project', projectId] });
      toast.success('File deleted');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Could not delete the file')),
  });
}
