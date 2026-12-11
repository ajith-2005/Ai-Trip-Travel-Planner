import React, { useEffect, useState } from 'react';
import { TripPlan, ExpenseItem } from '../types';
import { Plus, Trash2, PieChart, CreditCard, Wallet, TrendingUp, Calendar } from 'lucide-react';
import { getDayCostBreakdown } from '../utils/pricing';

interface BudgetViewProps {
  trip: TripPlan;
  onUpdateTrip: (updated: TripPlan) => void;
}

const PRESET_EXPENSE_AMOUNTS = [100, 250, 500, 1000, 2500, 5000];

export const BudgetView: React.FC<BudgetViewProps> = ({ trip, onUpdateTrip }) => {
  const [expenseTitle, setExpenseTitle] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseCategory, setExpenseCategory] = useState('Dining');
  const [expenseDate, setExpenseDate] = useState(
    trip.startDate || new Date().toISOString().split('T')[0]
  );

  // Sync default expense date when switching trips
  useEffect(() => {
    setExpenseDate(trip.startDate || new Date().toISOString().split('T')[0]);
  }, [trip.id, trip.startDate]);

  const budget = trip.budgetBreakdown;
  const accommodation = budget?.accommodation || 0;
  const foodAndDining = budget?.foodAndDining || 0;
  const activitiesAndPasses = budget?.activitiesAndPasses || 0;
  const transportation = budget?.transportation || 0;
  const bufferAndGifts = budget?.bufferAndGifts || 0;

  const categorySum =
    accommodation + foodAndDining + activitiesAndPasses + transportation + bufferAndGifts;
  const totalPlanned = categorySum > 0 ? categorySum : budget?.estimatedTotal || 0;
  const daysCount = Math.max(trip.days?.length || trip.daysCount || 1, 1);
  const perDayAvg = Math.round(totalPlanned / daysCount);

  const totalSpent = (trip.expenses || []).reduce((acc, exp) => acc + Number(exp.amount || 0), 0);
  const remaining = totalPlanned - totalSpent;
  const symbol = '₹';

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = parseFloat(expenseAmount);
    if (!expenseTitle.trim() || isNaN(amountNum) || amountNum <= 0) return;

    const newExpense: ExpenseItem = {
      id: `exp-${Date.now()}`,
      title: expenseTitle.trim(),
      amount: amountNum,
      category: expenseCategory,
      date: expenseDate,
    };

    const updatedExpenses = [newExpense, ...(trip.expenses || [])];
    onUpdateTrip({ ...trip, expenses: updatedExpenses });

    setExpenseTitle('');
    setExpenseAmount('');
  };

  const handleQuickAdd = (presetAmount: number) => {
    setExpenseAmount(presetAmount.toString());
  };

  const handleDeleteExpense = (id: string) => {
    const updated = (trip.expenses || []).filter((e) => e.id !== id);
    onUpdateTrip({ ...trip, expenses: updated });
  };

  const budgetCategories = [
    { name: 'Accommodation (Hotels / Stays)', planned: accommodation, color: 'bg-indigo-500' },
    { name: 'Food & Local Dining', planned: foodAndDining, color: 'bg-amber-500' },
    { name: 'Activities & Monument Passes', planned: activitiesAndPasses, color: 'bg-sky-500' },
    { name: 'Transportation (Cabs / Metro / Autos)', planned: transportation, color: 'bg-emerald-500' },
    { name: 'Buffer, Shopping & Souvenirs', planned: bufferAndGifts, color: 'bg-purple-500' },
  ];

  return (
    <div className="space-y-6">
      {/* Top Stats Cards in Indian Rupees (₹) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" data-testid="budget-kpi-grid">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs" data-testid="kpi-planned-total">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider">
            <span>Planned Total</span>
            <Wallet className="w-4 h-4 text-sky-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">
            {symbol}{totalPlanned.toLocaleString('en-IN')}
          </div>
          <p className="text-2xs text-slate-400 mt-1">
            {daysCount} days • {trip.budgetLevel} • {trip.partySize}
          </p>
        </div>

        <div className="bg-sky-50/60 rounded-2xl p-5 border border-sky-200 shadow-xs" data-testid="kpi-cost-per-day">
          <div className="flex items-center justify-between text-sky-800 text-xs font-semibold uppercase tracking-wider">
            <span>Cost Per Day</span>
            <Calendar className="w-4 h-4 text-sky-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-sky-950">
            {symbol}{perDayAvg.toLocaleString('en-IN')}
            <span className="text-xs font-semibold text-sky-700"> / day</span>
          </div>
          <p className="text-2xs text-sky-700/80 mt-1">
            Stay + food + local transit + sightseeing
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs" data-testid="kpi-actual-spend">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider">
            <span>Actual Logged Spend</span>
            <TrendingUp className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">
            {symbol}{totalSpent.toLocaleString('en-IN')}
          </div>
          <p className="text-2xs text-slate-400 mt-1">
            Across {(trip.expenses || []).length} recorded expenses
          </p>
        </div>

        <div
          data-testid="kpi-remaining-balance"
          className={`rounded-2xl p-5 border shadow-xs ${
            remaining >= 0 ? 'bg-emerald-50/50 border-emerald-200' : 'bg-rose-50/50 border-rose-200'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider">
            <span className={remaining >= 0 ? 'text-emerald-800' : 'text-rose-800'}>
              {remaining >= 0 ? 'Remaining Balance' : 'Budget Exceeded'}
            </span>
            <span className={`text-base font-bold ${remaining >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
              ₹
            </span>
          </div>
          <div className={`mt-2 text-2xl font-extrabold ${remaining >= 0 ? 'text-emerald-900' : 'text-rose-900'}`}>
            {symbol}{Math.abs(remaining).toLocaleString('en-IN')}
          </div>
          <p className="text-2xs text-slate-500 mt-1">
            {remaining >= 0 ? 'Within planned allocation' : 'Review extra purchases'}
          </p>
        </div>
      </div>

      {/* Day-by-Day Money Breakdown */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 mb-4">
          <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-sky-600" />
            Day-by-Day Estimated Spend (₹ INR)
          </h3>
          <span className="text-xs font-semibold text-slate-500">
            Average: {symbol}{perDayAvg.toLocaleString('en-IN')} / day
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {trip.days.map((day) => {
            const dCost = getDayCostBreakdown(trip, day);
            return (
              <div
                key={day.dayNumber}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-sky-700 bg-sky-100 px-2 py-0.5 rounded-md">
                    Day {day.dayNumber}
                  </span>
                  <span className="text-sm font-extrabold text-slate-900">
                    {symbol}{dCost.totalDayCost.toLocaleString('en-IN')}
                  </span>
                </div>
                <p className="text-xs text-slate-600 truncate font-medium">{day.theme}</p>
                <div className="pt-1.5 border-t border-slate-200/70 space-y-1 text-2xs text-slate-500">
                  <div className="flex justify-between">
                    <span>Activities ({day.activities.length} stops)</span>
                    <span className="font-semibold text-slate-700">
                      {symbol}{dCost.activitiesCost.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Hotel / Stay share</span>
                    <span className="font-semibold text-slate-700">
                      {symbol}{dCost.accommodationPerDay.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Meals, local transit & buffer</span>
                    <span className="font-semibold text-slate-700">
                      {symbol}{dCost.foodAndLocalPerDay.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Currency & Local UPI Advice Callout */}
      {trip.currencyTips && (
        <div className="bg-gradient-to-r from-sky-50 to-indigo-50 border border-sky-200 rounded-2xl p-4 flex items-start gap-3 text-xs sm:text-sm text-sky-950">
          <CreditCard className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
          <div>
            <strong className="font-semibold block mb-0.5">UPI & Payment Advice for {trip.destination}:</strong>
            <p className="leading-relaxed text-slate-700">{trip.currencyTips}</p>
          </div>
        </div>
      )}

      {/* Planned Breakdown vs Logged Expenses Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Planned Category Breakdown */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
            <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
              <PieChart className="w-4 h-4 text-sky-600" />
              Planned Allocations in Indian Rupees (₹)
            </h3>
            <span className="text-xs font-semibold text-slate-500">
              Total: {symbol}{totalPlanned.toLocaleString('en-IN')}
            </span>
          </div>

          <div className="space-y-4">
            {budgetCategories.map((cat) => {
              const pct = totalPlanned > 0 ? Math.round((cat.planned / totalPlanned) * 100) : 0;
              const perDayCat = Math.round(cat.planned / daysCount);
              return (
                <div key={cat.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                    <span className="font-semibold">{cat.name}</span>
                    <span className="font-bold text-slate-900">
                      {symbol}{cat.planned.toLocaleString('en-IN')}{' '}
                      <span className="text-2xs font-normal text-slate-500">
                        ({symbol}{perDayCat.toLocaleString('en-IN')}/day • {pct}%)
                      </span>
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${cat.color} rounded-full transition-all duration-500`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    ></div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Add & Track Actual Expenses */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="font-bold text-sm text-slate-800 pb-3 border-b border-slate-100 mb-3 flex items-center gap-2">
              <span className="text-emerald-600 font-bold text-base">₹</span>
              Log Real-Time Expense
            </h3>

            <form onSubmit={handleAddExpense} className="space-y-3 mb-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={expenseTitle}
                  onChange={(e) => setExpenseTitle(e.target.value)}
                  placeholder="Expense description (e.g. Masala Dosa, Auto fare, Pass)"
                  className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <div className="relative">
                  <span className="absolute left-3 top-2 text-xs font-bold text-slate-400">₹</span>
                  <input
                    type="number"
                    step="1"
                    min="1"
                    required
                    value={expenseAmount}
                    onChange={(e) => setExpenseAmount(e.target.value)}
                    placeholder="Amount in ₹"
                    className="w-full pl-7 pr-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>

              {/* Quick Preset Buttons */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-2xs text-slate-400 font-semibold uppercase">Quick Pick:</span>
                {PRESET_EXPENSE_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => handleQuickAdd(amt)}
                    className="text-2xs px-2 py-0.5 rounded-md bg-slate-100 hover:bg-sky-100 hover:text-sky-800 text-slate-600 font-medium transition cursor-pointer"
                  >
                    ₹{amt}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={expenseCategory}
                  onChange={(e) => setExpenseCategory(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 bg-white"
                >
                  <option value="Accommodation">Accommodation</option>
                  <option value="Dining">Dining & Food</option>
                  <option value="Activities">Activities & Passes</option>
                  <option value="Transportation">Transportation & Autos</option>
                  <option value="Shopping & Misc">Shopping & Souvenirs</option>
                </select>

                <input
                  type="date"
                  value={expenseDate}
                  onChange={(e) => setExpenseDate(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-700"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                Add to Expense Log (₹)
              </button>
            </form>

            {/* Expenses List */}
            <div className="border-t border-slate-100 pt-3">
              <h4 className="text-2xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Logged Trip Expenses
              </h4>
              <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
                {(trip.expenses || []).length === 0 ? (
                  <p className="text-xs text-slate-400 italic py-2">No expenses logged yet.</p>
                ) : (
                  trip.expenses.map((exp) => (
                    <div
                      key={exp.id}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-slate-800">{exp.title}</div>
                        <div className="text-2xs text-slate-400">
                          {exp.category} • {exp.date}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">
                          {symbol}{Number(exp.amount).toLocaleString('en-IN')}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteExpense(exp.id)}
                          className="text-slate-400 hover:text-rose-500 p-1 cursor-pointer transition"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
