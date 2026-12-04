import { useMemo, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { CalendarClock, CheckCircle2, Layers } from 'lucide-react';
import { useDsa } from '../context/DsaContext';
import { getQuestionPath } from '../lib/hierarchy';
import { formatCalendarDate, useLocalClock } from '../utils/dateUtils';
import { QuestionCard } from './QuestionCard';

interface RevisionsTabProps {
  onGoToTracker: () => void;
}

type RevisionBucket = 'today' | 'tomorrow' | 'upcoming';

export function RevisionsTab({ onGoToTracker }: RevisionsTabProps) {
  const {
    data,
    updateQuestionNotes,
    updateQuestionRevision,
    scheduleQuestionCustomDate,
    deleteQuestion,
  } = useDsa();
  const { todayStr, tomorrowStr } = useLocalClock();
  const [bucket, setBucket] = useState<RevisionBucket>('today');

  const { todayQueue, tomorrowQueue, upcomingQueue } = useMemo(() => {
    const active = data.questions.filter(
      (q) => q.comfort_level !== 'mastered' && q.next_revision_date !== null,
    );

    const sortByDate = (a: (typeof active)[number], b: (typeof active)[number]) =>
      (a.next_revision_date ?? '').localeCompare(b.next_revision_date ?? '');

    const todayList = active
      .filter((q) => q.next_revision_date! <= todayStr)
      .sort(sortByDate);

    const tomorrowList = active
      .filter((q) => q.next_revision_date === tomorrowStr)
      .sort(sortByDate);

    const upcomingList = active
      .filter((q) => q.next_revision_date! > tomorrowStr)
      .sort(sortByDate);

    return {
      todayQueue: todayList,
      tomorrowQueue: tomorrowList,
      upcomingQueue: upcomingList,
    };
  }, [data.questions, todayStr, tomorrowStr]);

  const activeList =
    bucket === 'today' ? todayQueue : bucket === 'tomorrow' ? tomorrowQueue : upcomingQueue;

  const tomorrowFormatted = formatCalendarDate(tomorrowStr, true);

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-6 py-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-100 flex items-center gap-2">
            <CalendarClock className="h-5 w-5 text-amber-400" />
            Revisions Queue
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Synced with your local calendar ({formatCalendarDate(todayStr, true)}). Reschedule or mark mastered as you solve.
          </p>
        </div>

        {/* 3 Filter Sub-Tabs: Today | Tomorrow | Upcoming */}
        <div className="inline-flex items-center gap-1 bg-[#111114] border border-zinc-800 p-1 rounded-xl self-start">
          <button
            type="button"
            onClick={() => setBucket('today')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
              bucket === 'today'
                ? 'bg-zinc-800 text-zinc-100 shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <span>Today</span>
            <span
              className={`font-mono text-[10px] px-1.5 py-0.2 rounded-full ${
                todayQueue.length > 0
                  ? 'bg-rose-500/20 text-rose-300'
                  : 'bg-zinc-900 text-zinc-500'
              }`}
            >
              {todayQueue.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setBucket('tomorrow')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
              bucket === 'tomorrow'
                ? 'bg-zinc-800 text-zinc-100 shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <span>Tomorrow</span>
            <span className="text-[10px] text-zinc-500 hidden sm:inline">({tomorrowFormatted})</span>
            <span className="font-mono text-[10px] px-1.5 py-0.2 rounded-full bg-indigo-500/20 text-indigo-300">
              {tomorrowQueue.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setBucket('upcoming')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
              bucket === 'upcoming'
                ? 'bg-zinc-800 text-zinc-100 shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <span>Upcoming</span>
            <span className="font-mono text-[10px] px-1.5 py-0.2 rounded-full bg-zinc-900 text-zinc-400">
              {upcomingQueue.length}
            </span>
          </button>
        </div>
      </div>

      {activeList.length === 0 ? (
        <div className="bg-[#111114] border border-zinc-800 rounded-2xl p-12 text-center space-y-3">
          <div className="h-12 w-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center mx-auto">
            <CheckCircle2 className="h-6 w-6 text-emerald-400" />
          </div>
          <h2 className="text-base font-semibold text-zinc-100">
            {bucket === 'today'
              ? 'All caught up for today!'
              : bucket === 'tomorrow'
                ? `Nothing scheduled for ${tomorrowFormatted}`
                : 'No upcoming revisions scheduled'}
          </h2>
          <p className="text-xs text-zinc-400 max-w-sm mx-auto">
            Use the quick reschedule buttons or calendar picker on any problem in the Tracker to schedule it here.
          </p>
          <button
            type="button"
            onClick={onGoToTracker}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-zinc-100 border border-zinc-700 transition cursor-pointer"
          >
            <Layers className="h-3.5 w-3.5" />
            Open Tracker
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <AnimatePresence mode="popLayout">
            {activeList.map((q) => (
              <QuestionCard
                key={q.id}
                question={q}
                contextLabel={getQuestionPath(data, q).label}
                onUpdateRevision={updateQuestionRevision}
                onScheduleCustomDate={scheduleQuestionCustomDate}
                onUpdateNotes={updateQuestionNotes}
                onDelete={deleteQuestion}
              />
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
