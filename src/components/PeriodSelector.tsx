import React, { useState } from 'react';
import {
  SelectedPeriod,
  MonthPeriodOption,
  PT_MONTH_NAMES,
  PT_SHORT_MONTH_NAMES,
  resolveTargetPeriod
} from '../lib/periodStats';
import { Calendar, Flame, ChevronDown, Check, Sparkles, Filter, X } from 'lucide-react';

interface PeriodSelectorProps {
  selectedPeriod: SelectedPeriod;
  onSelectPeriod: (period: SelectedPeriod) => void;
  availableMonths: MonthPeriodOption[];
  totalMatchesInPeriod?: number;
  compact?: boolean;
}

export const PeriodSelector: React.FC<PeriodSelectorProps> = ({
  selectedPeriod,
  onSelectPeriod,
  availableMonths,
  totalMatchesInPeriod,
  compact = false
}) => {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [customYear, setCustomYear] = useState<number>(new Date().getFullYear());
  const [customMonth, setCustomMonth] = useState<number>(new Date().getMonth() + 1);

  const resolved = resolveTargetPeriod(selectedPeriod);

  const now = new Date();
  const currentMonthNum = now.getMonth() + 1;
  const currentYearNum = now.getFullYear();

  const prevMonthDate = new Date(currentYearNum, now.getMonth() - 1, 1);
  const prevMonthNum = prevMonthDate.getMonth() + 1;
  const prevYearNum = prevMonthDate.getFullYear();

  const isCurrentMonthActive =
    selectedPeriod.mode === 'current_month' ||
    (selectedPeriod.mode === 'custom' &&
      selectedPeriod.year === currentYearNum &&
      selectedPeriod.month === currentMonthNum);

  const isPrevMonthActive =
    selectedPeriod.mode === 'prev_month' ||
    (selectedPeriod.mode === 'custom' &&
      selectedPeriod.year === prevYearNum &&
      selectedPeriod.month === prevMonthNum);

  const isAllActive = selectedPeriod.mode === 'all';

  const isCustomActive =
    selectedPeriod.mode === 'custom' && !isCurrentMonthActive && !isPrevMonthActive;

  const handleSelectCustom = (year: number, month: number) => {
    onSelectPeriod({
      mode: 'custom',
      year,
      month
    });
    setIsDropdownOpen(false);
  };

  return (
    <div className="relative flex flex-col gap-2">
      {/* Header / Pills bar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 p-2 rounded-2xl bg-stone-900/90 border border-white/10 shadow-sm ${
          compact ? 'text-xs' : 'text-xs'
        }`}
      >
        <div className="flex items-center gap-2 px-2 text-stone-300 font-bold">
          <Calendar className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="hidden sm:inline text-stone-400 font-medium">Período:</span>
        </div>

        {/* Action Pills */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {/* Tudo */}
          <button
            type="button"
            onClick={() => {
              onSelectPeriod({ mode: 'all' });
              setIsDropdownOpen(false);
            }}
            className={`px-3 py-1.5 rounded-xl font-black transition-all flex items-center gap-1.5 ${
              isAllActive
                ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 shadow-md shadow-amber-500/20'
                : 'bg-white/5 text-stone-300 hover:bg-white/10 hover:text-white border border-white/5'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Tudo (Geral)</span>
          </button>

          {/* Este Mês */}
          <button
            type="button"
            onClick={() => {
              onSelectPeriod({ mode: 'current_month' });
              setIsDropdownOpen(false);
            }}
            className={`px-3 py-1.5 rounded-xl font-black transition-all flex items-center gap-1.5 ${
              isCurrentMonthActive
                ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 shadow-md shadow-amber-500/20'
                : 'bg-white/5 text-stone-300 hover:bg-white/10 hover:text-white border border-white/5'
            }`}
          >
            <Flame
              className={`w-3.5 h-3.5 ${
                isCurrentMonthActive ? 'fill-stone-950 text-stone-950' : 'text-amber-400'
              }`}
            />
            <span>Este Mês</span>
            <span
              className={`text-[10px] px-1.5 py-0.2 rounded-md ${
                isCurrentMonthActive
                  ? 'bg-stone-950/20 text-stone-950'
                  : 'bg-white/10 text-stone-400'
              }`}
            >
              {PT_SHORT_MONTH_NAMES[currentMonthNum - 1]}/{String(currentYearNum).slice(-2)}
            </span>
          </button>

          {/* Mês Passado */}
          <button
            type="button"
            onClick={() => {
              onSelectPeriod({ mode: 'prev_month' });
              setIsDropdownOpen(false);
            }}
            className={`px-3 py-1.5 rounded-xl font-black transition-all hidden xs:flex items-center gap-1.5 ${
              isPrevMonthActive
                ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 shadow-md shadow-amber-500/20'
                : 'bg-white/5 text-stone-300 hover:bg-white/10 hover:text-white border border-white/5'
            }`}
          >
            <span>Mês Passado</span>
            <span
              className={`text-[10px] px-1.5 py-0.2 rounded-md ${
                isPrevMonthActive
                  ? 'bg-stone-950/20 text-stone-950'
                  : 'bg-white/10 text-stone-400'
              }`}
            >
              {PT_SHORT_MONTH_NAMES[prevMonthNum - 1]}/{String(prevYearNum).slice(-2)}
            </span>
          </button>

          {/* Custom Month Picker Dropdown Trigger */}
          <button
            type="button"
            onClick={() => setIsDropdownOpen((prev) => !prev)}
            className={`px-3 py-1.5 rounded-xl font-black transition-all flex items-center gap-1.5 ${
              isCustomActive
                ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 shadow-md shadow-amber-500/20'
                : 'bg-white/5 text-stone-300 hover:bg-white/10 hover:text-white border border-white/5'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>
              {isCustomActive ? resolved.shortLabel : 'Mês/Ano'}
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform ${
                isDropdownOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>
      </div>

      {/* Dropdown Menu for Selecting Specific Month/Year */}
      {isDropdownOpen && (
        <div className="absolute top-full left-0 right-0 sm:right-auto sm:w-96 mt-2 p-4 rounded-3xl bg-stone-950/95 border border-amber-500/30 backdrop-blur-xl shadow-2xl z-30 flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-150">
          <div className="flex items-center justify-between pb-2 border-b border-white/10">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-amber-400" />
              <span className="font-display font-black text-sm text-amber-300">
                Escolher Período
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsDropdownOpen(false)}
              className="p-1 rounded-lg text-stone-400 hover:text-white hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Months that have matches in database */}
          {availableMonths.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <span className="text-[10px] uppercase font-bold text-stone-400 tracking-wider">
                Meses com partidas registradas:
              </span>
              <div className="flex flex-col gap-1 max-h-40 overflow-y-auto pr-1">
                {availableMonths.map((mOpt) => {
                  const isMatchActive =
                    !isAllActive &&
                    selectedPeriod.year === mOpt.year &&
                    selectedPeriod.month === mOpt.month;

                  return (
                    <button
                      key={mOpt.key}
                      type="button"
                      onClick={() => handleSelectCustom(mOpt.year, mOpt.month)}
                      className={`w-full px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between transition-colors ${
                        isMatchActive
                          ? 'bg-amber-400 text-stone-950 font-black'
                          : 'bg-white/5 text-stone-200 hover:bg-white/10'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        {isMatchActive && <Check className="w-3.5 h-3.5" />}
                        {mOpt.label}
                      </span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full ${
                          isMatchActive
                            ? 'bg-stone-950/20 text-stone-950'
                            : 'bg-white/10 text-stone-400'
                        }`}
                      >
                        {mOpt.matchCount} {mOpt.matchCount === 1 ? 'partida' : 'partidas'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Manual Month / Year Selector Form */}
          <div className="flex flex-col gap-2 pt-2 border-t border-white/10">
            <span className="text-[10px] uppercase font-bold text-stone-400 tracking-wider">
              Ou selecione qualquer Mês e Ano:
            </span>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={customMonth}
                onChange={(e) => setCustomMonth(Number(e.target.value))}
                className="px-3 py-2 rounded-xl bg-stone-900 border border-white/15 text-xs text-stone-200 font-bold focus:outline-none focus:border-amber-400"
              >
                {PT_MONTH_NAMES.map((name, idx) => (
                  <option key={name} value={idx + 1}>
                    {name}
                  </option>
                ))}
              </select>

              <select
                value={customYear}
                onChange={(e) => setCustomYear(Number(e.target.value))}
                className="px-3 py-2 rounded-xl bg-stone-900 border border-white/15 text-xs text-stone-200 font-bold focus:outline-none focus:border-amber-400"
              >
                {[
                  currentYearNum + 1,
                  currentYearNum,
                  currentYearNum - 1,
                  currentYearNum - 2,
                  currentYearNum - 3
                ].map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => handleSelectCustom(customYear, customMonth)}
              className="mt-1 w-full py-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 font-black text-xs hover:brightness-110 shadow-md shadow-amber-500/20"
            >
              Filtrar por este período
            </button>
          </div>
        </div>
      )}

      {/* Informative Sub-banner showing active period details */}
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs">
          <div className="flex items-center gap-1.5 text-stone-300">
            <span className="text-stone-400 font-medium">Exibindo:</span>
            <strong className="text-amber-300 font-black">{resolved.label}</strong>
            {totalMatchesInPeriod !== undefined && (
              <span className="text-stone-400 text-[11px]">
                ({totalMatchesInPeriod} {totalMatchesInPeriod === 1 ? 'partida' : 'partidas'})
              </span>
            )}
          </div>

          {!resolved.isAll && (
            <div className="flex items-center gap-1 text-[11px] text-amber-400 font-bold">
              <Flame className="w-3.5 h-3.5 fill-amber-400" />
              <span>Medindo o momento / melhor fase</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
