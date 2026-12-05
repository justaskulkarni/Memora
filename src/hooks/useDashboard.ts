import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from './useAuth';
import { startOfDay, addDays, format, subDays } from 'date-fns';
import type { DashboardStats, LearningUnit } from '@/types';

export function useDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStats = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);

    const now = new Date();
    const todayEnd = new Date(startOfDay(addDays(now, 1)));
    const weekOut = addDays(now, 7);

    // All due/overdue (next_revision_at <= now)
    const { data: dueData } = await supabase
      .from('learning_units')
      .select('*, category:categories(*)')
      .eq('user_id', user.id)
      .lte('next_revision_at', now.toISOString())
      .order('next_revision_at', { ascending: true });

    // Upcoming (next_revision_at between now and +7 days)
    const { data: upcomingData } = await supabase
      .from('learning_units')
      .select('*, category:categories(*)')
      .eq('user_id', user.id)
      .gt('next_revision_at', now.toISOString())
      .lte('next_revision_at', weekOut.toISOString())
      .order('next_revision_at', { ascending: true });

    // Total units
    const { count: totalUnits } = await supabase
      .from('learning_units')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id);

    // Total revisions
    const { count: totalRevisions } = await supabase
      .from('revision_history')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id);

    // Recently added (last 5)
    const { data: recentData } = await supabase
      .from('learning_units')
      .select('*, category:categories(*)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(5);

    // Streak: count consecutive days with at least 1 revision
    const { data: revHistory } = await supabase
      .from('revision_history')
      .select('revised_at')
      .eq('user_id', user.id)
      .order('revised_at', { ascending: false });

    const streak = computeStreak(revHistory ?? []);

    // Separate overdue (past today's start) from due today
    const todayStart = startOfDay(now);
    const overdue = (dueData ?? []).filter(
      (u: LearningUnit) => new Date(u.next_revision_at) < todayStart
    );
    const dueToday = (dueData ?? []).filter(
      (u: LearningUnit) => new Date(u.next_revision_at) >= todayStart
    );

    setStats({
      dueToday,
      overdue,
      upcoming: upcomingData ?? [],
      totalUnits: totalUnits ?? 0,
      totalRevisions: totalRevisions ?? 0,
      currentStreak: streak,
      recentlyAdded: recentData ?? [],
    });
    setLoading(false);
  }, [user]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  return { stats, loading, error, fetchStats };
}

function computeStreak(revisions: { revised_at: string }[]): number {
  if (!revisions.length) return 0;

  const revDates = new Set(
    revisions.map((r) => format(new Date(r.revised_at), 'yyyy-MM-dd'))
  );

  let streak = 0;
  let checkDate = startOfDay(new Date());

  // If nothing was done today, still check yesterday to give credit
  if (!revDates.has(format(checkDate, 'yyyy-MM-dd'))) {
    checkDate = subDays(checkDate, 1);
  }

  while (revDates.has(format(checkDate, 'yyyy-MM-dd'))) {
    streak++;
    checkDate = subDays(checkDate, 1);
  }

  return streak;
}
