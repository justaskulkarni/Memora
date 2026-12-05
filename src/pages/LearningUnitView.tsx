import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ArrowLeft, Pencil, Trash2, ExternalLink, Zap,
  Calendar, Clock, RotateCcw,
} from 'lucide-react';
import { useLearningUnits } from '@/hooks/useLearningUnits';
import { Button, Badge, Card, Spinner, ConfirmDialog } from '@/components/ui';
import { useToast } from '@/components/ToastProvider';
import { formatNextRevision, isDue, isOverdue } from '@/engine/scheduler';
import { format } from 'date-fns';
import { supabase } from '@/lib/supabase';
import type { LearningUnit, RevisionHistoryEntry } from '@/types';
import { clsx } from 'clsx';

const ratingColors: Record<string, string> = {
  again: 'text-red-600 dark:text-red-400',
  hard: 'text-amber-600 dark:text-amber-400',
  good: 'text-emerald-600 dark:text-emerald-400',
  easy: 'text-blue-600 dark:text-blue-400',
};

export function LearningUnitView() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { getUnit, deleteUnit } = useLearningUnits();
  const [unit, setUnit] = useState<LearningUnit | null>(null);
  const [history, setHistory] = useState<RevisionHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDelete, setShowDelete] = useState(false);

  useEffect(() => {
    if (!id) return;
    Promise.all([
      getUnit(id),
      supabase
        .from('revision_history')
        .select('*')
        .eq('learning_unit_id', id)
        .order('revised_at', { ascending: false })
        .limit(20),
    ]).then(([unitData, { data: histData }]) => {
      setUnit(unitData);
      setHistory(histData ?? []);
      setLoading(false);
    });
  }, [id, getUnit]);

  const handleDelete = async () => {
    if (!id) return;
    const ok = await deleteUnit(id);
    if (ok) {
      toast('success', 'Unit deleted');
      navigate('/library');
    } else {
      toast('error', 'Failed to delete unit');
    }
  };

  if (loading) {
    return <div className="flex justify-center py-20"><Spinner size="lg" /></div>;
  }

  if (!unit) {
    return (
      <div className="text-center py-20">
        <p className="text-zinc-500">Unit not found.</p>
        <Button variant="ghost" size="sm" className="mt-4" onClick={() => navigate('/library')}>
          Back to library
        </Button>
      </div>
    );
  }

  const due = isDue(unit.next_revision_at) || isOverdue(unit.next_revision_at);

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-start gap-3">
        <button
          onClick={() => navigate('/library')}
          className="mt-1 p-2 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-50">{unit.title}</h1>
            {unit.category && (
              <span
                className="text-xs px-2 py-0.5 rounded-full font-medium"
                style={{
                  backgroundColor: unit.category.color + '20',
                  color: unit.category.color,
                }}
              >
                {unit.category.name}
              </span>
            )}
          </div>
          {unit.description && (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">{unit.description}</p>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {due && (
            <Button
              size="sm"
              icon={<Zap className="h-4 w-4" />}
              onClick={() => navigate('/session')}
            >
              Revise
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            icon={<Pencil className="h-4 w-4" />}
            onClick={() => navigate(`/library/${id}/edit`)}
          >
            Edit
          </Button>
          <Button
            variant="ghost"
            size="sm"
            icon={<Trash2 className="h-4 w-4" />}
            onClick={() => setShowDelete(true)}
            className="text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950"
          />
        </div>
      </div>

      {/* Meta cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <MetaCard
          label="Stage"
          value={`${unit.stage} / 6`}
          icon={<RotateCcw className="h-4 w-4" />}
        />
        <MetaCard
          label="Next revision"
          value={formatNextRevision(unit.next_revision_at)}
          icon={<Clock className="h-4 w-4" />}
          highlight={due}
        />
        <MetaCard
          label="Last revised"
          value={unit.last_revised_at ? format(new Date(unit.last_revised_at), 'MMM d') : 'Never'}
          icon={<Calendar className="h-4 w-4" />}
        />
        <MetaCard
          label="Mode"
          value={unit.revision_mode === 'active_recall' ? 'Active recall' : 'Read-based'}
          icon={<Zap className="h-4 w-4" />}
        />
      </div>

      {/* Recall prompt */}
      {unit.recall_prompt && (
        <Card className="p-4 bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800">
          <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 mb-1 uppercase tracking-wide">Recall prompt</p>
          <p className="text-sm text-amber-800 dark:text-amber-300">{unit.recall_prompt}</p>
        </Card>
      )}

      {/* Notes */}
      <Card className="p-6">
        <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-4">Notes</h2>
        <div className="prose-memora">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>
            {unit.notes}
          </ReactMarkdown>
        </div>
      </Card>

      {/* Resource link */}
      {unit.resource_url && (
        <a
          href={unit.resource_url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 text-sm text-accent-600 dark:text-accent-400 hover:underline"
        >
          <ExternalLink className="h-4 w-4" />
          External resource
        </a>
      )}

      {/* Revision history */}
      {history.length > 0 && (
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-4">
            Revision history ({history.length})
          </h2>
          <div className="space-y-2">
            {history.map((entry) => (
              <div key={entry.id} className="flex items-center gap-4 text-sm py-2 border-b border-zinc-100 dark:border-zinc-800 last:border-0">
                <span className="text-zinc-400 text-xs w-20 shrink-0">
                  {format(new Date(entry.revised_at), 'MMM d, HH:mm')}
                </span>
                <span className={clsx('font-medium capitalize w-12', ratingColors[entry.rating])}>
                  {entry.rating}
                </span>
                <span className="text-zinc-500 text-xs">
                  Stage {entry.stage_before} → {entry.stage_after}
                </span>
                <span className="text-zinc-400 text-xs ml-auto">+{entry.interval_days}d</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      <ConfirmDialog
        open={showDelete}
        title="Delete learning unit"
        description="This will permanently delete this unit and all revision history. This cannot be undone."
        confirmLabel="Delete"
        onConfirm={handleDelete}
        onCancel={() => setShowDelete(false)}
      />
    </div>
  );
}

function MetaCard({
  label,
  value,
  icon,
  highlight = false,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  highlight?: boolean;
}) {
  return (
    <div className={clsx(
      'rounded-lg border p-3',
      highlight
        ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800'
        : 'bg-zinc-50 dark:bg-zinc-800/50 border-zinc-200 dark:border-zinc-700'
    )}>
      <div className={clsx(
        'flex items-center gap-1.5 mb-1',
        highlight ? 'text-amber-500' : 'text-zinc-400'
      )}>
        {icon}
        <span className="text-xs font-medium">{label}</span>
      </div>
      <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{value}</p>
    </div>
  );
}
