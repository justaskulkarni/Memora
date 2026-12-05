import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, X } from 'lucide-react';
import MDEditor from '@uiw/react-md-editor';
import { useLearningUnits } from '@/hooks/useLearningUnits';
import { useCategories } from '@/hooks/useCategories';
import { Button, Input, Textarea, Select, Card, Spinner } from '@/components/ui';
import { useToast } from '@/components/ToastProvider';
import { useTheme } from '@/hooks/useTheme';
import type { LearningUnit, RevisionMode } from '@/types';
import { clsx } from 'clsx';

const CATEGORY_COLORS = [
  '#6366f1', '#8b5cf6', '#ec4899', '#ef4444',
  '#f97316', '#eab308', '#22c55e', '#14b8a6',
  '#3b82f6', '#06b6d4',
];

interface FormState {
  title: string;
  description: string;
  categoryId: string;
  newCategoryName: string;
  newCategoryColor: string;
  notes: string;
  resource_url: string;
  recall_prompt: string;
  revision_mode: RevisionMode;
}

const DEFAULT_FORM: FormState = {
  title: '',
  description: '',
  categoryId: '',
  newCategoryName: '',
  newCategoryColor: CATEGORY_COLORS[0],
  notes: '',
  resource_url: '',
  recall_prompt: '',
  revision_mode: 'active_recall',
};

