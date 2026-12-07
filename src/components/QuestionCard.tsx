import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  StickyNote,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { formatShortDate, getRevisionStatus } from '../lib/date';
import { getLocalDateString } from '../utils/dateUtils';
import type { ComfortLevel, Question } from '../types/dsa';
import { NotesEditor } from './NotesEditor';

interface QuestionCardProps {
  question: Question;
  contextLabel?: string;
  onUpdateRevision: (id: string, comfort: ComfortLevel) => Promise<void>;
  onScheduleCustomDate?: (id: string, isoDate: string) => Promise<void>;
  onUpdateNotes: (id: string, notes: string) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

const DIFFICULTY_STYLES: Record<Question['difficulty'], string> = {
  Easy: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25',
  Medium: 'bg-amber-500/10 text-amber-400 border-amber-500/25',
  Hard: 'bg-rose-500/10 text-rose-400 border-rose-500/25',
};

export function QuestionCard({
  question,
  contextLabel,
  onUpdateRevision,
  onScheduleCustomDate,
  onUpdateNotes,
  onDelete,
}: QuestionCardProps) {
  const [notesOpen, setNotesOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const hasNotes = question.notes.trim().length > 0;

  const status = getRevisionStatus(question.next_revision_date, question.comfort_level);
  const paddedNo = `#${String(question.leetcode_no).padStart(4, '0')}`;

  const statusBadge = {
    mastered: {
      text: 'Mastered',
      cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    },
    overdue: {
      text: `Overdue (${formatShortDate(question.next_revision_date)})`,
      cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    },
    due_today: {
      text: 'Due Today',
      cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    },
    tomorrow: {
      text: 'Tomorrow',
      cls: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
    },
    due_soon: {
      text: formatShortDate(question.next_revision_date),
      cls: 'bg-amber-500/10 text-amber-300 border-amber-500/20',
    },
    scheduled: {
      text: formatShortDate(question.next_revision_date),
      cls: 'bg-zinc-800/80 text-zinc-400 border-zinc-700',
    },
  }[status];

  const handleRevision = async (comfort: ComfortLevel, label: string) => {
    await onUpdateRevision(question.id, comfort);
    toast.success(`Scheduled: ${label}`);
  };

  const handleCustomDateChange = async (isoDate: string) => {
    if (!isoDate || !onScheduleCustomDate) return;
    await onScheduleCustomDate(question.id, isoDate);
    setPickerOpen(false);
    toast.success(`Scheduled for ${formatShortDate(isoDate)}`);
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      className="bg-[#111114] border border-zinc-800 hover:border-zinc-700 rounded-xl p-4 transition"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          {contextLabel && (
            <p className="text-[11px] text-zinc-500 mb-1 truncate">{contextLabel}</p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold text-zinc-400 bg-zinc-900 border border-zinc-800 px-2 py-0.5 rounded-md">
              {paddedNo}
            </span>
            <a
              href={question.leetcode_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-medium text-zinc-100 hover:text-indigo-400 inline-flex items-center gap-1.5 transition truncate"
            >
              <span className="truncate">{question.title}</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
            </a>
            <span
              className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${DIFFICULTY_STYLES[question.difficulty]}`}
            >
              {question.difficulty}
            </span>
            <span className={`text-[11px] font-mono px-2 py-0.5 rounded-md border ${statusBadge.cls}`}>
              {statusBadge.text}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setNotesOpen((v) => !v)}
            className={`relative inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs border transition cursor-pointer ${
              hasNotes
                ? 'border-amber-500/35 bg-amber-500/10 text-amber-200 hover:border-amber-400/50'
                : notesOpen
                  ? 'border-zinc-700 bg-zinc-800/70 text-zinc-200'
                  : 'border-zinc-800 bg-zinc-900/50 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <StickyNote className="h-3.5 w-3.5" />
            <span>Notes</span>
            {hasNotes && (
              <span
                title="Has saved note"
                className="h-1.5 w-1.5 rounded-full bg-amber-400 shrink-0"
              />
            )}
            {notesOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </button>
          {onDelete && (
            confirmingDelete ? (
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={async () => {
                    await onDelete(question.id);
                    toast.success('Question deleted');
                  }}
                  className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-[11px] font-medium text-white transition cursor-pointer"
                >
                  Confirm?
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(false)}
                  className="px-2 py-1 rounded-lg border border-zinc-800 text-[11px] text-zinc-400 hover:text-zinc-200 transition cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                title="Delete question"
                aria-label="Delete question"
                className="p-1.5 rounded-lg border border-zinc-800 text-zinc-500 hover:text-rose-400 hover:border-rose-500/30 transition cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )
          )}
        </div>
      </div>

      {/* Quick revision buttons + Custom Calendar Date Picker */}
      <div className="mt-3 pt-3 border-t border-zinc-800/70 space-y-2.5 sm:space-y-0 sm:flex sm:flex-wrap sm:items-center sm:justify-between gap-2">
        <span className="block text-[11px] font-mono text-zinc-500">
          Revisions: <span className="text-zinc-300">{question.revision_count}</span>
        </span>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleRevision('hard', 'Tomorrow (+1d)')}
            className="min-h-[40px] sm:min-h-0 px-2.5 py-1.5 sm:py-1 rounded-lg text-[11px] font-medium border border-rose-500/25 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 transition cursor-pointer"
          >
            Tomorrow (+1d)
          </button>
          <button
            type="button"
            onClick={() => handleRevision('medium', 'Day After (+2d)')}
            className="min-h-[40px] sm:min-h-0 px-2.5 py-1.5 sm:py-1 rounded-lg text-[11px] font-medium border border-amber-500/25 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 transition cursor-pointer"
          >
            Day After (+2d)
          </button>
          <button
            type="button"
            onClick={() => handleRevision('easy', 'Next Week (+7d)')}
            className="min-h-[40px] sm:min-h-0 px-2.5 py-1.5 sm:py-1 rounded-lg text-[11px] font-medium border border-emerald-500/25 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 transition cursor-pointer"
          >
            Next Week (+7d)
          </button>
          <button
            type="button"
            onClick={() => handleRevision('mastered', 'Mastered')}
            className={`min-h-[40px] sm:min-h-0 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 sm:py-1 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
              question.comfort_level === 'mastered'
                ? 'border-emerald-500 bg-emerald-500/25 text-emerald-200'
                : 'border-emerald-500/30 bg-emerald-600/15 text-emerald-300 hover:bg-emerald-600/30'
            }`}
          >
            <CheckCircle2 className="h-3 w-3" />
            Mastered
          </button>

          {onScheduleCustomDate && (
            <div className="col-span-2 sm:col-span-1 relative inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPickerOpen((v) => !v)}
                title="Pick custom revision date"
                aria-label="Pick custom revision date"
                className={`min-h-[38px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border transition cursor-pointer ${
                  pickerOpen
                    ? 'border-indigo-500 bg-indigo-500/15 text-indigo-300'
                    : 'border-zinc-800 bg-zinc-900/60 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                }`}
              >
                <Calendar className="h-3.5 w-3.5" />
                <span className="sm:hidden text-[11px]">Custom Date</span>
              </button>
              {pickerOpen && (
                <input
                  type="date"
                  min={getLocalDateString(0)}
                  defaultValue={question.next_revision_date ?? getLocalDateString(1)}
                  onChange={(e) => handleCustomDateChange(e.target.value)}
                  className="rounded-lg bg-zinc-950 border border-indigo-500/50 px-2 py-1 text-[11px] font-mono text-zinc-100 focus:outline-none"
                />
              )}
            </div>
          )}
        </div>
      </div>

      {/* Expandable inline notes */}
      {notesOpen && (
        <div className="mt-3 pt-3 border-t border-zinc-800/70">
          <NotesEditor
            initialNotes={question.notes}
            onSave={(notes) => onUpdateNotes(question.id, notes)}
          />
        </div>
      )}
    </motion.div>
  );
}
