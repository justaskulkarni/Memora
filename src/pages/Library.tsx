import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search, Plus, Filter, SortAsc, SortDesc,
  BookOpen, ExternalLink, Pencil, Trash2, ChevronRight,
} from 'lucide-react';
import { useLearningUnits } from '@/hooks/useLearningUnits';
import { useCategories } from '@/hooks/useCategories';
import {
  Button, Card, Badge, EmptyState, Spinner, Input, Select, ConfirmDialog,
} from '@/components/ui';
import { useToast } from '@/components/ToastProvider';
import { formatNextRevision, isDue, isOverdue } from '@/engine/scheduler';
import { format } from 'date-fns';
import { clsx } from 'clsx';
import type { LearningUnit, SortField } from '@/types';

function getStatusBadge(unit: LearningUnit) {
  if (isOverdue(unit.next_revision_at)) return <Badge variant="danger">Overdue</Badge>;
  if (isDue(unit.next_revision_at)) return <Badge variant="warning">Due</Badge>;
  if (!unit.last_revised_at) return <Badge variant="info">New</Badge>;
  return <Badge variant="success">On track</Badge>;
}

export function Library() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { units, loading, filters, setFilters, fetchUnits, deleteUnit } = useLearningUnits();
  const { categories } = useCategories();
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => {
      setFilters((f) => ({ ...f, search: searchInput }));
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput, setFilters]);

  const handleDelete = async () => {
    if (!deleteId) return;
    const ok = await deleteUnit(deleteId);
    if (ok) toast('success', 'Learning unit deleted');
    else toast('error', 'Failed to delete unit');
    setDeleteId(null);
  };

  const toggleSort = (field: SortField) => {
    setFilters((f) => ({
      ...f,
      sortField: field,
      sortOrder: f.sortField === field && f.sortOrder === 'asc' ? 'desc' : 'asc',
    }));
  };

  const SortIcon = ({ field }: { field: SortField }) => {
    if (filters.sortField !== field) return null;
    return filters.sortOrder === 'asc' ? (
      <SortAsc className="h-3.5 w-3.5" />
    ) : (
      <SortDesc className="h-3.5 w-3.5" />
    );
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-50">Library</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            {units.length} learning unit{units.length !== 1 ? 's' : ''}
          </p>
        </div>
        <Button
          size="sm"
          icon={<Plus className="h-4 w-4" />}
          onClick={() => navigate('/library/new')}
        >
          Add Unit
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400 pointer-events-none" />
          <input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search titles and descriptions..."
            className="w-full h-9 pl-9 pr-3 rounded-lg border border-zinc-200 dark:border-zinc-700 text-sm bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-accent-500"
          />
        </div>

        <Select
          value={filters.categoryId ?? ''}
          onChange={(e) =>
            setFilters((f) => ({ ...f, categoryId: e.target.value || null }))
          }
          className="sm:w-40"
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </Select>

        <Select
          value={filters.status}
          onChange={(e) =>
            setFilters((f) => ({ ...f, status: e.target.value as typeof f.status }))
          }
          className="sm:w-36"
        >
          <option value="all">All status</option>
          <option value="due">Due now</option>
          <option value="upcoming">Upcoming</option>
          <option value="new">Never revised</option>
        </Select>
      </div>

      {/* Sort bar */}
      <div className="flex gap-1 text-xs text-zinc-500">
        <span className="mr-2 my-auto">Sort:</span>
        {(['created_at', 'next_revision_at', 'title'] as SortField[]).map((field) => (
          <button
            key={field}
            onClick={() => toggleSort(field)}
            className={clsx(
              'flex items-center gap-1 px-2 py-1 rounded transition-colors',
              filters.sortField === field
                ? 'bg-accent-50 dark:bg-accent-950 text-accent-600 dark:text-accent-400 font-medium'
                : 'hover:bg-zinc-100 dark:hover:bg-zinc-800'
            )}
          >
            {field === 'created_at' ? 'Date added' : field === 'next_revision_at' ? 'Next revision' : 'Title'}
            <SortIcon field={field} />
          </button>
        ))}
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex justify-center py-20">
          <Spinner size="lg" />
        </div>
      ) : units.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-12 w-12" />}
          title="No learning units"
          description={
            filters.search || filters.categoryId || filters.status !== 'all'
              ? 'No units match your current filters.'
              : 'Start adding topics you want to learn and retain.'
          }
          action={
            !filters.search && !filters.categoryId && filters.status === 'all' ? (
              <Button
                size="sm"
                icon={<Plus className="h-4 w-4" />}
                onClick={() => navigate('/library/new')}
              >
                Add first unit
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-2">
          {units.map((unit) => (
            <UnitCard
              key={unit.id}
              unit={unit}
              onView={() => navigate(`/library/${unit.id}`)}
              onEdit={() => navigate(`/library/${unit.id}/edit`)}
              onDelete={() => setDeleteId(unit.id)}
            />
          ))}
        </div>
      )}

      <ConfirmDialog
        open={!!deleteId}
        title="Delete learning unit"
        description="This will permanently delete the unit and all its revision history. This action cannot be undone."
        confirmLabel="Delete"
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}

function UnitCard({
  unit,
  onView,
  onEdit,
  onDelete,
}: {
  unit: LearningUnit;
  onView: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <Card
      hover
      className="p-4 group"
      onClick={onView}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 group-hover:text-accent-600 dark:group-hover:text-accent-400 transition-colors truncate">
              {unit.title}
            </h3>
            {getStatusBadge(unit)}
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
            <p className="text-xs text-zinc-500 dark:text-zinc-400 line-clamp-1 mt-0.5">
              {unit.description}
            </p>
          )}
          <div className="flex items-center gap-4 mt-2 text-xs text-zinc-400">
            <span>Stage {unit.stage}</span>
            <span>{formatNextRevision(unit.next_revision_at)}</span>
            <span className="capitalize opacity-70">{unit.revision_mode.replace('_', ' ')}</span>
          </div>
        </div>

        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
          {unit.resource_url && (
            <a
              href={unit.resource_url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              title="Open resource"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
          <button
            onClick={(e) => { e.stopPropagation(); onEdit(); }}
            className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            title="Edit"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onDelete(); }}
            className="p-1.5 rounded-md text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950 transition-colors"
            title="Delete"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </Card>
  );
}
