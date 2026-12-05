import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ArrowLeft, Eye, ChevronRight, CheckCircle,
  BookOpen, ExternalLink, AlertTriangle,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';
import { Button, Card, Badge, Spinner, EmptyState } from '@/components/ui';
import { useToast } from '@/components/ToastProvider';
import { calculateNextRevision, getIntervalForStage, isDue } from '@/engine/scheduler';
import { format } from 'date-fns';
import type { LearningUnit, RecallRating } from '@/types';
import { clsx } from 'clsx';

// ============================================================
// Types
// ============================================================

type SessionPhase = 'loading' | 'prompt' | 'revealed' | 'rated' | 'complete';

interface SessionState {
  items: LearningUnit[];
  currentIndex: number;
  phase: SessionPhase;
  ratings: { unitId: string; rating: RecallRating }[];
  startedAt: Date;
}

// ============================================================
// Rating button config
// ============================================================

const RATINGS: { rating: RecallRating; label: string; description: string; color: string; hotkey: string }[] = [
  {
    rating: 'again',
    label: 'Again',
    description: 'Could not recall',
    color: 'border-red-200 hover:border-red-400 hover:bg-red-50 dark:hover:bg-red-950 dark:border-red-800 text-red-700 dark:text-red-400',
    hotkey: '1',
  },
  {
    rating: 'hard',
    label: 'Hard',
    description: 'With difficulty',
    color: 'border-amber-200 hover:border-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950 dark:border-amber-800 text-amber-700 dark:text-amber-400',
    hotkey: '2',
  },
  {
    rating: 'good',
    label: 'Good',
    description: 'Remembered well',
    color: 'border-emerald-200 hover:border-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400',
    hotkey: '3',
  },
  {
    rating: 'easy',
    label: 'Easy',
    description: 'Recalled easily',
    color: 'border-blue-200 hover:border-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950 dark:border-blue-800 text-blue-700 dark:text-blue-400',
    hotkey: '4',
  },
];

// ============================================================
// Main component
// ============================================================

