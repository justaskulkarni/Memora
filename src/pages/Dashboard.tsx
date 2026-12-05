import { useNavigate } from 'react-router-dom';
import {
  Zap, Clock, AlertTriangle, Calendar, TrendingUp,
  BookOpen, PlusCircle, Flame, ArrowRight, Library,
} from 'lucide-react';
import { useDashboard } from '@/hooks/useDashboard';
import { Button, Card, Badge, EmptyState, Spinner } from '@/components/ui';
import { formatNextRevision, isDue } from '@/engine/scheduler';
import { format } from 'date-fns';
import type { LearningUnit } from '@/types';
import { clsx } from 'clsx';

function StatCard({
  label,
  value,
  icon: Icon,
  highlight = false,
  color = 'default',
}: {
  label: string;
  value: number | string;
  icon: React.ElementType;
  highlight?: boolean;
  color?: 'default' | 'warning' | 'danger' | 'success';
}) {
  const colorMap = {
    default: 'text-accent-500',
    warning: 'text-amber-500',
    danger: 'text-red-500',
    success: 'text-emerald-500',
  };

  return (
    <Card className={clsx('p-5', highlight && 'ring-2 ring-accent-500/20')}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-1">
            {label}
          </p>
          <p className="text-2xl font-bold text-zinc-900 dark:text-zinc-50">{value}</p>
        </div>
        <div className={clsx('p-2 rounded-lg bg-zinc-50 dark:bg-zinc-800', colorMap[color])}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </Card>
  );
}

function UnitRow({ unit }: { unit: LearningUnit }) {
  const navigate = useNavigate();
  const overdue = new Date(unit.next_revision_at) < new Date(new Date().setHours(0, 0, 0, 0));

  return (
    <div
      onClick={() => navigate(`/library/${unit.id}`)}
      className="flex items-center gap-3 py-3 px-1 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 rounded-lg cursor-pointer transition-colors group"
    >
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate group-hover:text-accent-600 dark:group-hover:text-accent-400 transition-colors">
          {unit.title}
        </p>
        {unit.category && (
          <p className="text-xs text-zinc-400 mt-0.5">{unit.category.name}</p>
        )}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {overdue ? (
          <Badge variant="danger">Overdue</Badge>
        ) : (
          <span className="text-xs text-zinc-400">{formatNextRevision(unit.next_revision_at)}</span>
        )}
        <span className="text-xs text-zinc-300 dark:text-zinc-700">S{unit.stage}</span>
        <ArrowRight className="h-3.5 w-3.5 text-zinc-300 group-hover:text-accent-500 transition-colors" />
      </div>
    </div>
  );
}

export function Dashboard() {
  const { stats, loading } = useDashboard();
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-64">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!stats) return null;

  const totalDue = stats.dueToday.length + stats.overdue.length;
  const allDue = [...stats.overdue, ...stats.dueToday];

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-50">Dashboard</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            {format(new Date(), 'EEEE, MMMM d, yyyy')}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon={<PlusCircle className="h-4 w-4" />}
            onClick={() => navigate('/library/new')}
          >
            Add Unit
          </Button>
          <Button
            size="sm"
            icon={<Zap className="h-4 w-4" />}
            onClick={() => navigate('/session')}
            disabled={totalDue === 0}
          >
            {totalDue > 0 ? `Study ${totalDue} due` : 'All caught up!'}
          </Button>
        </div>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          label="Due today"
          value={totalDue}
          icon={Zap}
          highlight={totalDue > 0}
          color={totalDue > 0 ? 'warning' : 'default'}
        />
        <StatCard
          label="Overdue"
          value={stats.overdue.length}
          icon={AlertTriangle}
          color={stats.overdue.length > 0 ? 'danger' : 'default'}
        />
        <StatCard
          label="Streak"
          value={`${stats.currentStreak}d`}
          icon={Flame}
          color="success"
        />
        <StatCard
          label="Total units"
          value={stats.totalUnits}
          icon={BookOpen}
        />
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Due items */}
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
              <Clock className="h-4 w-4 text-amber-500" />
              Due for revision
            </h2>
            {totalDue > 0 && (
              <Badge variant="warning">{totalDue}</Badge>
            )}
          </div>

          {allDue.length === 0 ? (
            <EmptyState
              icon={<Zap className="h-10 w-10" />}
              title="All caught up!"
              description="No revisions due right now. Great work!"
            />
          ) : (
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {allDue.slice(0, 8).map((unit) => (
                <UnitRow key={unit.id} unit={unit} />
              ))}
              {allDue.length > 8 && (
                <div className="pt-3">
                  <button
                    onClick={() => navigate('/session')}
                    className="text-xs text-accent-600 dark:text-accent-400 hover:underline"
                  >
                    +{allDue.length - 8} more — Start session
                  </button>
                </div>
              )}
            </div>
          )}
        </Card>

        <div className="space-y-6">
          {/* Upcoming */}
          <Card className="p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                <Calendar className="h-4 w-4 text-blue-500" />
                Upcoming (7 days)
              </h2>
              <Badge variant="info">{stats.upcoming.length}</Badge>
            </div>
            {stats.upcoming.length === 0 ? (
              <p className="text-sm text-zinc-400">No upcoming revisions this week.</p>
            ) : (
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {stats.upcoming.slice(0, 5).map((unit) => (
                  <UnitRow key={unit.id} unit={unit} />
                ))}
              </div>
            )}
          </Card>

          {/* Recently added */}
          <Card className="p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-emerald-500" />
                Recently added
              </h2>
              <button
                onClick={() => navigate('/library')}
                className="text-xs text-zinc-400 hover:text-accent-600 dark:hover:text-accent-400 flex items-center gap-1 transition-colors"
              >
                View all <ArrowRight className="h-3 w-3" />
              </button>
            </div>
            {stats.recentlyAdded.length === 0 ? (
              <EmptyState
                icon={<Library className="h-8 w-8" />}
                title="No learning units yet"
                description="Add your first topic to get started."
                action={
                  <Button size="sm" onClick={() => navigate('/library/new')}>
                    Add first unit
                  </Button>
                }
              />
            ) : (
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {stats.recentlyAdded.map((unit) => (
                  <div
                    key={unit.id}
                    onClick={() => navigate(`/library/${unit.id}`)}
                    className="flex items-center gap-3 py-2.5 px-1 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 rounded-lg cursor-pointer transition-colors group"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate group-hover:text-accent-600 dark:group-hover:text-accent-400 transition-colors">
                        {unit.title}
                      </p>
                    </div>
                    <span className="text-xs text-zinc-400 shrink-0">
                      {format(new Date(unit.created_at), 'MMM d')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Quick stats footer */}
      <div className="flex gap-6 text-sm text-zinc-500 dark:text-zinc-400 border-t border-zinc-100 dark:border-zinc-800 pt-4">
        <span><span className="font-semibold text-zinc-900 dark:text-zinc-100">{stats.totalRevisions}</span> total revisions</span>
        <span><span className="font-semibold text-zinc-900 dark:text-zinc-100">{stats.totalUnits}</span> learning units</span>
      </div>
    </div>
  );
}
