import React, { useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

interface NotesEditorProps {
  initialNotes: string;
  onSave: (notes: string) => Promise<void>;
}

const SNIPPET_CHIPS = ['Approach: ', 'Edge Cases: ', 'Time/Space: '] as const;

export function NotesEditor({ initialNotes, onSave }: NotesEditorProps) {
  const [draft, setDraft] = useState(initialNotes);
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    setDraft(initialNotes);
  }, [initialNotes]);

  const commitSave = async (showToast = true) => {
    if (draft === initialNotes) return;
    setSaving(true);
    await onSave(draft);
    setSaving(false);
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 1800);
    if (showToast) toast.success('Saved note');
  };

  const handleInsertChip = (chip: string) => {
    setDraft((prev) => {
      if (!prev.trim()) return chip;
      return prev.endsWith('\n') ? `${prev}${chip}` : `${prev}\n${chip}`;
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      commitSave(true);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {SNIPPET_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleInsertChip(chip)}
              className="px-2 py-0.5 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[10px] font-mono text-zinc-400 hover:text-indigo-300 transition cursor-pointer"
            >
              + {chip.replace(': ', '')}
            </button>
          ))}
        </div>
        <span className="text-[10px] font-mono text-zinc-500">
          {saving ? (
            <span className="inline-flex items-center gap-1 text-zinc-400">
              <Loader2 className="h-3 w-3 animate-spin" /> Saving...
            </span>
          ) : justSaved ? (
            <span className="inline-flex items-center gap-1 text-emerald-400">
              <Check className="h-3 w-3" /> Saved
            </span>
          ) : (
            'Ctrl+Enter or blur to save'
          )}
        </span>
      </div>

      <textarea
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => commitSave(false)}
        onKeyDown={handleKeyDown}
        rows={3}
        placeholder="Write your intuition, key trick, edge cases, or time/space complexity for quick recall..."
        className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500"
      />

      <div className="flex justify-end">
        <button
          type="button"
          disabled={saving}
          onClick={() => commitSave(true)}
          className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 text-xs font-medium text-zinc-100 border border-zinc-700 transition cursor-pointer"
        >
          {saving ? 'Saving...' : 'Save'}
        </button>
      </div>
    </div>
  );
}
