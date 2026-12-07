import { Fragment, useMemo, useState } from 'react';
import { Check, CheckCircle2, ExternalLink, RotateCcw, Search, StickyNote, Table2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useDsa } from '../context/DsaContext';
import { formatShortDate } from '../lib/date';
import { getQuestionPath } from '../lib/hierarchy';
import type { Difficulty } from '../types/dsa';
import { NotesEditor } from './NotesEditor';

const DIFFICULTY_STYLES: Record<Difficulty, string> = {
  Easy: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25',
  Medium: 'bg-amber-500/10 text-amber-400 border-amber-500/25',
  Hard: 'bg-rose-500/10 text-rose-400 border-rose-500/25',
};

export function SheetTab() {
  const { data, toggleMastered, updateQuestionNotes, deleteQuestion } = useDsa();
  const [expandedNotesId, setExpandedNotesId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Combined Chained Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [topicFilter, setTopicFilter] = useState<string>('ALL');
  const [patternFilter, setPatternFilter] = useState<string>('ALL');
  const [subPatternFilter, setSubPatternFilter] = useState<string>('ALL');
  const [difficultyFilter, setDifficultyFilter] = useState<'All' | Difficulty>('All');
  const [masteredOnly, setMasteredOnly] = useState(false);

  const stats = useMemo(() => {
    const total = data.questions.length;
    const mastered = data.questions.filter((q) => q.comfort_level === 'mastered').length;
    return { total, mastered, remaining: total - mastered };
  }, [data.questions]);

  // Chained options for Filters
  const filterPatternOptions = useMemo(
    () =>
      topicFilter === 'ALL'
        ? data.patterns
        : data.patterns.filter((p) => p.topic_id === topicFilter),
    [data.patterns, topicFilter],
  );

  const filterSubPatternOptions = useMemo(
    () =>
      patternFilter !== 'ALL'
        ? data.subPatterns.filter((sp) => sp.pattern_id === patternFilter)
        : topicFilter !== 'ALL'
          ? data.subPatterns.filter((sp) =>
              filterPatternOptions.some((p) => p.id === sp.pattern_id),
            )
          : data.subPatterns,
    [data.subPatterns, filterPatternOptions, patternFilter, topicFilter],
  );

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    topicFilter !== 'ALL' ||
    patternFilter !== 'ALL' ||
    subPatternFilter !== 'ALL' ||
    difficultyFilter !== 'All' ||
    masteredOnly;

  const resetFilters = () => {
    setSearchQuery('');
    setTopicFilter('ALL');
    setPatternFilter('ALL');
    setSubPatternFilter('ALL');
    setDifficultyFilter('All');
    setMasteredOnly(false);
  };

  const filteredRows = useMemo(() => {
    const qLower = searchQuery.trim().toLowerCase();
    return data.questions
      .map((q) => ({ q, path: getQuestionPath(data, q) }))
      .filter(({ q, path }) => {
        if (topicFilter !== 'ALL' && path.topicId !== topicFilter) return false;
        if (patternFilter !== 'ALL' && path.patternId !== patternFilter) return false;
        if (subPatternFilter !== 'ALL' && path.subPatternId !== subPatternFilter) return false;
        if (difficultyFilter !== 'All' && q.difficulty !== difficultyFilter) return false;
        if (masteredOnly && q.comfort_level !== 'mastered') return false;
        if (
          qLower &&
          !q.title.toLowerCase().includes(qLower) &&
          !String(q.leetcode_no).includes(qLower) &&
          !path.label.toLowerCase().includes(qLower)
        ) {
          return false;
        }
        return true;
      });
  }, [
    data,
    difficultyFilter,
    masteredOnly,
    patternFilter,
    searchQuery,
    subPatternFilter,
    topicFilter,
  ]);

  const handleToggle = async (id: string, wasMastered: boolean) => {
    await toggleMastered(id);
    toast.success(wasMastered ? 'Removed Mastered status' : 'Marked as Mastered');
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-5 space-y-4">
      {/* Top Stats Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-100 flex items-center gap-2">
            <Table2 className="h-5 w-5 text-indigo-400" />
            Target DSA Sheet
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Synced with your Tracker. Mastered questions highlight green.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="bg-[#111114] border border-zinc-800 rounded-xl px-4 py-2.5">
            <span className="block text-[10px] uppercase tracking-wider text-zinc-500">
              Total Target
            </span>
            <span className="text-lg font-mono font-semibold text-zinc-100">{stats.total}</span>
          </div>
          <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-4 py-2.5">
            <span className="block text-[10px] uppercase tracking-wider text-emerald-300/80">
              Mastered
            </span>
            <span className="text-lg font-mono font-semibold text-emerald-400">
              {stats.mastered}
            </span>
          </div>
          <div className="bg-[#111114] border border-zinc-800 rounded-xl px-4 py-2.5">
            <span className="block text-[10px] uppercase tracking-wider text-zinc-500">
              Remaining
            </span>
            <span className="text-lg font-mono font-semibold text-zinc-200">{stats.remaining}</span>
          </div>
        </div>
      </div>

      {/* Combined Chained Filters */}
      <div className="bg-[#111114] border border-zinc-800 rounded-xl p-3.5 space-y-3">
        <div className="relative">
          <Search className="h-3.5 w-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search #, title, or path..."
            className="w-full rounded-lg bg-zinc-950 border border-zinc-800 pl-8 pr-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <select
            value={topicFilter}
            onChange={(e) => {
              setTopicFilter(e.target.value);
              setPatternFilter('ALL');
              setSubPatternFilter('ALL');
            }}
            aria-label="Filter by Topic"
            className="rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-indigo-500"
          >
            <option value="ALL">All Topics</option>
            {data.topics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          <select
            value={patternFilter}
            onChange={(e) => {
              setPatternFilter(e.target.value);
              setSubPatternFilter('ALL');
            }}
            aria-label="Filter by Pattern"
            className="rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-indigo-500"
          >
            <option value="ALL">All Patterns</option>
            {filterPatternOptions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={subPatternFilter}
            onChange={(e) => setSubPatternFilter(e.target.value)}
            aria-label="Filter by Sub-Pattern"
            className="rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-indigo-500"
          >
            <option value="ALL">All Sub-Patterns</option>
            {filterSubPatternOptions.map((sp) => (
              <option key={sp.id} value={sp.id}>
                {sp.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <div className="flex flex-wrap items-center gap-3">
            {/* Difficulty Pills */}
            <div className="flex items-center gap-1">
              {(['All', 'Easy', 'Medium', 'Hard'] as const).map((diff) => (
                <button
                  key={diff}
                  type="button"
                  onClick={() => setDifficultyFilter(diff)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
                    difficultyFilter === diff
                      ? 'bg-zinc-800 border-zinc-700 text-zinc-100'
                      : 'bg-transparent border-zinc-800/70 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {diff}
                </button>
              ))}
            </div>

            <div className="h-4 w-px bg-zinc-800 hidden sm:block" />

            {/* Mastered Filter Toggle Pill */}
            <button
              type="button"
              onClick={() => setMasteredOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
                masteredOnly
                  ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                  : 'bg-transparent border-zinc-800/70 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Mastered
            </button>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-xs text-zinc-300 transition cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Live Filtered Count */}
      <div className="flex items-center justify-between px-1">
        <span className="text-xs font-mono text-zinc-400">
          Showing <span className="text-zinc-100 font-semibold">{filteredRows.length}</span> of{' '}
          <span className="text-zinc-100 font-semibold">{data.questions.length}</span> questions
        </span>
      </div>

      {/* Mobile Card List (< md) */}
      <div className="md:hidden space-y-3">
        {filteredRows.length === 0 ? (
          <div className="bg-[#111114] border border-zinc-800 rounded-2xl py-10 text-center text-xs text-zinc-500">
            No matching questions found.
          </div>
        ) : (
          filteredRows.map(({ q, path }) => {
            const isMastered = q.comfort_level === 'mastered';
            const hasNotes = q.notes.trim().length > 0;
            const isNotesOpen = expandedNotesId === q.id;
            return (
              <div
                key={q.id}
                className={`rounded-xl border p-3.5 space-y-3 transition ${
                  isMastered
                    ? 'bg-emerald-500/12 border-emerald-500/45'
                    : 'bg-[#09090b] border-zinc-800'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[11px] text-zinc-400">
                        #{String(q.leetcode_no).padStart(4, '0')}
                      </span>
                      <span
                        className={`text-[10px] font-medium px-2 py-0.5 rounded-md border ${DIFFICULTY_STYLES[q.difficulty]}`}
                      >
                        {q.difficulty}
                      </span>
                      <span className="font-mono text-[11px] text-zinc-400">
                        {isMastered ? (
                          <span className="text-emerald-400">Mastered</span>
                        ) : (
                          formatShortDate(q.next_revision_date)
                        )}
                      </span>
                    </div>
                    <a
                      href={q.leetcode_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`text-sm font-medium inline-flex items-center gap-1.5 ${
                        isMastered ? 'text-emerald-200' : 'text-zinc-100'
                      }`}
                    >
                      <span>{q.title}</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-60" />
                    </a>
                    <p className="text-[11px] text-zinc-400 truncate">
                      {path.label || 'Unassigned'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-800/70">
                  <button
                    type="button"
                    onClick={() => handleToggle(q.id, isMastered)}
                    className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                      isMastered
                        ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                        : 'bg-zinc-900 border-zinc-700 text-zinc-300'
                    }`}
                  >
                    {isMastered ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                        <span>Mastered</span>
                      </>
                    ) : (
                      <>
                        <Check className="h-3.5 w-3.5 opacity-40" />
                        <span>Pending</span>
                      </>
                    )}
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setExpandedNotesId(isNotesOpen ? null : q.id)}
                      aria-label="Toggle notes"
                      className={`relative min-h-[38px] px-2.5 rounded-lg border inline-flex items-center justify-center cursor-pointer ${
                        hasNotes
                          ? 'border-amber-500/35 bg-amber-500/10 text-amber-300'
                          : 'border-zinc-800 bg-zinc-900/60 text-zinc-400'
                      }`}
                    >
                      <StickyNote className="h-3.5 w-3.5" />
                      {hasNotes && (
                        <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-amber-400 ring-2 ring-[#09090b]" />
                      )}
                    </button>

                    {confirmDeleteId === q.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteQuestion(q.id);
                            setConfirmDeleteId(null);
                            toast.success('Question deleted');
                          }}
                          className="min-h-[38px] px-2.5 rounded-lg bg-rose-600 text-xs font-medium text-white cursor-pointer"
                        >
                          Confirm?
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[38px] px-2 rounded-lg border border-zinc-800 text-xs text-zinc-400 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(q.id)}
                        aria-label="Delete question"
                        className="min-h-[38px] px-2.5 rounded-lg border border-zinc-800 bg-zinc-900/60 text-zinc-400 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {isNotesOpen && (
                  <div className="pt-2 border-t border-zinc-800/70">
                    <NotesEditor
                      initialNotes={q.notes}
                      onSave={(notes) => updateQuestionNotes(q.id, notes)}
                    />
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Target Checklist Table (md+) */}
      <div className="hidden md:block bg-[#111114] border border-zinc-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-500 bg-zinc-950/60">
                <th className="py-3 px-4 w-32">MASTERED</th>
                <th className="py-3 px-3 w-20">#No</th>
                <th className="py-3 px-4">Problem</th>
                <th className="py-3 px-4">Path</th>
                <th className="py-3 px-3 w-24">Difficulty</th>
                <th className="py-3 px-4 w-32">Next Revision</th>
                <th className="py-3 px-4 w-36 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-zinc-500">
                    No matching questions found.
                  </td>
                </tr>
              ) : (
                filteredRows.map(({ q, path }) => {
                  const isMastered = q.comfort_level === 'mastered';
                  const hasNotes = q.notes.trim().length > 0;
                  const isNotesOpen = expandedNotesId === q.id;
                  return (
                    <Fragment key={q.id}>
                      <tr
                        className={`transition-colors border-l-2 ${
                          isMastered
                            ? 'bg-emerald-500/12 border-l-emerald-500 hover:bg-emerald-500/18'
                            : 'bg-[#09090b] border-l-transparent hover:bg-zinc-900/60'
                        }`}
                      >
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => handleToggle(q.id, isMastered)}
                            aria-label={isMastered ? 'Unmark Mastered' : 'Mark Mastered'}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
                              isMastered
                                ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                                : 'bg-zinc-900 border-zinc-700 text-zinc-400 hover:text-zinc-200'
                            }`}
                          >
                            {isMastered ? (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                                <span>Mastered</span>
                              </>
                            ) : (
                              <>
                                <Check className="h-3.5 w-3.5 opacity-40" />
                                <span>Pending</span>
                              </>
                            )}
                          </button>
                        </td>
                        <td className="py-3 px-3 font-mono text-xs text-zinc-400">
                          #{String(q.leetcode_no).padStart(4, '0')}
                        </td>
                        <td className="py-3 px-4">
                          <a
                            href={q.leetcode_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`text-sm font-medium inline-flex items-center gap-1.5 transition ${
                              isMastered
                                ? 'text-emerald-200 hover:text-emerald-100'
                                : 'text-zinc-100 hover:text-indigo-400'
                            }`}
                          >
                            <span>{q.title}</span>
                            <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-60" />
                          </a>
                        </td>
                        <td className="py-3 px-4 text-xs text-zinc-400">
                          {path.label || <span className="text-zinc-600">Unassigned</span>}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${DIFFICULTY_STYLES[q.difficulty]}`}
                          >
                            {q.difficulty}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono text-xs">
                          {isMastered ? (
                            <span className="text-emerald-400">Mastered</span>
                          ) : (
                            <span className="text-zinc-400">
                              {formatShortDate(q.next_revision_date)}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setExpandedNotesId(isNotesOpen ? null : q.id)}
                              aria-label="Toggle notes"
                              title={hasNotes ? 'View/Edit saved note' : 'Add note'}
                              className={`relative inline-flex items-center justify-center p-1.5 rounded-lg border transition cursor-pointer ${
                                hasNotes
                                  ? 'border-amber-500/35 bg-amber-500/10 text-amber-300 hover:border-amber-400/50'
                                  : isNotesOpen
                                    ? 'border-zinc-700 bg-zinc-800 text-zinc-200'
                                    : 'border-zinc-800 bg-zinc-900/60 text-zinc-400 hover:text-zinc-200'
                              }`}
                            >
                              <StickyNote className="h-3.5 w-3.5" />
                              {hasNotes && (
                                <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-amber-400 ring-2 ring-[#09090b]" />
                              )}
                            </button>

                            {confirmDeleteId === q.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await deleteQuestion(q.id);
                                    setConfirmDeleteId(null);
                                    toast.success('Question deleted');
                                  }}
                                  className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-[11px] font-medium text-white transition cursor-pointer"
                                >
                                  Confirm?
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-1.5 py-1 rounded-lg border border-zinc-800 text-[11px] text-zinc-400 hover:text-zinc-200 transition cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(q.id)}
                                aria-label="Delete question"
                                title="Delete question"
                                className="p-1.5 rounded-lg border border-zinc-800 bg-zinc-900/60 text-zinc-500 hover:text-rose-400 hover:border-rose-500/30 transition cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                      {isNotesOpen && (
                        <tr className="bg-zinc-950/90">
                          <td colSpan={7} className="px-4 py-3 border-t border-zinc-800/70">
                            <NotesEditor
                              initialNotes={q.notes}
                              onSave={(notes) => updateQuestionNotes(q.id, notes)}
                            />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