export function LearningUnitForm() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { isDark } = useTheme();
  const isEditing = !!id;

  const { createUnit, updateUnit, getUnit } = useLearningUnits();
  const { categories, createCategory } = useCategories();

  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [loading, setLoading] = useState(false);
  const [fetchLoading, setFetchLoading] = useState(isEditing);
  const [showNewCategory, setShowNewCategory] = useState(false);

  // Load existing unit when editing
  useEffect(() => {
    if (!isEditing) return;
    getUnit(id!).then((unit) => {
      if (!unit) { navigate('/library'); return; }
      setForm({
        title: unit.title,
        description: unit.description ?? '',
        categoryId: unit.category_id ?? '',
        newCategoryName: '',
        newCategoryColor: CATEGORY_COLORS[0],
        notes: unit.notes,
        resource_url: unit.resource_url ?? '',
        recall_prompt: unit.recall_prompt ?? '',
        revision_mode: unit.revision_mode,
      });
      setFetchLoading(false);
    });
  }, [id, isEditing, getUnit, navigate]);

  const set = (key: keyof FormState) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setErrors((e_) => ({ ...e_, [key]: undefined }));
  };

  const validate = (): boolean => {
    const newErrors: typeof errors = {};
    if (!form.title.trim()) newErrors.title = 'Title is required';
    if (!form.notes.trim()) newErrors.notes = 'Notes are required';
    if (form.resource_url && !isValidUrl(form.resource_url)) {
      newErrors.resource_url = 'Enter a valid URL';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);

    let categoryId = form.categoryId || null;

    // Create new category if needed
    if (showNewCategory && form.newCategoryName.trim()) {
      const cat = await createCategory(form.newCategoryName.trim(), form.newCategoryColor);
      if (cat) categoryId = cat.id;
    }

    const payload = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      category_id: categoryId,
      notes: form.notes,
      resource_url: form.resource_url.trim() || null,
      recall_prompt: form.recall_prompt.trim() || null,
      revision_mode: form.revision_mode,
    };

    let result;
    if (isEditing) {
      result = await updateUnit(id!, payload);
    } else {
      result = await createUnit(payload);
    }

    if (result) {
      toast('success', isEditing ? 'Unit updated successfully' : 'Unit created successfully');
      navigate(`/library/${result.id}`);
    } else {
      toast('error', 'Failed to save unit');
    }
    setLoading(false);
  };

  if (fetchLoading) {
    return <div className="flex justify-center py-20"><Spinner size="lg" /></div>;
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate(-1)}
          className="p-2 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-50">
          {isEditing ? 'Edit unit' : 'Add learning unit'}
        </h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic info */}
        <Card className="p-5 space-y-4">
          <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Basic info</h2>

          <Input
            label="Title *"
            value={form.title}
            onChange={set('title')}
            placeholder="e.g. CAP Theorem"
            error={errors.title}
          />

          <Textarea
            label="Description"
            value={form.description}
            onChange={set('description')}
            placeholder="A brief summary of this topic..."
            rows={2}
          />

          {/* Category */}
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Category</label>
            {!showNewCategory ? (
              <div className="flex gap-2">
                <Select
                  value={form.categoryId}
                  onChange={set('categoryId')}
                  className="flex-1"
                >
                  <option value="">No category</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </Select>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  icon={<Plus className="h-4 w-4" />}
                  onClick={() => setShowNewCategory(true)}
                >
                  New
                </Button>
              </div>
            ) : (
              <div className="space-y-2 p-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">New category</span>
                  <button
                    type="button"
                    onClick={() => setShowNewCategory(false)}
                    className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    value={form.newCategoryName}
                    onChange={set('newCategoryName')}
                    placeholder="Category name"
                    className="flex-1 h-9 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 text-sm bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-accent-500"
                  />
                  <div className="flex gap-1">
                    {CATEGORY_COLORS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, newCategoryColor: color }))}
                        className={clsx(
                          'h-9 w-6 rounded-md transition-transform',
                          form.newCategoryColor === color && 'ring-2 ring-offset-1 ring-zinc-400 scale-110'
                        )}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </Card>

        {/* Revision settings */}
        <Card className="p-5 space-y-4">
          <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Revision settings</h2>

          <div>
            <label className="text-sm font-medium text-zinc-700 dark:text-zinc-300 block mb-2">
              Revision mode
            </label>
            <div className="grid grid-cols-2 gap-3">
              {(['active_recall', 'read'] as RevisionMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, revision_mode: mode }))}
                  className={clsx(
                    'px-4 py-3 rounded-lg border text-left transition-all',
                    form.revision_mode === mode
                      ? 'border-accent-500 bg-accent-50 dark:bg-accent-950'
                      : 'border-zinc-200 dark:border-zinc-700 hover:border-zinc-300 dark:hover:border-zinc-600'
                  )}
                >
                  <p className={clsx(
                    'text-sm font-medium',
                    form.revision_mode === mode
                      ? 'text-accent-700 dark:text-accent-300'
                      : 'text-zinc-700 dark:text-zinc-300'
                  )}>
                    {mode === 'active_recall' ? 'Active Recall' : 'Read-based'}
                  </p>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {mode === 'active_recall'
                      ? 'Try to recall before revealing notes'
                      : 'Read notes and rate comprehension'}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {form.revision_mode === 'active_recall' && (
            <Textarea
              label="Recall prompt"
              value={form.recall_prompt}
              onChange={set('recall_prompt')}
              placeholder="What question should you try to answer? e.g. 'Explain the CAP theorem and its trade-offs.'"
              rows={2}
              hint="Shown before revealing the notes during revision."
            />
          )}
        </Card>

        {/* Notes */}
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Notes *</h2>
            <span className="text-xs text-zinc-400">Markdown supported</span>
          </div>
          <div data-color-mode={isDark ? 'dark' : 'light'}>
            <MDEditor
              value={form.notes}
              onChange={(val) => setForm((f) => ({ ...f, notes: val ?? '' }))}
              height={320}
              preview="edit"
            />
          </div>
          {errors.notes && <p className="text-xs text-red-500">{errors.notes}</p>}
        </Card>

        {/* Resource URL */}
        <Card className="p-5">
          <Input
            label="Resource URL"
            value={form.resource_url}
            onChange={set('resource_url')}
            placeholder="https://..."
            type="url"
            error={errors.resource_url}
            hint="Optional link to documentation, article, or video."
          />
        </Card>

        {/* Actions */}
        <div className="flex justify-end gap-3 pb-8">
          <Button
            type="button"
            variant="secondary"
            onClick={() => navigate(-1)}
          >
            Cancel
          </Button>
          <Button type="submit" loading={loading}>
            {isEditing ? 'Save changes' : 'Create unit'}
          </Button>
        </div>
      </form>
    </div>
  );
}

function isValidUrl(str: string): boolean {
  try { new URL(str); return true; } catch { return false; }
}
