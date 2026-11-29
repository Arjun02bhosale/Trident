import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Download, Eye, FileArchive, FileAudio, FileImage, FileSpreadsheet, FileText, FileVideo, File as FileIcon, Presentation, Trash2, UploadCloud } from 'lucide-react';
import { filesApi } from '@/api/files';
import { useDeleteFile, useFiles, useUploadFiles } from '@/hooks/useFiles';
import { BLOCKED_EXTENSIONS, MAX_UPLOAD_SIZE } from '@/lib/constants';
import { cn, formatBytes, formatDate, getErrorMessage } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Tooltip } from '@/components/ui/tooltip';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { RowsSkeleton } from '@/components/common/Loaders';
import { UserAvatar } from '@/components/common/UserAvatar';

const MAX_FILES = 10;
const MAX_MB = Math.round(MAX_UPLOAD_SIZE / 1024 / 1024);

const extOf = (name = '') => (/\.([A-Za-z0-9]{1,10})$/.exec(name)?.[1] || '').toLowerCase();

/** Icon + colour for a file, by its MIME type / extension. */
function kindOf(file) {
  const mime = file.mimeType || '';
  const ext = file.extension || extOf(file.originalName);
  if (mime === 'application/pdf') return { icon: FileText, hue: 356, label: 'PDF' };
  if (mime.startsWith('image/')) return { icon: FileImage, hue: 168, label: ext.toUpperCase() || 'IMG' };
  if (mime.startsWith('video/')) return { icon: FileVideo, hue: 280, label: ext.toUpperCase() || 'VIDEO' };
  if (mime.startsWith('audio/')) return { icon: FileAudio, hue: 330, label: ext.toUpperCase() || 'AUDIO' };
  if (['xls', 'xlsx', 'csv', 'tsv', 'ods'].includes(ext)) return { icon: FileSpreadsheet, hue: 152, label: ext.toUpperCase() };
  if (['ppt', 'pptx', 'odp', 'key'].includes(ext)) return { icon: Presentation, hue: 22, label: ext.toUpperCase() };
  if (['doc', 'docx', 'odt', 'rtf', 'txt', 'md'].includes(ext)) return { icon: FileText, hue: 217, label: ext.toUpperCase() };
  if (['zip', 'rar', '7z', 'gz', 'tgz', 'tar'].includes(ext)) return { icon: FileArchive, hue: 38, label: ext.toUpperCase() };
  return { icon: FileIcon, hue: 230, label: ext ? ext.toUpperCase() : 'FILE' };
}

/** What the preview dialog can show inline (everything else is download-only). */
function previewKind(file) {
  const mime = file.mimeType || '';
  if (mime === 'application/pdf') return 'pdf';
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  if (['text/plain', 'text/csv', 'text/markdown'].includes(mime)) return 'text';
  return null;
}

function saveBlob(blob, name) {
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

function FileBadge({ file, className }) {
  const kind = kindOf(file);
  const Icon = kind.icon;
  return (
    <span
      className={cn('flex size-10 shrink-0 flex-col items-center justify-center rounded-lg', className)}
      style={{ background: `hsl(${kind.hue} 70% 50% / 0.12)`, color: `hsl(${kind.hue} 60% 40%)` }}
    >
      <Icon className="size-4" />
      <span className="mt-0.5 max-w-[36px] truncate text-[8px] font-bold leading-none">{kind.label}</span>
    </span>
  );
}

function Dropzone({ onFiles, uploading, progress, count }) {
  const inputRef = useRef(null);
  const [over, setOver] = useState(false);

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (!uploading) onFiles(e.dataTransfer.files);
      }}
      className={cn(
        'relative overflow-hidden rounded-xl border-2 border-dashed bg-card px-6 py-8 text-center transition-colors',
        over ? 'border-org bg-org/5' : 'border-border'
      )}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          onFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <span className="mx-auto mb-3 flex size-11 items-center justify-center rounded-xl bg-org/10 text-org-ink">
        <UploadCloud className="size-5" />
      </span>
      {uploading ? (
        <div className="mx-auto max-w-xs">
          <p className="text-sm font-medium">
            Uploading {count} {count === 1 ? 'file' : 'files'}… <span className="tabular-nums">{progress}%</span>
          </p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-org transition-[width] duration-200" style={{ width: `${progress}%` }} />
          </div>
          {progress === 100 && <p className="mt-2 text-xs text-muted-foreground">Checking and saving to storage…</p>}
        </div>
      ) : (
        <>
          <p className="text-sm font-medium">
            Drag files here or{' '}
            <button type="button" onClick={() => inputRef.current?.click()} className="focus-ring rounded-sm text-org-ink underline-offset-4 hover:underline">
              choose files
            </button>
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Documents, spreadsheets, slides, images, video, audio and archives — up to {MAX_MB} MB each, {MAX_FILES} at a time.
            Programs and scripts aren’t allowed.
          </p>
        </>
      )}
    </div>
  );
}

