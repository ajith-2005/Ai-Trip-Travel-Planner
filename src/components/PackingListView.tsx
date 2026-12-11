import React, { useState } from 'react';
import { TripPlan, PackingCategory } from '../types';
import { CheckSquare, Square, Plus, Trash2, CheckCircle2, RotateCcw, Luggage } from 'lucide-react';

interface PackingListViewProps {
  trip: TripPlan;
  onUpdateTrip: (updated: TripPlan) => void;
}

export const PackingListView: React.FC<PackingListViewProps> = ({ trip, onUpdateTrip }) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [newItemText, setNewItemText] = useState('');
  const [targetCategory, setTargetCategory] = useState<string>(
    trip.packingCategories[0]?.name || 'Clothing & Footwear'
  );

  const totalItems = trip.packingCategories.reduce((acc, cat) => acc + cat.items.length, 0);
  const packedItems = trip.packingCategories.reduce(
    (acc, cat) => acc + cat.items.filter(i => i.packed).length,
    0
  );
  const progressPercent = totalItems > 0 ? Math.round((packedItems / totalItems) * 100) : 0;

  const toggleItemPacked = (catIndex: number, itemId: string) => {
    const updated = [...trip.packingCategories];
    updated[catIndex] = {
      ...updated[catIndex],
      items: updated[catIndex].items.map(item =>
        item.id === itemId ? { ...item, packed: !item.packed } : item
      )
    };
    onUpdateTrip({ ...trip, packingCategories: updated });
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemText.trim()) return;

    const updated = trip.packingCategories.map(cat => {
      if (cat.name === targetCategory) {
        return {
          ...cat,
          items: [
            ...cat.items,
            { id: `pack-cust-${Date.now()}`, text: newItemText.trim(), packed: false }
          ]
        };
      }
      return cat;
    });

    onUpdateTrip({ ...trip, packingCategories: updated });
    setNewItemText('');
  };

  const handleDeleteItem = (catIndex: number, itemId: string) => {
    const updated = [...trip.packingCategories];
    updated[catIndex] = {
      ...updated[catIndex],
      items: updated[catIndex].items.filter(i => i.id !== itemId)
    };
    onUpdateTrip({ ...trip, packingCategories: updated });
  };

  const handleResetPacking = () => {
    const updated = trip.packingCategories.map(cat => ({
      ...cat,
      items: cat.items.map(item => ({ ...item, packed: false }))
    }));
    onUpdateTrip({ ...trip, packingCategories: updated });
  };

  const handleCheckAll = () => {
    const updated = trip.packingCategories.map(cat => ({
      ...cat,
      items: cat.items.map(item => ({ ...item, packed: true }))
    }));
    onUpdateTrip({ ...trip, packingCategories: updated });
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center border border-sky-100">
              <Luggage className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-800">Smart Packing Checklist</h2>
              <p className="text-xs text-slate-500">
                Curated specifically for {trip.destination}&apos;s weather and planned activities
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCheckAll}
              className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 transition"
            >
              Check All
            </button>
            <button
              type="button"
              onClick={handleResetPacking}
              className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 transition flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3 text-slate-400" />
              Reset
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-5 pt-4 border-t border-slate-100">
          <div className="flex items-center justify-between text-xs font-medium text-slate-600 mb-2">
            <span data-testid="packing-count">
              {packedItems} of {totalItems} items packed
            </span>
            <span data-testid="packing-percent" className="font-bold text-sky-600">{progressPercent}% complete</span>
          </div>
          <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
            <div
              className="h-full bg-gradient-to-r from-sky-500 to-indigo-600 rounded-full transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            ></div>
          </div>
        </div>
      </div>

      {/* Add Custom Item Form */}
      <form onSubmit={handleAddItem} className="bg-slate-50/80 rounded-2xl p-4 border border-slate-200">
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={newItemText}
            onChange={(e) => setNewItemText(e.target.value)}
            placeholder="Add a custom packing item (e.g. Extra camera battery, prescription)"
            className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
          <select
            value={targetCategory}
            onChange={(e) => setTargetCategory(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-700"
          >
            {trip.packingCategories.map(cat => (
              <option key={cat.name} value={cat.name}>{cat.name}</option>
            ))}
          </select>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition shadow-2xs"
          >
            <Plus className="w-4 h-4" />
            <span>Add Item</span>
          </button>
        </div>
      </form>

      {/* Categories Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {trip.packingCategories.map((category, catIndex) => {
          const categoryPackedCount = category.items.filter(i => i.packed).length;
          return (
            <div
              key={category.name}
              className="bg-white rounded-2xl p-5 shadow-xs border border-slate-200 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
                  <h3 className="font-bold text-sm text-slate-800">{category.name}</h3>
                  <span className="text-2xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                    {categoryPackedCount} / {category.items.length}
                  </span>
                </div>

                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {category.items.length === 0 ? (
                    <p className="text-xs text-slate-400 italic py-2">No items in this category yet.</p>
                  ) : (
                    category.items.map(item => (
                      <div
                        key={item.id}
                        data-testid="packing-item-row"
                        className={`flex items-center justify-between p-2 rounded-xl transition ${
                          item.packed ? 'bg-slate-50 text-slate-400' : 'hover:bg-slate-50/80 text-slate-700'
                        }`}
                      >
                        <button
                          type="button"
                          data-testid="packing-item-toggle"
                          onClick={() => toggleItemPacked(catIndex, item.id)}
                          className="flex items-center gap-2.5 flex-1 text-left cursor-pointer"
                        >
                          {item.packed ? (
                            <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-400 shrink-0" />
                          )}
                          <span className={`text-xs sm:text-sm ${item.packed ? 'line-through' : ''}`}>
                            {item.text}
                          </span>
                        </button>

                        <button
                          type="button"
                          data-testid="packing-item-delete"
                          onClick={() => handleDeleteItem(catIndex, item.id)}
                          className="text-slate-400 hover:text-rose-500 p-1 transition cursor-pointer"
                          title="Delete item"
                          aria-label={`Delete ${item.text}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
