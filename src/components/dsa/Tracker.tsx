import { useState } from "react";
import {
  BookOpen,
  CircleCheck,
  CalendarDays,
  Flame,
  Search,
  ChevronRight,
  Hash,
  Plus,
  SlidersHorizontal,
  PanelLeft,
  Sparkles,
  Inbox,
  ArrowUpRight,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useDsa, findPath } from "./DsaProvider";
import { TopicSidebar } from "./TopicSidebar";
import { QuestionCard } from "./QuestionCard";
import { Modal } from "./Modal";
import { resolveQuestion } from "@/services/dsaService";
import type { Difficulty } from "@/types/dsa";
import { toast } from "sonner";
export function Tracker() {
  const { state, selected, update, due, streak, ready } = useDsa();
  const [drawer, setDrawer] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [number, setNumber] = useState("");
  const [custom, setCustom] = useState(false);
  const [title, setTitle] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty>("Medium");
  const path = findPath(state, selected);
  const questions = state.questions.filter((q) => q.subPatternId === selected);
  const visible = questions.filter(
    (q) =>
      (filter === "All" || q.difficulty === filter) &&
      `${q.title} ${q.number}`.toLowerCase().includes(search.toLowerCase()),
  );
  const mastered = state.questions.filter((q) => q.mastered).length;
  const percentage = state.questions.length
    ? Math.round((mastered / state.questions.length) * 100)
    : 0;
  const add = () => {
    const n = Number(number);
    if (!Number.isInteger(n) || n < 1 || n > 9999) {
      toast.error("Enter a valid LeetCode number between 1 and 9999.");
      return;
    }
    if (!path) {
      toast.error("Choose or add a sub-pattern first.");
      return;
    }
    if (questions.some((q) => q.number === n)) {
      toast.error("This question is already in this sub-pattern.");
      return;
    }
    update((s) => ({
      ...s,
      questions: [
        ...s.questions,
        {
          id: crypto.randomUUID(),
          ...resolveQuestion(n, title, custom ? difficulty : undefined),
          subPatternId: selected,
          notes: "",
          dueDate: null,
          mastered: false,
        },
      ],
    }));
    setNumber("");
    setTitle("");
    setCustom(false);
    toast.success(`Question #${n} added.`);
  };
  const date = ready
    ? new Date().toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "Fri, Dec 4, 2026";
  return (
    <>
      <div className="page-heading">
        <div>
          <h1 className="page-title">
            Your quest, one pattern at a time<span className="text-primary">.</span>
          </h1>
          <p className="page-subtitle">Organize your practice. Build intuition. Make it stick.</p>
        </div>
        <span className="date-tag">
          <CalendarDays size={14} />
          {date}
        </span>
      </div>
      <div className="kpi-grid">
        <div className="kpi">
          <div className="kpi-label">
            Total questions
            <BookOpen />
          </div>
          <div className="kpi-value">
            {state.questions.length}
            <small>in your collection</small>
          </div>
          <p className="kpi-detail">
            Across {state.topics.length} topics · {state.topics.flatMap((t) => t.patterns).length}{" "}
            patterns
          </p>
        </div>
        <div className="kpi">
          <div className="kpi-label">
            Mastered
            <CircleCheck className="text-success" />
          </div>
          <div className="kpi-value text-success">
            {percentage}%
            <small>
              {mastered} of {state.questions.length} questions
            </small>
          </div>
          <div className="mini-progress">
            <progress
              className="native-progress"
              value={percentage}
              max={100}
              aria-label="Questions mastered"
            />
          </div>
        </div>
        <div className="kpi">
          <div className="kpi-label">
            Due today
            <CalendarDays className="text-warning" />
          </div>
          <div className="kpi-value text-warning">
            {due.length}
            <small>ready for a revisit</small>
          </div>
          <p className="kpi-detail">A little repetition goes a long way</p>
        </div>
        <div className="kpi">
          <div className="kpi-label">
            Current streak
            <Flame className="text-warning" />
          </div>
          <div className="kpi-value">
            {streak}
            <small>{streak === 1 ? "day" : "days"} of consistency</small>
          </div>
          <p className="kpi-detail">
            {streak ? "Keep the momentum going" : "Your next revision starts a streak"}
          </p>
        </div>
      </div>
      <Button variant="outline" size="sm" className="mobile-topics" onClick={() => setDrawer(true)}>
        <PanelLeft />
        Browse topics
      </Button>
      <div className="tracker-layout">
        <TopicSidebar open={drawer} onClose={() => setDrawer(false)} />
        <section className="min-w-0">
          {path ? (
            <>
              <div className="panel-header">
                <div>
                  <div className="breadcrumb">
                    <span>{path.topic.name}</span>
                    <ChevronRight />
                    <span>{path.pattern.name}</span>
                    <ChevronRight />
                    <span>{path.subPattern.name}</span>
                  </div>
                  <h2 className="panel-title">
                    {path.subPattern.name}
                    <span className="panel-count">{questions.length} questions</span>
                  </h2>
                  <p className="panel-description">
                    {selected === "variable"
                      ? "Expand, shrink, and find the window that works."
                      : `Build your intuition for ${path.subPattern.name.toLowerCase()}.`}
                  </p>
                </div>
                <Button asChild variant="outline" size="sm" className="icon-muted mt-7 text-[10px]">
                  <Link to="/ai-import">
                    <Sparkles className="ai-icon" />
                    Import questions
                    <ArrowUpRight />
                  </Link>
                </Button>
              </div>
              <div className="filters">
                <div className="search-field">
                  <Search />
                  <input
                    aria-label="Search questions"
                    placeholder="Search questions…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  <span className="font-mono text-[10px] text-muted-foreground">/</span>
                </div>
                <div className="filter-pills" aria-label="Difficulty filter">
                  {["All", "Easy", "Medium", "Hard"].map((d) => (
                    <Button
                      variant="ghost"
                      key={d}
                      className={`${d.toLowerCase()} ${filter === d ? "filter-active" : ""}`}
                      onClick={() => setFilter(d)}
                      aria-pressed={filter === d}
                    >
                      {d !== "All" && <span className="filter-dot" />}
                      {d}
                    </Button>
                  ))}
                  <SlidersHorizontal size={12} className="text-muted-foreground self-center ml-2" />
                </div>
              </div>
              <form
                className="add-question"
                onSubmit={(e) => {
                  e.preventDefault();
                  add();
                }}
              >
                <Hash />
                <input
                  aria-label="LeetCode question number"
                  placeholder="Add a question by LeetCode #"
                  inputMode="numeric"
                  value={number}
                  onChange={(e) => setNumber(e.target.value)}
                />
                <Button
                  variant="ghost"
                  type="button"
                  aria-label="Optional question details"
                  title="Optional title and difficulty"
                  className="icon-muted px-2"
                  onClick={() => setCustom(true)}
                >
                  <SlidersHorizontal />
                </Button>
                <Button type="submit" disabled={!ready}>
                  <Plus />
                  Add question
                </Button>
              </form>
              <div className="question-list">
                {visible.map((q) => (
                  <QuestionCard key={q.id} question={q} />
                ))}
              </div>
              {!visible.length && (
                <div className="empty-state">
                  <Inbox />
                  <h3>
                    {questions.length ? "No matching questions" : "A fresh pattern, a new start"}
                  </h3>
                  <p>
                    {questions.length
                      ? "Try another search or difficulty."
                      : "Add your first question to this sub-pattern."}
                  </p>
                </div>
              )}
              <div className="list-summary">
                <span>
                  Showing {visible.length} of {questions.length} questions
                </span>
                <span>{questions.filter((q) => q.mastered).length} mastered</span>
              </div>
            </>
          ) : (
            <div className="empty-state">
              <BookOpen />
              <h3>Choose your next pattern</h3>
              <p>Select a sub-pattern from your topics, or add a new one.</p>
            </div>
          )}
        </section>
      </div>
      {custom && (
        <Modal title="Question details" onClose={() => setCustom(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              add();
            }}
          >
            <div className="modal-field">
              <label htmlFor="custom-number" className="field-label">
                LeetCode number
              </label>
              <input
                id="custom-number"
                className="text-input"
                value={number}
                onChange={(e) => setNumber(e.target.value)}
                inputMode="numeric"
                required
              />
            </div>
            <div className="modal-field">
              <label htmlFor="custom-title" className="field-label">
                Title (optional)
              </label>
              <input
                id="custom-title"
                className="text-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Auto-filled for sample questions"
              />
            </div>
            <label htmlFor="custom-difficulty" className="field-label">
              Difficulty
            </label>
            <select
              className="text-input"
              id="custom-difficulty"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as Difficulty)}
            >
              {["Easy", "Medium", "Hard"].map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
            <div className="modal-actions">
              <Button variant="outline" type="button" onClick={() => setCustom(false)}>
                Cancel
              </Button>
              <Button type="submit">
                <Plus />
                Add question
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
