import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { KanbanSquare, Plus, Search, Table2, Target } from 'lucide-react';
import { leadsKey, useDeleteLead, useLeads, useUpdateLead } from '@/hooks/useLeads';
import { LEAD_STATUSES, LEAD_STATUS_META, TASK_PRIORITIES } from '@/lib/constants';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/common/EmptyState';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { KanbanBoard } from '@/components/tasks/KanbanBoard';
import { LeadCardView, LeadStatusDot, SortableLeadCard, formatMoney } from './LeadCard';
import { LeadTable } from './LeadTable';
import { LeadDialog } from './LeadDialog';

const VIEW_KEY = 'pm_lead_view';
const PRIORITY_RANK = Object.fromEntries(TASK_PRIORITIES.map((p, i) => [p, i]));
const OPEN = (l) => l.status !== 'Won' && l.status !== 'Lost';

function readView() {
  try {
    return localStorage.getItem(VIEW_KEY) === 'table' ? 'table' : 'board';
  } catch {
    return 'board';
  }
}

function compare(a, b, field) {
  const get = (l) => {
    if (field === 'owner') return l.owner?.name?.toLowerCase() ?? '￿';
    if (field === 'status') return LEAD_STATUSES.indexOf(l.status);
    if (field === 'priority') return PRIORITY_RANK[l.priority] ?? 1;
    if (['nextFollowUp', 'expectedCloseDate', 'updatedAt', 'createdAt'].includes(field))
      return l[field] ? new Date(l[field]).getTime() : Infinity;
    if (field === 'value') return l.value ?? -1;
    return String(l[field] ?? '').toLowerCase();
  };
  const x = get(a);
  const y = get(b);
  return x < y ? -1 : x > y ? 1 : 0;
}

