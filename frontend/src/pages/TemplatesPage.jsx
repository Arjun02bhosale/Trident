import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  AlertTriangle,
  ArrowLeft,
  Download,
  FileSpreadsheet,
  LayoutTemplate,
  Lock,
  MoreHorizontal,
  Pencil,
  RefreshCw,
  SearchX,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useOrganisations } from '@/hooks/useOrganisations';
import { useOrgAccent } from '@/hooks/useOrgAccent';
import { useCreateTemplate, useDeleteTemplate, useOrgTemplates, useUpdateTemplate } from '@/hooks/useChecklist';
import { TEMPLATE_EXTENSIONS, downloadTemplate, downloadTemplateFormat, readTemplateFile } from '@/lib/templateSpreadsheet';
import { getErrorMessage, relativeTime } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { Field } from '@/components/ui/field';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { OrgGlyph } from '@/components/common/Brand';
import { EmptyState } from '@/components/common/EmptyState';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';

const countItems = (sections = []) => sections.reduce((n, s) => n + s.items.length, 0);
const baseName = (name = '') => name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();

/** Sections side by side, the way they appear in the spreadsheet (and in the project checklist). */
function SectionsPreview({ sections }) {
  return (
    <div className="scrollbar-thin flex gap-3 overflow-x-auto pb-1">
      {sections.map((s) => (
        <div key={s.name} className="w-56 shrink-0 rounded-lg border bg-muted/30">
          <p className="flex items-center justify-between gap-2 border-b px-3 py-2 text-sm font-semibold">
            <span className="truncate">{s.name}</span>
            <span className="text-xs font-normal tabular-nums text-muted-foreground">{s.items.length}</span>
          </p>
          <ul className="scrollbar-thin max-h-56 space-y-1 overflow-y-auto p-2">
            {s.items.map((item, i) => (
              <li key={`${i}-${item}`} className="flex items-start gap-2 rounded-md bg-card px-2 py-1.5 text-[13px] shadow-sm">
                <span className="mt-0.5 size-3.5 shrink-0 rounded-[4px] border border-input" aria-hidden />
                <span className="min-w-0 break-words">{item}</span>
              </li>
            ))}
            {!s.items.length && <li className="px-2 py-1.5 text-xs text-muted-foreground">No items</li>}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** Upload a spreadsheet → preview its sections → name it → save (new template, or replace an existing one). */
function UploadDialog({ open, onOpenChange, organisation, template }) {
  const create = useCreateTemplate(organisation._id);
  const update = useUpdateTemplate(organisation._id);
  const inputRef = useRef(null);
  const [parsed, setParsed] = useState(null); // { fileName, sections, warnings }
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [reading, setReading] = useState(false);
  const replacing = Boolean(template);

  useEffect(() => {
    if (!open) return;
    setParsed(null);
    setName(template?.name || '');
    setDescription(template?.description || '');
  }, [open, template]);

  const pick = async (file) => {
    if (!file) return;
    setReading(true);
    try {
      const result = await readTemplateFile(file);
      setParsed({ fileName: file.name, ...result });
      if (!replacing && !name) setName(baseName(file.name).slice(0, 120));
    } catch (err) {
      toast.error(err.message || 'Could not read the file');
    } finally {
      setReading(false);
    }
  };

  const save = async () => {
    try {
      if (replacing) {
        await update.mutateAsync({ id: template._id, data: { name: name.trim(), description, sections: parsed.sections } });
      } else {
        await create.mutateAsync({ name: name.trim(), description, sections: parsed.sections });
      }
      onOpenChange(false);
    } catch {
      /* toast shown */
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="size-5 text-org-ink" />
            {replacing ? `Replace “${template.name}” from Excel` : 'New template from Excel'}
          </DialogTitle>
          <DialogDescription>
            Each column heading becomes a checklist section (Legal, Security…); the cells under it become that section’s checklist
            items.
          </DialogDescription>
        </DialogHeader>

        <div className="scrollbar-thin max-h-[64dvh] space-y-4 overflow-y-auto px-0.5">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              pick(e.dataTransfer.files?.[0]);
            }}
            disabled={reading}
            className="focus-ring flex w-full flex-col items-center rounded-xl border-2 border-dashed bg-card px-6 py-7 text-center transition-colors hover:border-org hover:bg-org/5"
          >
            <span className="mb-2 flex size-10 items-center justify-center rounded-xl bg-org/10 text-org-ink">
              <UploadCloud className="size-5" />
            </span>
            <span className="text-sm font-medium">
              {reading ? 'Reading the file…' : parsed ? `${parsed.fileName} — choose another file` : 'Choose a file or drop it here'}
            </span>
            <span className="mt-1 text-xs text-muted-foreground">.xlsx, .xls or .csv · first sheet · up to 30 sections</span>
          </button>
          <input
            ref={inputRef}
            type="file"
            accept={TEMPLATE_EXTENSIONS.map((e) => `.${e}`).join(',')}
            className="sr-only"
            tabIndex={-1}
            onChange={(e) => {
              pick(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          {!parsed && (
            <Button variant="link" size="sm" className="h-auto px-0" onClick={() => downloadTemplateFormat()}>
              <Download />
              Download the Excel format
            </Button>
          )}

          {parsed && (
            <>
              <p className="text-sm text-muted-foreground">
                {parsed.sections.length} sections · {countItems(parsed.sections)} checklist items
              </p>
              {parsed.warnings.length > 0 && (
                <ul className="space-y-1 rounded-lg border border-status-pending/40 bg-status-pending/10 p-3 text-sm">
                  {parsed.warnings.map((w) => (
                    <li key={w} className="flex gap-2">
                      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-status-pending" />
                      {w}
                    </li>
                  ))}
                </ul>
              )}
              <SectionsPreview sections={parsed.sections} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Template name" htmlFor="tpl-name" required hint="Shown as the project type when creating a project.">
                  <Input id="tpl-name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder="e.g. Website — security & legal" />
                </Field>
                <Field label="Description" htmlFor="tpl-desc">
                  <Textarea id="tpl-desc" rows={2} value={description} maxLength={500} onChange={(e) => setDescription(e.target.value)} />
                </Field>
              </div>
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="org" onClick={save} disabled={!parsed || !name.trim()} loading={create.isPending || update.isPending}>
            {replacing ? 'Replace checklist' : 'Save template'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RenameDialog({ template, organisation, onClose }) {
  const update = useUpdateTemplate(organisation._id);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  useEffect(() => {
    setName(template?.name || '');
    setDescription(template?.description || '');
  }, [template]);
  const save = async () => {
    try {
      await update.mutateAsync({ id: template._id, data: { name: name.trim(), description } });
      onClose();
    } catch {
      /* toast shown */
    }
  };
  return (
    <Dialog open={Boolean(template)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Rename template</DialogTitle>
          <DialogDescription>To change the checklist itself, use “Replace from Excel”.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <Field label="Template name" htmlFor="tpl-rename" required>
            <Input id="tpl-rename" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Description" htmlFor="tpl-redesc">
            <Textarea id="tpl-redesc" rows={2} value={description} maxLength={500} onChange={(e) => setDescription(e.target.value)} />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="org" onClick={save} disabled={!name.trim()} loading={update.isPending}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function TemplateCard({ template, expanded, onToggle, onDownload, onReplace, onRename, onDelete }) {
  const sections = template.sections || [];
  return (
    <article className="rounded-xl border bg-card shadow-soft">
      <div className="flex items-start gap-3 p-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-org/10 text-org-ink">
          <LayoutTemplate className="size-5" />
        </span>
        <button onClick={onToggle} aria-expanded={expanded} className="focus-ring min-w-0 flex-1 rounded-sm text-left">
          <h3 className="truncate font-sans text-base font-semibold">{template.name}</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {sections.length} sections · {countItems(sections)} items · updated {relativeTime(template.updatedAt)}
            {template.updatedBy?.name ? ` by ${template.updatedBy.name}` : ''}
          </p>
          {template.description && <p className="mt-1.5 line-clamp-2 text-sm text-muted-foreground">{template.description}</p>}
          <div className="mt-2 flex flex-wrap gap-1.5">
            {sections.map((s) => (
              <span key={s.name} className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                {s.name} · {s.items.length}
              </span>
            ))}
          </div>
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${template.name}`}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onSelect={onDownload}>
              <Download />
              Download as Excel
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={onReplace}>
              <RefreshCw />
              Replace from Excel…
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={onRename}>
              <Pencil />
              Rename
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem destructive onSelect={onDelete}>
              <Trash2 />
              Delete template
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {expanded && (
        <div className="border-t p-4">
          <SectionsPreview sections={sections} />
        </div>
      )}
    </article>
  );
}

/**
 * Organisation checklist templates (admins only). Uploaded from Excel: columns are sections, rows are
 * checklist items. They appear as project types when creating a project in this organisation.
 */
export default function TemplatesPage() {
  const { slug } = useParams();
  const { isAdmin } = useAuth();
  const { data: orgs, isLoading: orgsLoading } = useOrganisations();
  const org = orgs?.find((o) => o.slug === slug);
  const orgAdmin = org?.myRole === 'admin';
  useOrgAccent(org);
  const { data: templates, isLoading } = useOrgTemplates(orgAdmin ? org._id : null);
  const deleteTemplate = useDeleteTemplate(org?._id);

  const [upload, setUpload] = useState(null); // { template? }
  const [renaming, setRenaming] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [expanded, setExpanded] = useState(null);

  if (orgsLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-72" />
        <Skeleton className="h-40 rounded-xl" />
      </div>
    );
  }
  if (!org || !orgAdmin) {
    return (
      <EmptyState
        className="mt-10"
        icon={org ? Lock : SearchX}
        title={org ? 'Only admins can manage templates' : 'Organisation not found'}
        description={org ? `Checklist templates for ${org.name} are managed by its admins.` : 'It doesn’t exist, or you’re not a member of it.'}
        action={
          <Button asChild variant="outline">
            <Link to={isAdmin ? '/admin' : '/projects'}>Back to projects</Link>
          </Button>
        }
      />
    );
  }

  const download = async (t) => {
    try {
      await downloadTemplate(t);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not create the Excel file'));
    }
  };

  return (
    <div className="space-y-6">
      <Link to={`/admin?org=${org.slug}`} className="focus-ring inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        {org.name} projects
      </Link>

      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <OrgGlyph organisation={org} size="lg" className="hidden sm:inline-flex" />
          <div className="min-w-0">
            <h1 className="truncate text-3xl font-bold sm:text-4xl">Templates</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Checklist templates for {org.name} projects — security, legal documents and more. Admins only.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => downloadTemplateFormat()}>
            <Download />
            Download format
          </Button>
          <Button variant="org" onClick={() => setUpload({})}>
            <UploadCloud />
            Upload Excel
          </Button>
        </div>
      </header>

      <div className="rounded-xl border bg-card p-4 text-sm shadow-soft">
        <p className="font-medium">How the Excel file works</p>
        <ol className="mt-1.5 list-inside list-decimal space-y-0.5 text-muted-foreground">
          <li>Row 1: one checklist section per column — e.g. Legal, Security, Design.</li>
          <li>Under each heading: one checklist item per row.</li>
          <li>Upload it, name the template, and pick it as the project type when you create a project.</li>
        </ol>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
        </div>
      ) : !templates?.length ? (
        <EmptyState
          icon={LayoutTemplate}
          title="No templates yet"
          description="Download the format, fill in your sections and checklist items, then upload it."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="org" onClick={() => setUpload({})}>
                <UploadCloud />
                Upload Excel
              </Button>
              <Button variant="outline" onClick={() => downloadTemplateFormat()}>
                <Download />
                Download format
              </Button>
            </div>
          }
        />
      ) : (
        <div className="space-y-3">
          {templates.map((t) => (
            <TemplateCard
              key={t._id}
              template={t}
              expanded={expanded === t._id}
              onToggle={() => setExpanded((e) => (e === t._id ? null : t._id))}
              onDownload={() => download(t)}
              onReplace={() => setUpload({ template: t })}
              onRename={() => setRenaming(t)}
              onDelete={() => setDeleting(t)}
            />
          ))}
        </div>
      )}

      <UploadDialog open={Boolean(upload)} onOpenChange={(o) => !o && setUpload(null)} organisation={org} template={upload?.template} />
      <RenameDialog template={renaming} organisation={org} onClose={() => setRenaming(null)} />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete “${deleting?.name}”?`}
        description="It won’t be offered for new projects. Projects already created from it keep their checklists."
        confirmLabel="Delete template"
        loading={deleteTemplate.isPending}
        onConfirm={() => deleteTemplate.mutateAsync(deleting._id)}
      />
    </div>
  );
}
