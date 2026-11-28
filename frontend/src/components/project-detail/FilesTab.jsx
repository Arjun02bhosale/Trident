import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Download, ExternalLink, Eye, FileText, Trash2, UploadCloud } from 'lucide-react';
import { useDeleteFile, useFiles, useUploadFiles } from '@/hooks/useFiles';
import { MAX_PDF_SIZE } from '@/lib/constants';
import { cn, formatBytes, formatDate } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Tooltip } from '@/components/ui/tooltip';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { RowsSkeleton } from '@/components/common/Loaders';
import { UserAvatar } from '@/components/common/UserAvatar';

const MAX_FILES = 10;

async function downloadFile(file) {
  try {
    const res = await fetch(file.url);
    if (!res.ok) throw new Error('download failed');
    const blob = await res.blob();
    const href = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = href;
    a.download = file.originalName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(href);
  } catch {
    // Cross-origin fetch blocked — open it instead; the browser can save from there.
    window.open(file.url, '_blank', 'noopener');
  }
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
        accept="application/pdf,.pdf"
        multiple
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          onFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <span className="mx-auto mb-3 flex size-11 items-center justify-center rounded-xl bg-org/10 text-org">
        <UploadCloud className="size-5" />
      </span>
      {uploading ? (
        <div className="mx-auto max-w-xs">
          <p className="text-sm font-medium">
            Uploading {count} {count === 1 ? 'PDF' : 'PDFs'}… <span className="tabular-nums">{progress}%</span>
          </p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-org transition-[width] duration-200" style={{ width: `${progress}%` }} />
          </div>
          {progress === 100 && <p className="mt-2 text-xs text-muted-foreground">Saving to storage…</p>}
        </div>
      ) : (
        <>
          <p className="text-sm font-medium">
            Drag PDFs here or{' '}
            <button type="button" onClick={() => inputRef.current?.click()} className="focus-ring rounded-sm text-org underline-offset-4 hover:underline">
              choose files
            </button>
          </p>
          <p className="mt-1 text-xs text-muted-foreground">PDF only, up to 10 MB each, {MAX_FILES} at a time.</p>
        </>
      )}
    </div>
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

  const handleFiles = (fileList) => {
    const all = [...(fileList || [])];
    const valid = [];
    all.forEach((f) => {
      const isPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
      if (!isPdf) toast.error(`“${f.name}” isn’t a PDF. Only PDF files can be uploaded.`);
      else if (f.size > MAX_PDF_SIZE) toast.error(`“${f.name}” is ${formatBytes(f.size)}. The limit is 10 MB.`);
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
        <EmptyState icon={FileText} title="No PDFs yet" description="Upload briefs, contracts or specs so everyone on the project has the latest version." />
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
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-destructive/10 text-[10px] font-bold text-destructive">
                  PDF
                </span>
                <div className="min-w-0 flex-1">
                  <button onClick={() => setPreview(file)} className="focus-ring block max-w-full truncate rounded-sm text-left text-sm font-medium hover:underline">
                    {file.originalName}
                  </button>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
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
                    <Button variant="ghost" size="icon-sm" onClick={() => downloadFile(file)} aria-label={`Download ${file.originalName}`}>
                      <Download />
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

      <Dialog open={Boolean(preview)} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="flex h-[90dvh] max-w-5xl flex-col gap-4 p-4 sm:p-5">
          <DialogHeader>
            <DialogTitle className="truncate text-lg">{preview?.originalName}</DialogTitle>
            <DialogDescription>
              {preview && `${formatBytes(preview.size)}, uploaded by ${preview.uploadedBy?.name || 'a deleted user'}`}
            </DialogDescription>
          </DialogHeader>
          {preview && (
            <iframe title={preview.originalName} src={preview.url} className="min-h-0 w-full flex-1 rounded-lg border bg-muted" />
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" asChild>
              <a href={preview?.url} target="_blank" rel="noopener noreferrer">
                <ExternalLink />
                Open in new tab
              </a>
            </Button>
            <Button variant="org" onClick={() => downloadFile(preview)}>
              <Download />
              Download
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this PDF?"
        description={`“${deleting?.originalName}” will be removed from the project and from storage. This can’t be undone.`}
        confirmLabel="Delete file"
        loading={deleteFile.isPending}
        onConfirm={() => deleteFile.mutateAsync(deleting._id)}
      />
    </div>
  );
}
