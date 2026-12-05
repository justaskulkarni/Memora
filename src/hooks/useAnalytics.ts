import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from './useAuth';
import { format, subDays, addDays, startOfDay } from 'date-fns';
import type { AnalyticsData } from '@/types';

export function useAnalytics() {
  const { user } = useAuth();
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAnalytics = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);

    // Last 30 days of revisions
    const thirtyDaysAgo = subDays(new Date(), 30).toISOString();

    const { data: revHistory } = await supabase
      .from('revision_history')
      .select('revised_at, rating, learning_unit_id')
      .eq('user_id', user.id)
      .gte('revised_at', thirtyDaysAgo)
      .order('revised_at', { ascending: true });

    // All-time revision history for rating distribution
    const { data: allHistory } = await supabase
      .from('revision_history')
      .select('rating, learning_unit_id')
      .eq('user_id', user.id);

    // Upcoming workload (next 14 days)
    const { data: upcoming } = await supabase
      .from('learning_units')
      .select('next_revision_at')
      .eq('user_id', user.id)
      .gte('next_revision_at', new Date().toISOString())
      .lte('next_revision_at', addDays(new Date(), 14).toISOString());

    // Hardest topics: highest "again" rate
    const { data: unitHistory } = await supabase
      .from('revision_history')
      .select('learning_unit_id, rating')
      .eq('user_id', user.id);

    const { data: units } = await supabase
      .from('learning_units')
      .select('id, title')
      .eq('user_id', user.id);

    // Process revisions per day (last 30)
    const revisionsPerDay = buildRevisionsPerDay(revHistory ?? [], 30);

    // Rating distribution
    const ratingDistribution = buildRatingDistribution(allHistory ?? []);

    // Upcoming workload
    const upcomingWorkload = buildUpcomingWorkload(upcoming ?? [], 14);

    // Hardest topics
    const hardestTopics = buildHardestTopics(unitHistory ?? [], units ?? []);

    // Retention over time (rolling 7-day "good"+"easy" rate)
    const retentionOverTime = buildRetentionOverTime(revHistory ?? []);

    setData({
      revisionsPerDay,
      ratingDistribution,
      upcomingWorkload,
      hardestTopics,
      retentionOverTime,
    });
    setLoading(false);
  }, [user]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  return { data, loading, error, fetchAnalytics };
}

function buildRevisionsPerDay(
  history: { revised_at: string }[],
  days: number
): { date: string; count: number }[] {
  const counts: Record<string, number> = {};
  const today = startOfDay(new Date());

  for (let i = days - 1; i >= 0; i--) {
    const d = format(subDays(today, i), 'MMM dd');
    counts[d] = 0;
  }

  history.forEach((r) => {
    const d = format(new Date(r.revised_at), 'MMM dd');
    if (d in counts) counts[d]++;
  });

  return Object.entries(counts).map(([date, count]) => ({ date, count }));
}

function buildRatingDistribution(
  history: { rating: string }[]
): { rating: string; count: number }[] {
  const ratings: Record<string, number> = { again: 0, hard: 0, good: 0, easy: 0 };
  history.forEach((r) => {
    if (r.rating in ratings) ratings[r.rating]++;
  });
  return Object.entries(ratings).map(([rating, count]) => ({
    rating: rating.charAt(0).toUpperCase() + rating.slice(1),
    count,
  }));
}

function buildUpcomingWorkload(
  upcoming: { next_revision_at: string }[],
  days: number
): { date: string; count: number }[] {
  const counts: Record<string, number> = {};
  for (let i = 0; i < days; i++) {
    const d = format(addDays(new Date(), i), 'MMM dd');
    counts[d] = 0;
  }
  upcoming.forEach((u) => {
    const d = format(new Date(u.next_revision_at), 'MMM dd');
    if (d in counts) counts[d]++;
  });
  return Object.entries(counts).map(([date, count]) => ({ date, count }));
}

function buildHardestTopics(
  history: { learning_unit_id: string; rating: string }[],
  units: { id: string; title: string }[]
): { title: string; againRate: number; totalRevisions: number }[] {
  const unitMap = new Map(units.map((u) => [u.id, u.title]));
  const stats: Record<string, { again: number; total: number }> = {};

  history.forEach((h) => {
    if (!stats[h.learning_unit_id]) stats[h.learning_unit_id] = { again: 0, total: 0 };
    stats[h.learning_unit_id].total++;
    if (h.rating === 'again') stats[h.learning_unit_id].again++;
  });

  return Object.entries(stats)
    .filter(([, s]) => s.total >= 2)
    .map(([id, s]) => ({
      title: unitMap.get(id) ?? 'Unknown',
      againRate: Math.round((s.again / s.total) * 100),
      totalRevisions: s.total,
    }))
    .sort((a, b) => b.againRate - a.againRate)
    .slice(0, 10);
}

function buildRetentionOverTime(
  history: { revised_at: string; rating: string }[]
): { date: string; rate: number }[] {
  const today = startOfDay(new Date());
  const result: { date: string; rate: number }[] = [];

  for (let i = 29; i >= 0; i--) {
    const day = subDays(today, i);
    const dateStr = format(day, 'MMM dd');
    const dayRevisions = history.filter(
      (r) => format(new Date(r.revised_at), 'MMM dd') === dateStr
    );
    const good = dayRevisions.filter((r) => r.rating === 'good' || r.rating === 'easy').length;
    const rate = dayRevisions.length > 0 ? Math.round((good / dayRevisions.length) * 100) : 0;
    if (dayRevisions.length > 0) {
      result.push({ date: dateStr, rate });
    }
  }

  return result;
}