function PreviewDialog({ projectId, file, onClose, onDownload }) {
  const [url, setUrl] = useState(null);
  const [text, setText] = useState(null);
  const [error, setError] = useState(null);
  const kind = file ? previewKind(file) : null;

  useEffect(() => {
    if (!file || !kind) return undefined;
    let href = null;
    let cancelled = false;
    setUrl(null);
    setText(null);
    setError(null);
    filesApi
      .blob(projectId, file._id, { inline: true })
      .then(async (blob) => {
        if (cancelled) return;
        if (kind === 'text') setText(await blob.slice(0, 200_000).text());
        else {
          // Re-wrap with the stored type so the browser renders it (blob URLs can't run scripts in <img>).
          href = URL.createObjectURL(new Blob([blob], { type: file.mimeType }));
          setUrl(href);
        }
      })
      .catch((err) => !cancelled && setError(getErrorMessage(err, 'Could not load the preview')));
    return () => {
      cancelled = true;
      if (href) URL.revokeObjectURL(href);
    };
  }, [projectId, file, kind]);

  return (
    <Dialog open={Boolean(file)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex h-[90dvh] max-w-5xl flex-col gap-4 p-4 sm:p-5">
        <DialogHeader>
          <DialogTitle className="truncate text-lg">{file?.originalName}</DialogTitle>
          <DialogDescription>
            {file && `${kindOf(file).label} · ${formatBytes(file.size)} · uploaded by ${file.uploadedBy?.name || 'a deleted user'}`}
          </DialogDescription>
        </DialogHeader>
        <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto rounded-lg border bg-muted">
          {!kind ? (
            <div className="p-8 text-center">
              <FileBadge file={file || {}} className="mx-auto size-14" />
              <p className="mt-3 text-sm font-medium">No preview for this file type</p>
              <p className="mt-1 text-xs text-muted-foreground">Download it to open it on your computer.</p>
            </div>
          ) : error ? (
            <p className="p-8 text-sm text-destructive">{error}</p>
          ) : kind === 'text' ? (
            text === null ? (
              <p className="text-sm text-muted-foreground">Loading…</p>
            ) : (
              <pre className="h-full w-full overflow-auto whitespace-pre-wrap p-4 text-left font-mono text-xs">{text}</pre>
            )
          ) : !url ? (
            <p className="text-sm text-muted-foreground">Loading preview…</p>
          ) : kind === 'pdf' ? (
            <iframe title={file.originalName} src={url} className="h-full w-full" />
          ) : kind === 'image' ? (
            <img src={url} alt={file.originalName} className="max-h-full max-w-full object-contain" />
          ) : kind === 'video' ? (
            // eslint-disable-next-line jsx-a11y/media-has-caption
            <video src={url} controls className="max-h-full max-w-full" />
          ) : (
            // eslint-disable-next-line jsx-a11y/media-has-caption
            <audio src={url} controls />
          )}
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="org" onClick={() => onDownload(file)}>
            <Download />
            Download
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function FilesTab({ project }) {
  const { data: files, isLoading } = useFiles(project._id);
  const upload = useUploadFiles(project._id);
  const deleteFile = useDeleteFile(project._id);
  const [progress, setProgress] = useState(0);
  const [uploadCount, setUploadCount] = useState(0);
  const [preview, setPreview] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [downloading, setDownloading] = useState(null);

  const download = async (file) => {
    setDownloading(file._id);
    try {
      saveBlob(await filesApi.blob(project._id, file._id), file.originalName);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not download the file'));
    } finally {
      setDownloading(null);
    }
  };

  const handleFiles = (fileList) => {
    const all = [...(fileList || [])];
    const valid = [];
    all.forEach((f) => {
      const ext = extOf(f.name);
      if (BLOCKED_EXTENSIONS.has(ext)) toast.error(`“${f.name}” can’t be uploaded: .${ext} files can run code.`);
      else if (!f.size) toast.error(`“${f.name}” is empty.`);
      else if (f.size > MAX_UPLOAD_SIZE) toast.error(`“${f.name}” is ${formatBytes(f.size)}. The limit is ${MAX_MB} MB.`);
      else valid.push(f);
    });
    if (!valid.length) return;
    if (valid.length > MAX_FILES) toast(`Uploading the first ${MAX_FILES} files. Add the rest in another batch.`);
    const batch = valid.slice(0, MAX_FILES);
    setProgress(0);
    setUploadCount(batch.length);
    upload.mutate({ files: batch, onProgress: setProgress });
  };

  return (
    <div className="space-y-5">
      <Dropzone onFiles={handleFiles} uploading={upload.isPending} progress={progress} count={uploadCount} />

      {isLoading ? (
        <RowsSkeleton rows={3} />
      ) : !files?.length ? (
        <EmptyState icon={FileText} title="No files yet" description="Upload briefs, contracts, designs or recordings so everyone on the project has the latest version." />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card shadow-soft">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <p className="text-sm font-medium">
              {files.length} {files.length === 1 ? 'file' : 'files'}
            </p>
            <p className="text-xs text-muted-foreground">{formatBytes(files.reduce((n, f) => n + f.size, 0))} total</p>
          </div>
          <ul className="divide-y">
            {files.map((file) => (
              <li key={file._id} className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/30">
                <FileBadge file={file} />
                <div className="min-w-0 flex-1">
                  <button onClick={() => setPreview(file)} className="focus-ring block max-w-full truncate rounded-sm text-left text-sm font-medium hover:underline">
                    {file.originalName}
                  </button>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span>{kindOf(file).label}</span>
                    <span>{formatBytes(file.size)}</span>
                    <span className="inline-flex items-center gap-1.5">
                      {file.uploadedBy && <UserAvatar user={file.uploadedBy} size="xs" className="size-4 text-[8px]" />}
                      {file.uploadedBy?.name || 'Deleted user'}
                    </span>
                    <span>{formatDate(file.createdAt, 'd MMM yyyy, HH:mm')}</span>
                  </p>
                </div>
                <div className="flex shrink-0 gap-0.5">
                  <Tooltip content="Preview">
                    <Button variant="ghost" size="icon-sm" onClick={() => setPreview(file)} aria-label={`Preview ${file.originalName}`}>
                      <Eye />
                    </Button>
                  </Tooltip>
                  <Tooltip content="Download">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => download(file)}
                      loading={downloading === file._id}
                      aria-label={`Download ${file.originalName}`}
                    >
                      {downloading !== file._id && <Download />}
                    </Button>
                  </Tooltip>
                  <Tooltip content="Delete">
                    <Button variant="ghost" size="icon-sm" onClick={() => setDeleting(file)} aria-label={`Delete ${file.originalName}`}>
                      <Trash2 />
                    </Button>
                  </Tooltip>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <PreviewDialog projectId={project._id} file={preview} onClose={() => setPreview(null)} onDownload={download} />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this file?"
        description={`“${deleting?.originalName}” will be removed from the project and from storage. This can’t be undone.`}
        confirmLabel="Delete file"
        loading={deleteFile.isPending}
        onConfirm={() => deleteFile.mutateAsync(deleting._id)}
      />
    </div>
  );
}