export function RevisionSession() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [session, setSession] = useState<SessionState>({
    items: [],
    currentIndex: 0,
    phase: 'loading',
    ratings: [],
    startedAt: new Date(),
  });

  // Load all due items
  useEffect(() => {
    if (!user) return;
    supabase
      .from('learning_units')
      .select('*, category:categories(*)')
      .eq('user_id', user.id)
      .lte('next_revision_at', new Date().toISOString())
      .order('next_revision_at', { ascending: true })
      .then(({ data, error }) => {
        if (error) {
          toast('error', 'Failed to load due revisions');
        }
        const items = data ?? [];
        const firstIsRead = items[0]?.revision_mode === 'read';
        setSession((s) => ({
          ...s,
          items,
          phase: items.length > 0 ? (firstIsRead ? 'revealed' : 'prompt') : 'complete',
        }));
      });
  }, [user, toast]);

  const currentUnit = session.items[session.currentIndex];
  const progress = session.items.length > 0
    ? Math.round((session.currentIndex / session.items.length) * 100)
    : 100;

  const handleReveal = () => {
    setSession((s) => ({ ...s, phase: 'revealed' }));
  };

  const handleRate = useCallback(async (rating: RecallRating) => {
    if (!currentUnit || !user || submitting) return;
    setSubmitting(true);

    try {
      const now = new Date();
      const { newStage, intervalDays, nextRevisionAt } = calculateNextRevision(
        {
          currentStage: currentUnit.stage,
          rating,
          currentIntervalDays: getIntervalForStage(currentUnit.stage),
        },
        now
      );

      // Update learning unit
      const { error: updateError } = await supabase
        .from('learning_units')
        .update({
          stage: newStage,
          next_revision_at: nextRevisionAt.toISOString(),
          last_revised_at: now.toISOString(),
          updated_at: now.toISOString(),
        })
        .eq('id', currentUnit.id);

      if (updateError) {
        toast('error', 'Failed to update learning unit');
        return;
      }

      // Insert revision history (append-only)
      const { error: historyError } = await supabase.from('revision_history').insert({
        learning_unit_id: currentUnit.id,
        user_id: user.id,
        rating,
        stage_before: currentUnit.stage,
        stage_after: newStage,
        interval_days: intervalDays,
        revised_at: now.toISOString(),
      });

      if (historyError) {
        toast('error', 'Failed to record revision history');
        return;
      }

      const newRatings = [...session.ratings, { unitId: currentUnit.id, rating }];
      const nextIndex = session.currentIndex + 1;
      const isLast = nextIndex >= session.items.length;
      const nextUnit = session.items[nextIndex];
      const nextPhase: SessionPhase = isLast
        ? 'complete'
        : nextUnit?.revision_mode === 'read'
          ? 'revealed'
          : 'prompt';

      setSession((s) => ({
        ...s,
        ratings: newRatings,
        currentIndex: nextIndex,
        phase: nextPhase,
      }));
    } finally {
      setSubmitting(false);
    }
  }, [currentUnit, user, submitting, session.ratings, session.currentIndex, session.items, toast]);

  // Keyboard shortcuts: 1=again, 2=hard, 3=good, 4=easy, Space=reveal
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (session.phase === 'prompt' && e.key === ' ') {
        e.preventDefault();
        setSession((s) => ({ ...s, phase: 'revealed' }));
      }

      if (session.phase === 'revealed' && !submitting) {
        const r = RATINGS.find((r) => r.hotkey === e.key);
        if (r) handleRate(r.rating);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [session.phase, submitting, handleRate]);

  // ——— Loading ———
  if (session.phase === 'loading') {
    return (
      <div className="flex items-center justify-center min-h-64">
        <Spinner size="lg" />
      </div>
    );
  }

  // ——— Complete / no items ———
  if (session.phase === 'complete' || session.items.length === 0) {
    const ratingCounts = session.ratings.reduce(
      (acc, r) => ({ ...acc, [r.rating]: (acc[r.rating as keyof typeof acc] ?? 0) + 1 }),
      { again: 0, hard: 0, good: 0, easy: 0 }
    );
    const totalDone = session.ratings.length;

    return (
      <div className="max-w-lg mx-auto text-center py-16 space-y-6 animate-fade-in">
        {totalDone === 0 ? (
          <>
            <div className="text-zinc-300 dark:text-zinc-700 flex justify-center">
              <CheckCircle className="h-16 w-16" />
            </div>
            <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-50">All caught up!</h1>
            <p className="text-zinc-500">No revisions due right now. Add more units or check back later.</p>
            <div className="flex gap-3 justify-center">
              <Button variant="secondary" onClick={() => navigate('/')}>Dashboard</Button>
              <Button onClick={() => navigate('/library/new')}>Add unit</Button>
            </div>
          </>
        ) : (
          <>
            <div className="text-emerald-400 flex justify-center">
              <CheckCircle className="h-16 w-16" />
            </div>
            <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-50">Session complete!</h1>
            <p className="text-zinc-500">You reviewed {totalDone} unit{totalDone !== 1 ? 's' : ''}.</p>

            {/* Rating summary */}
            <Card className="p-5">
              <div className="grid grid-cols-4 gap-4 text-center">
                {(['again', 'hard', 'good', 'easy'] as RecallRating[]).map((r) => (
                  <div key={r}>
                    <p className={clsx(
                      'text-2xl font-bold',
                      r === 'again' ? 'text-red-500' :
                      r === 'hard' ? 'text-amber-500' :
                      r === 'good' ? 'text-emerald-500' : 'text-blue-500'
                    )}>
                      {ratingCounts[r]}
                    </p>
                    <p className="text-xs text-zinc-500 capitalize mt-0.5">{r}</p>
                  </div>
                ))}
              </div>
            </Card>

            <div className="flex gap-3 justify-center">
              <Button variant="secondary" onClick={() => navigate('/')}>Dashboard</Button>
              <Button onClick={() => navigate('/analytics')}>View analytics</Button>
            </div>
          </>
        )}
      </div>
    );
  }

  if (!currentUnit) return null;

  const isActiveRecall = currentUnit.revision_mode === 'active_recall';
  const shouldShowPromptPhase = isActiveRecall && session.phase === 'prompt';
  const shouldShowRevealButton = session.phase === 'prompt';

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
      {/* Top bar */}
      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate('/')}
          className="p-2 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="flex-1">
          {/* Progress bar */}
          <div className="h-1.5 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-accent-500 rounded-full transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            {session.currentIndex + 1} of {session.items.length}
          </p>
        </div>
        <span className="text-sm text-zinc-400">
          {session.ratings.length} done
        </span>
      </div>

      {/* Unit card */}
      <Card className="p-7 space-y-5">
        {/* Meta */}
        <div className="flex flex-wrap items-center gap-2">
          {currentUnit.category && (
            <span
              className="text-xs px-2 py-0.5 rounded-full font-medium"
              style={{
                backgroundColor: currentUnit.category.color + '20',
                color: currentUnit.category.color,
              }}
            >
              {currentUnit.category.name}
            </span>
          )}
          <Badge variant="default">Stage {currentUnit.stage}</Badge>
          <Badge variant={isActiveRecall ? 'info' : 'default'}>
            {isActiveRecall ? 'Active recall' : 'Read-based'}
          </Badge>
        </div>

        {/* Title */}
        <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-50">
          {currentUnit.title}
        </h1>

        {/* Recall prompt (active recall mode) */}
        {isActiveRecall && currentUnit.recall_prompt && (
          <div className="p-4 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
            <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 mb-1 uppercase tracking-wide">
              Try to recall
            </p>
            <p className="text-sm text-amber-800 dark:text-amber-300">
              {currentUnit.recall_prompt}
            </p>
          </div>
        )}

        {/* Reveal button for active recall */}
        {shouldShowRevealButton && (
          <div className="flex flex-col items-center gap-3 py-4">
            <Button
              size="lg"
              icon={<Eye className="h-4 w-4" />}
              onClick={handleReveal}
              className="w-full sm:w-auto"
            >
              {isActiveRecall ? 'Reveal answer' : 'Show notes'}
            </Button>
            <p className="text-xs text-zinc-400">
              Press <kbd className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 font-mono text-xs">Space</kbd> to reveal
            </p>
          </div>
        )}

        {/* Notes (revealed) */}
        {session.phase === 'revealed' && (
          <div className="border-t border-zinc-100 dark:border-zinc-800 pt-5 animate-fade-in">
            <div className="prose-memora">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {currentUnit.notes}
              </ReactMarkdown>
            </div>

            {currentUnit.resource_url && (
              <a
                href={currentUnit.resource_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 mt-4 text-sm text-accent-600 dark:text-accent-400 hover:underline"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                External resource
              </a>
            )}
          </div>
        )}
      </Card>

      {/* Rating buttons */}
      {session.phase === 'revealed' && (
        <div className="space-y-3 animate-slide-up">
          <p className="text-xs text-center text-zinc-400">How well did you recall this?</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {RATINGS.map(({ rating, label, description, color, hotkey }) => (
              <button
                key={rating}
                disabled={submitting}
                onClick={() => handleRate(rating)}
                className={clsx(
                  'flex flex-col items-center gap-1 p-4 rounded-xl border-2 transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
                  color
                )}
              >
                <span className="font-semibold text-sm">{label}</span>
                <span className="text-xs opacity-70">{description}</span>
                <kbd className="text-xs opacity-50 font-mono mt-1">[{hotkey}]</kbd>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