function Stat({ label, value, hint }) {
  return (
    <div className="rounded-xl border bg-card p-4 shadow-soft">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-2xl font-bold tabular-nums">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/**
 * Organisation lead tracker: pipeline (Kanban) and table views over one shared cache, so a status
 * changed in the table moves the card in the pipeline and vice versa.
 */
export function LeadsPanel({ organisation, owners = [] }) {
  const orgId = organisation._id;
  const qc = useQueryClient();
  const { data: leads, isLoading } = useLeads(orgId);
  const updateLead = useUpdateLead(orgId);
  const deleteLead = useDeleteLead(orgId);

  const [view, setView] = useState(readView);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [owner, setOwner] = useState('all');
  const [priority, setPriority] = useState('all');
  const [sort, setSort] = useState({ field: 'updatedAt', dir: 'desc' });
  const [dialog, setDialog] = useState(null); // { lead?, status? }
  const [deleting, setDeleting] = useState(null);

  const changeView = (v) => {
    setView(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {
      /* ignore */
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (leads || []).filter(
      (l) =>
        (!q ||
          [l.name, l.companyName, l.contactPerson, l.email, l.interestedService, l.source].some((v) => v?.toLowerCase().includes(q))) &&
        (status === 'all' || l.status === status) &&
        (owner === 'all' || (owner === 'none' ? !l.owner : l.owner?._id === owner)) &&
        (priority === 'all' || l.priority === priority)
    );
  }, [leads, search, status, owner, priority]);

  const sorted = useMemo(() => {
    const list = [...filtered].sort((a, b) => compare(a, b, sort.field));
    return sort.dir === 'desc' ? list.reverse() : list;
  }, [filtered, sort]);

  const stats = useMemo(() => {
    const list = leads || [];
    const open = list.filter(OPEN);
    const won = list.filter((l) => l.status === 'Won');
    const closed = list.filter((l) => !OPEN(l)).length;
    return {
      open: open.length,
      pipeline: open.reduce((n, l) => n + (l.value || 0), 0),
      won: won.reduce((n, l) => n + (l.value || 0), 0),
      winRate: closed ? Math.round((won.length / closed) * 100) : null,
      due: open.filter((l) => l.nextFollowUp && new Date(l.nextFollowUp) <= new Date(new Date().toDateString() + ' 23:59')).length,
    };
  }, [leads]);

  const onSort = (field) =>
    setSort((s) => (s.field === field ? { field, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { field, dir: field === 'name' ? 'asc' : 'desc' }));

  const save = (lead, data, label) => updateLead.mutate({ leadId: lead._id, data, label });

  // Drag-and-drop: apply synchronously so the card doesn't jump back, then persist.
  const handleMove = (leadId, patch) => {
    const key = leadsKey(orgId);
    const lead = (leads || []).find((l) => l._id === leadId);
    qc.setQueryData(key, (old = []) => old.map((l) => (l._id === leadId ? { ...l, ...patch } : l)));
    const moved = lead && lead.status !== patch.status;
    updateLead.mutate({
      leadId,
      data: patch,
      silent: !moved,
      label: moved ? `Moved to ${LEAD_STATUS_META[patch.status]?.label || patch.status}` : undefined,
    });
  };

  const hasFilters = search || status !== 'all' || owner !== 'all' || priority !== 'all';
  const clear = () => {
    setSearch('');
    setStatus('all');
    setOwner('all');
    setPriority('all');
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Open leads" value={stats.open} hint={stats.due ? `${stats.due} follow-up${stats.due === 1 ? '' : 's'} due` : 'No follow-ups due'} />
        <Stat label="Open pipeline value" value={formatMoney(stats.pipeline) || '0'} />
        <Stat label="Won value" value={formatMoney(stats.won) || '0'} />
        <Stat label="Win rate" value={stats.winRate === null ? '—' : `${stats.winRate}%`} hint="Won ÷ closed leads" />
      </div>

      <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
        <div className="inline-flex w-fit rounded-lg border bg-card p-1 shadow-sm" role="tablist" aria-label="Lead view">
          {[
            { v: 'board', label: 'Pipeline', icon: KanbanSquare },
            { v: 'table', label: 'Table', icon: Table2 },
          ].map(({ v, label, icon: Icon }) => (
            <button
              key={v}
              role="tab"
              aria-selected={view === v}
              onClick={() => changeView(v)}
              className={cn(
                'focus-ring inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                view === v ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Icon className="size-4" />
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:flex-wrap xl:justify-end">
          <div className="relative sm:w-60">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search leads, companies…" className="pl-9" aria-label="Search leads" />
          </div>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-44" aria-label="Filter by status">
            <option value="all">All statuses</option>
            {LEAD_STATUSES.map((s) => (
              <option key={s} value={s}>
                {LEAD_STATUS_META[s]?.label || s}
              </option>
            ))}
          </Select>
          <Select value={owner} onChange={(e) => setOwner(e.target.value)} className="sm:w-40" aria-label="Filter by owner">
            <option value="all">Any owner</option>
            <option value="none">Unassigned</option>
            {owners.map((o) => (
              <option key={o._id} value={o._id}>
                {o.name}
              </option>
            ))}
          </Select>
          <Select value={priority} onChange={(e) => setPriority(e.target.value)} className="sm:w-36" aria-label="Filter by priority">
            <option value="all">Any priority</option>
            {TASK_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </Select>
          <Button variant="org" onClick={() => setDialog({})}>
            <Plus />
            New lead
          </Button>
        </div>
      </div>

      {hasFilters && leads?.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Showing {filtered.length} of {leads.length} leads.{' '}
          <button className="font-medium text-foreground hover:underline" onClick={clear}>
            Clear filters
          </button>
        </p>
      )}

      {isLoading ? (
        <div className="flex gap-4 overflow-hidden">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="w-[270px] shrink-0 space-y-2">
              <Skeleton className="h-5 w-28" />
              <Skeleton className="h-24 rounded-lg" />
              <Skeleton className="h-20 rounded-lg" />
            </div>
          ))}
        </div>
      ) : !leads?.length ? (
        <EmptyState
          icon={Target}
          title="No leads yet"
          description={`Track every opportunity for ${organisation.name} from first contact to won or lost.`}
          action={
            <Button variant="org" onClick={() => setDialog({})}>
              <Plus />
              Add the first lead
            </Button>
          }
        />
      ) : view === 'board' ? (
        <KanbanBoard
          tasks={filtered}
          onMove={handleMove}
          onOpen={(lead) => setDialog({ lead })}
          onAdd={(s) => setDialog({ status: s })}
          columns={LEAD_STATUSES}
          Card={SortableLeadCard}
          OverlayCard={LeadCardView}
          dot={(s) => <LeadStatusDot status={s} />}
          label={(s) => LEAD_STATUS_META[s]?.label || s}
          emptyText="Drop a lead here"
          widthClass="w-[272px]"
          footer={(s, items) => {
            const total = items.reduce((n, l) => n + (l.value || 0), 0);
            return total ? <p className="-mt-2 mb-2 px-1 text-xs tabular-nums text-muted-foreground">{formatMoney(total)}</p> : null;
          }}
        />
      ) : sorted.length ? (
        <LeadTable leads={sorted} owners={owners} sort={sort} onSort={onSort} onUpdate={save} onOpen={(lead) => setDialog({ lead })} />
      ) : (
        <EmptyState
          icon={Search}
          title="No leads match"
          description="Try another search or filter."
          action={
            <Button variant="outline" onClick={clear}>
              Clear filters
            </Button>
          }
        />
      )}

      <LeadDialog
        open={Boolean(dialog)}
        onOpenChange={(o) => !o && setDialog(null)}
        organisation={organisation}
        lead={dialog?.lead ? (leads || []).find((l) => l._id === dialog.lead._id) || dialog.lead : undefined}
        defaultStatus={dialog?.status}
        owners={owners}
        onDelete={(lead) => {
          setDialog(null);
          setDeleting(lead);
        }}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete “${deleting?.name}”?`}
        description="The lead and its history are removed permanently."
        confirmLabel="Delete lead"
        loading={deleteLead.isPending}
        onConfirm={() => deleteLead.mutateAsync(deleting._id)}
      />
    </div>
  );
}
