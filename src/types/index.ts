// ============================================================
// Core domain types for Memora
// ============================================================

export type RevisionMode = 'read' | 'active_recall';

export type RecallRating = 'again' | 'hard' | 'good' | 'easy';

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  created_at: string;
}

export interface Category {
  id: string;
  user_id: string;
  name: string;
  color: string;
  created_at: string;
}

export interface LearningUnit {
  id: string;
  user_id: string;
  category_id: string | null;
  title: string;
  description: string | null;
  notes: string;
  resource_url: string | null;
  recall_prompt: string | null;
  revision_mode: RevisionMode;
  stage: number; // 1–6+
  next_revision_at: string; // ISO timestamp
  last_revised_at: string | null;
  created_at: string;
  updated_at: string;
  // Joined
  category?: Category | null;
}

export interface RevisionHistoryEntry {
  id: string;
  learning_unit_id: string;
  user_id: string;
  rating: RecallRating;
  stage_before: number;
  stage_after: number;
  interval_days: number;
  revised_at: string;
}

// ============================================================
// Scheduler types
// ============================================================

export interface SchedulerInput {
  currentStage: number;
  rating: RecallRating;
  currentIntervalDays: number;
}

export interface SchedulerOutput {
  newStage: number;
  intervalDays: number;
  nextRevisionAt: Date;
}

// ============================================================
// UI / view types
// ============================================================

export interface DashboardStats {
  dueToday: LearningUnit[];
  overdue: LearningUnit[];
  upcoming: LearningUnit[]; // next 7 days
  totalUnits: number;
  totalRevisions: number;
  currentStreak: number;
  recentlyAdded: LearningUnit[];
}

export interface AnalyticsData {
  revisionsPerDay: { date: string; count: number }[];
  ratingDistribution: { rating: string; count: number }[];
  upcomingWorkload: { date: string; count: number }[];
  hardestTopics: { title: string; againRate: number; totalRevisions: number }[];
  retentionOverTime: { date: string; rate: number }[];
}

export type SortField = 'created_at' | 'next_revision_at' | 'title' | 'last_revised_at';
export type SortOrder = 'asc' | 'desc';

export interface LibraryFilters {
  search: string;
  categoryId: string | null;
  status: 'all' | 'due' | 'upcoming' | 'new';
  sortField: SortField;
  sortOrder: SortOrder;
}
