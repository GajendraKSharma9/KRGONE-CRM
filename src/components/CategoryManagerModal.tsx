import React, { useState, useEffect } from 'react';
import {
  X,
  FolderTree,
  Plus,
  Edit3,
  Trash2,
  Check,
  ChevronRight,
  FolderPlus,
  Layers
} from 'lucide-react';
import { Business, ContactCategory } from '../types';

interface CategoryManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  categories: ContactCategory[];
  businesses: Business[];
  initialCategoryName?: string;
  onAddCategory: (name: string) => Promise<ContactCategory>;
  onRenameCategory: (category: ContactCategory, newName: string) => Promise<void>;
  onDeleteCategory: (category: ContactCategory) => Promise<void>;
  onAddSubCategory: (category: ContactCategory, subName: string) => Promise<void>;
  onRenameSubCategory: (category: ContactCategory, oldSub: string, newSub: string) => Promise<void>;
  onRemoveSubCategory: (category: ContactCategory, subName: string) => Promise<void>;
}

export const CategoryManagerModal: React.FC<CategoryManagerModalProps> = ({
  isOpen,
  onClose,
  categories,
  businesses,
  initialCategoryName,
  onAddCategory,
  onRenameCategory,
  onDeleteCategory,
  onAddSubCategory,
  onRenameSubCategory,
  onRemoveSubCategory
}) => {
  const [selectedCatName, setSelectedCatName] = useState<string>('');
  const [newCatName, setNewCatName] = useState('');
  const [newSubName, setNewSubName] = useState('');

  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatValue, setEditingCatValue] = useState('');

  const [editingSubName, setEditingSubName] = useState<string | null>(null);
  const [editingSubValue, setEditingSubValue] = useState('');

  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      if (initialCategoryName && initialCategoryName !== 'All') {
        setSelectedCatName(initialCategoryName);
      } else if (categories.length > 0 && !selectedCatName) {
        setSelectedCatName(categories[0].name);
      }
      setEditingCatId(null);
      setEditingSubName(null);
      setStatusMsg('');
    }
  }, [isOpen, initialCategoryName, categories]);

  if (!isOpen) return null;

  const selectedCategory =
    categories.find((c) => c.name.toLowerCase() === selectedCatName.toLowerCase()) ||
    categories[0];

  const getCategoryCount = (catName: string) =>
    businesses.filter((b) => (b.industry || 'General').trim().toLowerCase() === catName.trim().toLowerCase()).length;

  const getSubCategoryCount = (catName: string, subName: string) =>
    businesses.filter(
      (b) =>
        (b.industry || 'General').trim().toLowerCase() === catName.trim().toLowerCase() &&
        (b.subCategory || '').trim().toLowerCase() === subName.trim().toLowerCase()
    ).length;

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    if (categories.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) {
      setStatusMsg(`Category "${trimmed}" already exists.`);
      return;
    }
    setBusy(true);
    try {
      const created = await onAddCategory(trimmed);
      setNewCatName('');
      setSelectedCatName(created.name);
      setStatusMsg(`Added category "${created.name}".`);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveRenameCat = async (cat: ContactCategory) => {
    const trimmed = editingCatValue.trim();
    if (!trimmed || trimmed === cat.name) {
      setEditingCatId(null);
      return;
    }
    setBusy(true);
    try {
      await onRenameCategory(cat, trimmed);
      setSelectedCatName(trimmed);
      setEditingCatId(null);
      setStatusMsg(`Renamed "${cat.name}" to "${trimmed}" and updated matching contacts.`);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateSubCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCategory) return;
    const trimmed = newSubName.trim();
    if (!trimmed) return;
    if (selectedCategory.subCategories.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      setStatusMsg(`Sub-category "${trimmed}" already exists in ${selectedCategory.name}.`);
      return;
    }
    setBusy(true);
    try {
      await onAddSubCategory(selectedCategory, trimmed);
      setNewSubName('');
      setStatusMsg(`Added sub-category "${trimmed}" under ${selectedCategory.name}.`);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveRenameSub = async (oldSub: string) => {
    if (!selectedCategory) return;
    const trimmed = editingSubValue.trim();
    if (!trimmed || trimmed === oldSub) {
      setEditingSubName(null);
      return;
    }
    setBusy(true);
    try {
      await onRenameSubCategory(selectedCategory, oldSub, trimmed);
      setEditingSubName(null);
      setStatusMsg(`Renamed "${oldSub}" to "${trimmed}" and updated matching contacts.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh] text-left">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <FolderTree className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                Manage Contact Categories & Sub-Categories
              </h2>
              <p className="text-[11px] text-slate-500">
                Create, rename, or remove Level 1 Categories and Level 2 Sub-Categories. Renaming automatically updates matching contacts.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status Banner */}
        {statusMsg && (
          <div className="mx-5 mt-3 px-3.5 py-2 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-xs font-semibold flex items-center justify-between">
            <span>{statusMsg}</span>
            <button
              type="button"
              onClick={() => setStatusMsg('')}
              className="text-[11px] font-bold hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Two-Column Manager */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* LEFT: Level 1 Categories */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center space-x-1.5">
                <Layers className="w-3.5 h-3.5 text-blue-600" />
                <span>Level 1: Categories ({categories.length})</span>
              </span>
            </div>

            <form onSubmit={handleCreateCategory} className="flex items-center space-x-2">
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="New category (e.g. Real Estate)..."
                className="flex-1 px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
              <button
                type="submit"
                disabled={busy || !newCatName.trim()}
                className="px-3 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold rounded-lg flex items-center space-x-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </form>

            <div className="space-y-1.5 overflow-y-auto max-h-[340px] pr-1">
              {categories.map((cat) => {
                const isSelected = selectedCategory?.name.toLowerCase() === cat.name.toLowerCase();
                const isEditing = editingCatId === cat.id;
                const count = getCategoryCount(cat.name);

                return (
                  <div
                    key={cat.id}
                    className={`rounded-xl border transition-all p-2.5 flex items-center justify-between gap-2 ${
                      isSelected
                        ? 'bg-white border-blue-400 shadow-xs ring-1 ring-blue-500/20'
                        : 'bg-white/80 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {isEditing ? (
                      <div className="flex-1 flex items-center space-x-1.5">
                        <input
                          type="text"
                          value={editingCatValue}
                          onChange={(e) => setEditingCatValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveRenameCat(cat);
                            if (e.key === 'Escape') setEditingCatId(null);
                          }}
                          autoFocus
                          className="flex-1 px-2 py-1 border border-blue-400 rounded-md text-xs font-bold focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleSaveRenameCat(cat)}
                          className="p-1 bg-emerald-600 text-white rounded-md hover:bg-emerald-700 cursor-pointer"
                          title="Save rename"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCatId(null)}
                          className="p-1 bg-slate-200 text-slate-600 rounded-md hover:bg-slate-300 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setSelectedCatName(cat.name)}
                          className="flex-1 text-left flex items-center justify-between cursor-pointer min-w-0"
                        >
                          <div className="truncate">
                            <span className={`text-xs font-bold block truncate ${isSelected ? 'text-blue-700' : 'text-slate-800'}`}>
                              {cat.name}
                            </span>
                            <span className="text-[10px] text-slate-500">
                              {cat.subCategories.length} sub-categories • {count} contacts
                            </span>
                          </div>
                          <ChevronRight className={`w-4 h-4 shrink-0 ${isSelected ? 'text-blue-600' : 'text-slate-300'}`} />
                        </button>

                        <div className="flex items-center space-x-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCatId(cat.id);
                              setEditingCatValue(cat.name);
                            }}
                            title="Rename category"
                            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {cat.name.toLowerCase() !== 'general' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={async () => {
                                setBusy(true);
                                try {
                                  await onDeleteCategory(cat);
                                  setStatusMsg(`Removed "${cat.name}" (contacts moved to General).`);
                                } finally {
                                  setBusy(false);
                                }
                              }}
                              title="Delete category (moves contacts to General)"
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* RIGHT: Level 2 Sub-Categories */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center space-x-1.5">
                <FolderPlus className="w-3.5 h-3.5 text-indigo-600" />
                <span>
                  Level 2: Sub-Categories in{' '}
                  <strong className="text-blue-700">{selectedCategory?.name || 'Category'}</strong>
                </span>
              </span>
            </div>

            {selectedCategory ? (
              <>
                <form onSubmit={handleCreateSubCategory} className="flex items-center space-x-2">
                  <input
                    type="text"
                    value={newSubName}
                    onChange={(e) => setNewSubName(e.target.value)}
                    placeholder={`Add sub-category to ${selectedCategory.name}...`}
                    className="flex-1 px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <button
                    type="submit"
                    disabled={busy || !newSubName.trim()}
                    className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold rounded-lg flex items-center space-x-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </form>

                <div className="space-y-1.5 overflow-y-auto max-h-[340px] pr-1">
                  {selectedCategory.subCategories.length === 0 ? (
                    <div className="p-6 text-center bg-white rounded-xl border border-dashed border-slate-300 text-xs text-slate-500">
                      No sub-categories yet under <strong>{selectedCategory.name}</strong>. Add one above (e.g., Used Car Dealers, Hospitals, Schools).
                    </div>
                  ) : (
                    selectedCategory.subCategories.map((sub) => {
                      const isEditing = editingSubName === sub;
                      const subCount = getSubCategoryCount(selectedCategory.name, sub);

                      return (
                        <div
                          key={sub}
                          className="rounded-xl border border-slate-200 bg-white p-2.5 flex items-center justify-between gap-2"
                        >
                          {isEditing ? (
                            <div className="flex-1 flex items-center space-x-1.5">
                              <input
                                type="text"
                                value={editingSubValue}
                                onChange={(e) => setEditingSubValue(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSaveRenameSub(sub);
                                  if (e.key === 'Escape') setEditingSubName(null);
                                }}
                                autoFocus
                                className="flex-1 px-2 py-1 border border-indigo-400 rounded-md text-xs font-bold focus:outline-none"
                              />
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleSaveRenameSub(sub)}
                                className="p-1 bg-emerald-600 text-white rounded-md hover:bg-emerald-700 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingSubName(null)}
                                className="p-1 bg-slate-200 text-slate-600 rounded-md hover:bg-slate-300 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <>
                              <div className="min-w-0">
                                <span className="text-xs font-bold text-slate-800 block truncate">{sub}</span>
                                <span className="text-[10px] text-slate-500">{subCount} contacts</span>
                              </div>
                              <div className="flex items-center space-x-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingSubName(sub);
                                    setEditingSubValue(sub);
                                  }}
                                  title="Rename sub-category"
                                  className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={async () => {
                                    setBusy(true);
                                    try {
                                      await onRemoveSubCategory(selectedCategory, sub);
                                      setStatusMsg(`Removed sub-category "${sub}" from ${selectedCategory.name}.`);
                                    } finally {
                                      setBusy(false);
                                    }
                                  }}
                                  title="Remove sub-category"
                                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            ) : null}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <span className="text-[11px] text-slate-500">
            Changes sync immediately across your Contact Directory & Outreach Presets.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
