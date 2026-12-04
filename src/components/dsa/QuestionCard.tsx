import { useState } from "react";
import {
  ExternalLink,
  CalendarDays,
  Check,
  CheckCheck,
  Clock3,
  FileText,
  ChevronDown,
  RotateCcw,
  Trash2,
  Save,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDsa } from "./DsaProvider";
import { localDate } from "@/services/dsaService";
import type { Question } from "@/types/dsa";
import { Modal } from "./Modal";
export function QuestionCard({ question }: { question: Question }) {
  const { revise, update } = useDsa();
  const [notesOpen, setNotesOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const today = localDate();
  const status = question.mastered
    ? "Mastered"
    : question.dueDate === today
      ? "Due today"
      : question.dueDate && question.dueDate < today
        ? "Overdue"
        : question.dueDate
          ? `Due ${new Date(`${question.dueDate}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
          : "Not scheduled";
  const statusColor = question.mastered
    ? "text-success"
    : status === "Overdue"
      ? "text-destructive"
      : status === "Due today"
        ? "text-warning"
        : "";
  return (
    <article className={`question-card ${question.mastered ? "is-mastered" : ""}`}>
      <div className="question-top">
        <span className="question-number">#{question.number}</span>
        <h3 className="question-title">
          <a href={question.url} target="_blank" rel="noopener noreferrer">
            {question.title}
            <ExternalLink />
          </a>
        </h3>
        <select
          aria-label={`Difficulty for ${question.title}`}
          title="Change difficulty"
          className={`difficulty difficulty-select ${question.difficulty.toLowerCase()}`}
          value={question.difficulty}
          onChange={(e) =>
            update((s) => ({
              ...s,
              questions: s.questions.map((q) =>
                q.id === question.id
                  ? { ...q, difficulty: e.target.value as Question["difficulty"] }
                  : q,
              ),
            }))
          }
        >
          {["Easy", "Medium", "Hard"].map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
        <Button
          variant="ghost"
          className="icon-muted h-5 w-5 p-0"
          aria-label={`Delete ${question.title}`}
          title="Delete question"
          onClick={() => setDeleting(true)}
        >
          <Trash2 className="size-3" />
        </Button>
      </div>
      <div className="question-meta">
        <span className={statusColor}>
          {question.mastered ? <CheckCheck /> : <Clock3 />}
          {status}
        </span>
        <Button variant="ghost" onClick={() => setNotesOpen(!notesOpen)} aria-expanded={notesOpen}>
          <FileText />
          {question.notes ? "View notes" : "Add notes"}
          <ChevronDown />
        </Button>
      </div>
      {notesOpen && (
        <div className="notes-section">
          <div className="notes-heading">
            <span>
              <FileText size={12} />
              Notes
            </span>
            <span>
              <Save size={12} />
              Saved locally
            </span>
          </div>
          <textarea
            className="notes-editor"
            aria-label={`Notes for ${question.title}`}
            value={question.notes}
            placeholder="Your approach, edge cases, and takeaways…"
            onChange={(e) =>
              update((s) => ({
                ...s,
                questions: s.questions.map((q) =>
                  q.id === question.id ? { ...q, notes: e.target.value } : q,
                ),
              }))
            }
          />
        </div>
      )}
      <div className="question-bottom">
        <span className="revision-label">
          <RotateCcw /> NEXT REVISION
        </span>
        <div className="revision-buttons">
          <Button size="sm" variant="outline" onClick={() => revise(question.id, 1)}>
            <CalendarDays />
            Tomorrow <span className="font-mono">+1d</span>
          </Button>
          <Button size="sm" variant="outline" onClick={() => revise(question.id, 2)}>
            <CalendarDays />
            Day after <span className="font-mono">+2d</span>
          </Button>
          <Button size="sm" variant="outline" onClick={() => revise(question.id, 7)}>
            <CalendarDays />
            Next week <span className="font-mono">+7d</span>
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="master-button"
            aria-pressed={question.mastered}
            onClick={() => revise(question.id, "mastered")}
          >
            <Check />
            Mastered
          </Button>
        </div>
      </div>
      {deleting && (
        <Modal title="Delete question?" onClose={() => setDeleting(false)}>
          <p className="text-sm text-muted-foreground">
            Remove #{question.number} and its saved notes? This cannot be undone.
          </p>
          <div className="modal-actions">
            <Button variant="outline" onClick={() => setDeleting(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                update((s) => ({
                  ...s,
                  questions: s.questions.filter((q) => q.id !== question.id),
                }));
                setDeleting(false);
              }}
            >
              Delete question
            </Button>
          </div>
        </Modal>
      )}
    </article>
  );
}
