import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  CheckSquare,
  ExternalLink,
  Eye,
  EyeOff,
  Info,
  Pause,
  Play,
  RotateCcw,
  Square,
  StickyNote,
  Trophy,
} from 'lucide-react';
import { toast } from 'sonner';
import { useDsa } from '../context/DsaContext';
import { generateContestQuestions, summarizeContestMix } from '../lib/contestGenerator';
import { formatShortDate, formatTimer } from '../lib/date';
import { getQuestionPath } from '../lib/hierarchy';
import { useLocalClock } from '../utils/dateUtils';
import type { Question } from '../types/dsa';

const CONTEST_DURATION_SECONDS = 60 * 60;

export function SundayContestTab() {
  const { data, createContest, toggleContestQuestion, completeContest } = useDsa();
  const { isSundayNow: sundayToday, daysUntilSunday } = useLocalClock();

  const [questionCount, setQuestionCount] = useState<number>(4);
  const [secondsLeft, setSecondsLeft] = useState<number>(CONTEST_DURATION_SECONDS);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [peekedNoteIds, setPeekedNoteIds] = useState<Record<string, boolean>>({});
  const [lastBackfilled, setLastBackfilled] = useState<boolean>(false);
  const [activeContestId, setActiveContestId] = useState<string | null>(() => {
    const inProg = data.contests.find((c) => c.status === 'active');
    return inProg?.id ?? null;
  });

  const activeContest = useMemo(
    () => data.contests.find((c) => c.id === activeContestId) ?? null,
    [activeContestId, data.contests],
  );

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          toast.info('Contest timer finished!');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const contestQuestions = useMemo(() => {
    if (!activeContest) return [];
    return activeContest.question_ids
      .map((qid) => data.questions.find((q) => q.id === qid))
      .filter((q): q is Question => Boolean(q));
  }, [activeContest, data.questions]);

  const mixSummary = useMemo(
    () => summarizeContestMix(contestQuestions, lastBackfilled),
    [contestQuestions, lastBackfilled],
  );

  const handleStartContest = async () => {
    if (data.questions.length === 0) {
      toast.error('No questions available yet. Add some questions in the Tracker first!');
      return;
    }

    const generated = generateContestQuestions(data.questions, questionCount);
    const pickedIds = generated.questions.map((q) => q.id);

    const created = await createContest(pickedIds);
    if (created) {
      setActiveContestId(created.id);
      setSecondsLeft(CONTEST_DURATION_SECONDS);
      setTimerRunning(true);
      setRevealedIds({});
      setLastBackfilled(generated.summary.backfilled);
      toast.success(`Contest started with ${pickedIds.length} problems!`);
    }
  };

  const handleFinishContest = async () => {
    if (!activeContest) return;
    setTimerRunning(false);
    await completeContest(activeContest.id);
    toast.success('Contest summary saved!');
  };

  const completedCount = activeContest ? activeContest.completed_ids.length : 0;
  const totalCount = contestQuestions.length;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-6 py-6 space-y-6">
      {/* Header Banner */}
      <div
        className={`rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          sundayToday
            ? 'bg-gradient-to-r from-amber-500/15 via-[#111114] to-indigo-500/10 border-amber-500/40'
            : 'bg-[#111114] border-zinc-800'
        }`}
      >
        <div>
          <div className="flex items-center gap-2">
            <Trophy className={`h-5 w-5 ${sundayToday ? 'text-amber-400' : 'text-indigo-400'}`} />
            <h1 className="text-xl font-semibold tracking-tight text-zinc-100">Sunday Contest</h1>
            {sundayToday ? (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-[0_0_12px_rgba(245,158,11,0.35)] animate-pulse">
                Sunday Contest Live
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono text-zinc-300 bg-zinc-900 border border-zinc-800">
                Next Sunday in {daysUntilSunday} {daysUntilSunday === 1 ? 'day' : 'days'}
              </span>
            )}
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            60-minute blind contest with a balanced Easy/Med/Hard &amp; Mastered/Normal mix. Patterns stay hidden until revealed.
          </p>
        </div>

        {!activeContest || activeContest.status === 'completed' ? (
          <div className="flex items-center gap-2 shrink-0">
            <select
              value={questionCount}
              onChange={(e) => setQuestionCount(Number(e.target.value))}
              aria-label="Number of contest questions"
              className="rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs font-mono text-zinc-200"
            >
              <option value={3}>3 Questions</option>
              <option value={4}>4 Questions</option>
              <option value={5}>5 Questions</option>
            </select>
            <button
              type="button"
              onClick={handleStartContest}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-xs font-medium text-white shadow-lg shadow-indigo-500/20 transition cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" />
              {sundayToday ? 'Start Sunday Contest' : 'Start Practice Contest'}
            </button>
          </div>
        ) : null}
      </div>

      {/* Active Contest Focus Layout */}
      {activeContest && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-[#111114] border border-zinc-800 rounded-2xl p-5 space-y-5"
        >
          {/* Timer + Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800 pb-5">
            <div>
              <span className="text-[11px] uppercase tracking-wider text-zinc-500">
                {activeContest.status === 'completed' ? 'Contest Completed' : 'Time Remaining'}
              </span>
              <p className="text-4xl font-mono font-bold tracking-tight text-zinc-100 mt-0.5">
                {formatTimer(secondsLeft)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeContest.status === 'active' && (
                <>
                  <button
                    type="button"
                    onClick={() => setTimerRunning((r) => !r)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-zinc-100 border border-zinc-700 cursor-pointer"
                  >
                    {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    {timerRunning ? 'Pause' : 'Resume'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTimerRunning(false);
                      setSecondsLeft(CONTEST_DURATION_SECONDS);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-xs text-zinc-300 border border-zinc-800 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset
                  </button>
                  <button
                    type="button"
                    onClick={handleFinishContest}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white cursor-pointer"
                  >
                    Finish &amp; Save
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Animated Progress Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-400">Contest Progress</span>
              <span className="font-mono text-zinc-200">
                {completedCount}/{totalCount} solved ({progressPct}%)
              </span>
            </div>
            <div className="h-2 rounded-full bg-zinc-900 overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${progressPct}%` }}
                transition={{ duration: 0.35 }}
                className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500"
              />
            </div>
          </div>

          {/* Subtle Mix Summary Pill */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-[11px] font-mono text-zinc-300">
              <span>
                Mix: {mixSummary.easy} Easy · {mixSummary.medium} Med · {mixSummary.hard} Hard
              </span>
              <span className="text-zinc-600">|</span>
              <span>
                <span className="text-emerald-400">{mixSummary.mastered} Mastered</span> ·{' '}
                <span className="text-zinc-300">{mixSummary.normal} Normal</span>
              </span>
            </div>

            {mixSummary.backfilled && (
              <span className="inline-flex items-center gap-1.5 text-[11px] text-amber-300/80">
                <Info className="h-3.5 w-3.5 shrink-0" />
                Some slots were backfilled from available questions due to pool size.
              </span>
            )}
          </div>

          {/* Contest Question List */}
          <div className="space-y-3">
            {contestQuestions.map((q) => {
              const isDone = activeContest.completed_ids.includes(q.id);
              const isRevealed = Boolean(revealedIds[q.id]);
              const isNotePeeked = Boolean(peekedNoteIds[q.id]);
              const hasNotes = q.notes.trim().length > 0;
              const hierarchy = getQuestionPath(data, q).label;

              return (
                <div
                  key={q.id}
                  className={`rounded-xl border p-4 transition ${
                    isDone
                      ? 'bg-emerald-500/5 border-emerald-500/30'
                      : 'bg-zinc-950/70 border-zinc-800'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => toggleContestQuestion(activeContest.id, q.id)}
                        className="mt-0.5 text-zinc-400 hover:text-emerald-400 cursor-pointer shrink-0"
                      >
                        {isDone ? (
                          <CheckSquare className="h-5 w-5 text-emerald-400" />
                        ) : (
                          <Square className="h-5 w-5" />
                        )}
                      </button>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs text-zinc-400">
                            #{String(q.leetcode_no).padStart(4, '0')}
                          </span>
                          <a
                            href={q.leetcode_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`text-sm font-medium inline-flex items-center gap-1.5 hover:text-indigo-400 ${
                              isDone ? 'line-through text-zinc-400' : 'text-zinc-100'
                            }`}
                          >
                            {q.title}
                            <ExternalLink className="h-3.5 w-3.5 text-zinc-500" />
                          </a>
                          <span className="text-[11px] px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-300">
                            {q.difficulty}
                          </span>
                          <span
                            className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                              q.comfort_level === 'mastered'
                                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                                : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                            }`}
                          >
                            {q.comfort_level === 'mastered' ? 'Mastered' : 'Normal'}
                          </span>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <span
                            className={`text-[11px] px-2 py-0.5 rounded border border-zinc-800 bg-zinc-900 text-zinc-300 transition ${
                              isRevealed ? '' : 'blur-xs select-none'
                            }`}
                          >
                            {hierarchy || 'Hidden Pattern'}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedIds((prev) => ({ ...prev, [q.id]: !isRevealed }))
                            }
                            className="inline-flex items-center gap-1 text-[11px] text-indigo-400 hover:text-indigo-300 cursor-pointer"
                          >
                            {isRevealed ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                            {isRevealed ? 'Hide Pattern' : 'Reveal Pattern'}
                          </button>

                          {hasNotes && (
                            <button
                              type="button"
                              onClick={() =>
                                setPeekedNoteIds((prev) => ({ ...prev, [q.id]: !isNotePeeked }))
                              }
                              className="inline-flex items-center gap-1 text-[11px] text-amber-400 hover:text-amber-300 cursor-pointer ml-2"
                            >
                              <StickyNote className="h-3 w-3" />
                              {isNotePeeked ? 'Hide Note' : 'Peek Note'}
                            </button>
                          )}
                        </div>

                        {hasNotes && isNotePeeked && (
                          <div className="mt-2.5 rounded-lg border border-amber-500/25 bg-amber-500/5 px-3 py-2 text-xs text-amber-100/90 whitespace-pre-wrap">
                            {q.notes}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Summary Card when completed */}
          {activeContest.status === 'completed' && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-emerald-200">
                  Contest Summary — {formatShortDate(activeContest.contest_date)}
                </p>
                <p className="text-xs text-emerald-300/80">
                  Solved {completedCount} of {totalCount} problems ({progressPct}%). Saved to your contest log.
                </p>
              </div>
              <button
                type="button"
                onClick={handleStartContest}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white cursor-pointer self-start sm:self-auto"
              >
                New Contest
              </button>
            </div>
          )}
        </motion.div>
      )}

      {/* Past Contests History */}
      {data.contests.length > 0 && (
        <div className="bg-[#111114] border border-zinc-800 rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-zinc-200">Contest History</h2>
          <div className="space-y-2">
            {data.contests.map((c) => (
              <div
                key={c.id}
                onClick={() => setActiveContestId(c.id)}
                className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs cursor-pointer transition ${
                  c.id === activeContestId
                    ? 'border-indigo-500/40 bg-indigo-500/10'
                    : 'border-zinc-800 bg-zinc-950/60 hover:border-zinc-700'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono text-zinc-300">{formatShortDate(c.contest_date)}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] border ${
                      c.status === 'completed'
                        ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                        : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                    }`}
                  >
                    {c.status === 'completed' ? 'Completed' : 'In Progress'}
                  </span>
                </div>
                <span className="font-mono text-zinc-400">
                  {c.completed_ids.length}/{c.question_ids.length} solved
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
