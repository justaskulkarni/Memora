import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from './useAuth';
import type { LearningUnit, LibraryFilters } from '@/types';
import { getIntervalForStage } from '@/engine/scheduler';
import { addDays } from 'date-fns';

const DEFAULT_FILTERS: LibraryFilters = {
  search: '',
  categoryId: null,
  status: 'all',
  sortField: 'created_at',
  sortOrder: 'desc',
};

export function useLearningUnits(initialFilters?: Partial<LibraryFilters>) {
  const { user } = useAuth();
  const [units, setUnits] = useState<LearningUnit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<LibraryFilters>({
    ...DEFAULT_FILTERS,
    ...initialFilters,
  });

  const fetchUnits = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);

    let query = supabase
      .from('learning_units')
      .select('*, category:categories(*)')
      .eq('user_id', user.id);

    if (filters.categoryId) {
      query = query.eq('category_id', filters.categoryId);
    }

    if (filters.status === 'due') {
      query = query.lte('next_revision_at', new Date().toISOString());
    } else if (filters.status === 'upcoming') {
      const now = new Date().toISOString();
      const week = addDays(new Date(), 7).toISOString();
      query = query.gt('next_revision_at', now).lte('next_revision_at', week);
    } else if (filters.status === 'new') {
      query = query.is('last_revised_at', null);
    }

    if (filters.search) {
      query = query.or(`title.ilike.%${filters.search}%,description.ilike.%${filters.search}%`);
    }

    query = query.order(filters.sortField, { ascending: filters.sortOrder === 'asc' });

    const { data, error } = await query;
    if (error) {
      setError(error.message);
    } else {
      setUnits(data ?? []);
    }
    setLoading(false);
  }, [user, filters]);

  useEffect(() => {
    fetchUnits();
  }, [fetchUnits]);

  const createUnit = useCallback(
    async (
      input: Omit<LearningUnit, 'id' | 'user_id' | 'created_at' | 'updated_at' | 'last_revised_at' | 'stage' | 'next_revision_at'>
    ): Promise<LearningUnit | null> => {
      if (!user) return null;
      const now = new Date();
      const { data, error } = await supabase
        .from('learning_units')
        .insert({
          ...input,
          user_id: user.id,
          stage: 1,
          next_revision_at: addDays(now, getIntervalForStage(1)).toISOString(),
          last_revised_at: null,
        })
        .select('*, category:categories(*)')
        .single();
      if (error) { setError(error.message); return null; }
      setUnits((prev) => [data, ...prev]);
      return data;
    },
    [user]
  );

  const updateUnit = useCallback(
    async (
      id: string,
      updates: Partial<Omit<LearningUnit, 'id' | 'user_id' | 'created_at'>>
    ): Promise<LearningUnit | null> => {
      const { data, error } = await supabase
        .from('learning_units')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select('*, category:categories(*)')
        .single();
      if (error) { setError(error.message); return null; }
      setUnits((prev) => prev.map((u) => (u.id === id ? data : u)));
      return data;
    },
    []
  );

  const deleteUnit = useCallback(async (id: string) => {
    const { error } = await supabase.from('learning_units').delete().eq('id', id);
    if (error) { setError(error.message); return false; }
    setUnits((prev) => prev.filter((u) => u.id !== id));
    return true;
  }, []);

  const getUnit = useCallback(
    async (id: string): Promise<LearningUnit | null> => {
      const { data, error } = await supabase
        .from('learning_units')
        .select('*, category:categories(*)')
        .eq('id', id)
        .single();
      if (error) return null;
      return data;
    },
    []
  );

  return {
    units,
    loading,
    error,
    filters,
    setFilters,
    fetchUnits,
    createUnit,
    updateUnit,
    deleteUnit,
    getUnit,
  };
}
