import { useState } from 'react';
import { Plus, Pencil, Trash2, Check, X } from 'lucide-react';
import { useCategories } from '@/hooks/useCategories';
import { useTheme } from '@/hooks/useTheme';
import { Button, Card, Input, Spinner, ConfirmDialog } from '@/components/ui';
import { useToast } from '@/components/ToastProvider';
import { DEFAULT_INTERVALS } from '@/engine/scheduler';

const CATEGORY_COLORS = [
  '#6366f1', '#8b5cf6', '#ec4899', '#ef4444',
  '#f97316', '#eab308', '#22c55e', '#14b8a6',
  '#3b82f6', '#06b6d4',
];

export function Settings() {
  const { isDark, toggle } = useTheme();
  const { toast } = useToast();
  const { categories, loading, createCategory, updateCategory, deleteCategory } = useCategories();
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(CATEGORY_COLORS[0]);
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const handleCreate = async () => {
    if (!newName.trim()) return;
    setCreating(true);
    const result = await createCategory(newName.trim(), newColor);
    if (result) {
      toast('success', 'Category created');
      setNewName('');
    } else {
      toast('error', 'Failed to create category');
    }
    setCreating(false);
  };

  const handleUpdate = async (id: string) => {
    if (!editName.trim()) return;
    await updateCategory(id, { name: editName.trim() });
    toast('success', 'Category updated');
    setEditId(null);
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    await deleteCategory(deleteId);
    toast('success', 'Category deleted');
    setDeleteId(null);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-50">Settings</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
          Manage categories, preferences, and revision intervals
        </p>
      </div>

      {/* Appearance */}
      <Card className="p-5">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 mb-4">Appearance</h2>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Theme</p>
            <p className="text-xs text-zinc-400 mt-0.5">Toggle between light and dark mode</p>
          </div>
          <button
            onClick={toggle}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-accent-500 focus:ring-offset-1 ${
              isDark ? 'bg-accent-600' : 'bg-zinc-200'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                isDark ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
        <p className="text-xs text-zinc-400 mt-1">{isDark ? 'Dark mode' : 'Light mode'}</p>
      </Card>

      {/* Revision intervals */}
      <Card className="p-5">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 mb-1">
          Spaced repetition intervals
        </h2>
        <p className="text-xs text-zinc-400 mb-4">
          Default intervals used by the scheduling engine. These are fixed defaults; customization will be added in a future release.
        </p>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
          {Object.entries(DEFAULT_INTERVALS).map(([stage, days]) => (
            <div
              key={stage}
              className="flex flex-col items-center gap-1 p-3 rounded-lg bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700"
            >
              <span className="text-xs text-zinc-400 font-medium">S{stage}</span>
              <span className="text-sm font-bold text-zinc-900 dark:text-zinc-100">{days}d</span>
            </div>
          ))}
        </div>
      </Card>

      {/* Categories */}
      <Card className="p-5">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 mb-4">Categories</h2>

        {/* Create new */}
        <div className="flex gap-2 mb-4">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
            placeholder="New category name"
            className="flex-1 h-9 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 text-sm bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-accent-500"
          />
          <div className="flex gap-1">
            {CATEGORY_COLORS.slice(0, 5).map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => setNewColor(color)}
                className={`h-9 w-7 rounded-md transition-all ${
                  newColor === color ? 'ring-2 ring-offset-1 ring-zinc-400 scale-105' : ''
                }`}
                style={{ backgroundColor: color }}
              />
            ))}
          </div>
          <Button
            size="sm"
            icon={<Plus className="h-4 w-4" />}
            onClick={handleCreate}
            loading={creating}
            disabled={!newName.trim()}
          >
            Add
          </Button>
        </div>

        {/* List */}
        {loading ? (
          <Spinner />
        ) : categories.length === 0 ? (
          <p className="text-sm text-zinc-400">No categories yet. Create one above.</p>
        ) : (
          <div className="space-y-2">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="flex items-center gap-3 p-3 rounded-lg border border-zinc-100 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-800/50"
              >
                <div
                  className="h-4 w-4 rounded-full shrink-0"
                  style={{ backgroundColor: cat.color }}
                />
                {editId === cat.id ? (
                  <input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleUpdate(cat.id);
                      if (e.key === 'Escape') setEditId(null);
                    }}
                    className="flex-1 h-7 px-2 rounded-md border border-accent-300 text-sm bg-white dark:bg-zinc-900 focus:outline-none focus:ring-1 focus:ring-accent-500"
                    autoFocus
                  />
                ) : (
                  <span className="flex-1 text-sm font-medium text-zinc-700 dark:text-zinc-300">
                    {cat.name}
                  </span>
                )}
                <div className="flex items-center gap-1">
                  {editId === cat.id ? (
                    <>
                      <button
                        onClick={() => handleUpdate(cat.id)}
                        className="p-1 text-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-950 rounded"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => setEditId(null)}
                        className="p-1 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() => { setEditId(cat.id); setEditName(cat.name); }}
                        className="p-1 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded transition-colors"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => setDeleteId(cat.id)}
                        className="p-1 text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950 rounded transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <ConfirmDialog
        open={!!deleteId}
        title="Delete category"
        description="Learning units in this category will not be deleted, but they will become uncategorized."
        confirmLabel="Delete category"
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
