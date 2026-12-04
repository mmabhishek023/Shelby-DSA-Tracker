import { useRef, useState } from "react";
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
  Inbox,
  ArrowUpRight,
  X,
  ArrowDownWideNarrow,
  Pencil,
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
  const { state, selected, setSelected, update, due, streak, ready } = useDsa();
  const [drawer, setDrawer] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("saved");
  const [number, setNumber] = useState("");
  const [custom, setCustom] = useState(false);
  const [title, setTitle] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty>("Medium");
  const [destination, setDestination] = useState("variable");
  const [rename, setRename] = useState(false);
  const [patternName, setPatternName] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const path = findPath(state, selected);
  const collection = selected === "all";
  const questions = collection
    ? state.questions
    : state.questions.filter((q) => q.subPatternId === selected);
  const visible = questions.filter(
    (q) =>
      (filter === "All" || q.difficulty === filter) &&
      (status === "all" || (status === "mastered" ? q.mastered : !q.mastered)) &&
      `${q.title} ${q.number}`.toLowerCase().includes(search.toLowerCase()),
  );
  if (sort === "number") visible.sort((a, b) => a.number - b.number);
  if (sort === "difficulty") {
    const rank = { Easy: 0, Medium: 1, Hard: 2 };
    visible.sort((a, b) => rank[a.difficulty] - rank[b.difficulty]);
  }
  if (sort === "due")
    visible.sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"));
  const mastered = state.questions.filter((q) => q.mastered).length;
  const percentage = state.questions.length
    ? Math.round((mastered / state.questions.length) * 100)
    : 0;
  const openCollection = (nextStatus: string) => {
    setSelected("all");
    setStatus(nextStatus);
    setFilter("All");
    setSearch("");
  };
  const add = () => {
    const n = Number(number);
    const subId = collection ? destination : selected;
    if (!Number.isInteger(n) || n < 1 || n > 9999) {
      toast.error("Enter a LeetCode number between 1 and 9999.");
      return;
    }
    if (!findPath(state, subId)) {
      toast.error("Select a sub-pattern first.");
      return;
    }
    if (state.questions.some((q) => q.number === n && q.subPatternId === subId)) {
      toast.error("Already saved in this sub-pattern.");
      return;
    }
    update((s) => ({
      ...s,
      questions: [
        ...s.questions,
        {
          id: crypto.randomUUID(),
          ...resolveQuestion(n, title, custom ? difficulty : undefined),
          subPatternId: subId,
          notes: "",
          dueDate: null,
          mastered: false,
        },
      ],
    }));
    setNumber("");
    setTitle("");
    setCustom(false);
    setFilter("All");
    setStatus("all");
    setSearch("");
    toast.success(`#${n} added`);
    inputRef.current?.focus();
  };
  const date = ready
    ? new Date().toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })
    : "Fri, Dec 4";
  const resetFilters = () => {
    setSearch("");
    setFilter("All");
    setStatus("all");
  };
  return (
    <>
      <div className="page-heading workspace-heading">
        <div>
          <span className="eyebrow">WORKSPACE / PRACTICE</span>
          <h1 className="page-title">Problem collection</h1>
        </div>
        <div className="workspace-actions">
          <span className="date-tag">
            <CalendarDays size={14} />
            {date}
          </span>
          <Button variant="outline" asChild>
            <Link to="/ai-import">
              Import sheet
              <ArrowUpRight />
            </Link>
          </Button>
          <Button
            onClick={() => {
              if (collection || !path) {
                setCustom(true);
              } else inputRef.current?.focus();
            }}
          >
            <Plus />
            Add problem
          </Button>
        </div>
      </div>
      <div className="kpi-grid">
        <Button
          variant="ghost"
          className="kpi kpi-interactive"
          onClick={() => openCollection("all")}
          aria-label="View all questions"
        >
          <span className="kpi-label">
            Total questions
            <ArrowUpRight />
          </span>
          <span className="kpi-value">
            {state.questions.length}
            <small>questions</small>
          </span>
          <span className="kpi-detail">
            {state.topics.length} topics · {state.topics.flatMap((t) => t.patterns).length} patterns
          </span>
        </Button>
        <Button
          variant="ghost"
          className="kpi kpi-interactive"
          onClick={() => openCollection("mastered")}
          aria-label="View mastered questions"
        >
          <span className="kpi-label">
            Mastered
            <CircleCheck className="text-success" />
          </span>
          <span className="kpi-value text-success">
            {percentage}%<small>{mastered} completed</small>
          </span>
          <span className="mini-progress">
            <progress
              className="native-progress"
              value={percentage}
              max={100}
              aria-label="Questions mastered"
            />
          </span>
        </Button>
        <Button variant="ghost" asChild className="kpi kpi-interactive">
          <Link to="/revisions" aria-label="Open due revisions">
            <span className="kpi-label">
              Due today
              <ArrowUpRight className="text-warning" />
            </span>
            <span className="kpi-value text-warning">
              {due.length}
              <small>questions</small>
            </span>
            <span className="kpi-detail">Today + overdue</span>
          </Link>
        </Button>
        <div className="kpi">
          <div className="kpi-label">
            Current streak
            <Flame className="text-warning" />
          </div>
          <div className="kpi-value">
            {streak}
            <small>{streak === 1 ? "day" : "days"}</small>
          </div>
          <p className="kpi-detail">Consecutive revision days</p>
        </div>
      </div>
      <Button variant="outline" size="sm" className="mobile-topics" onClick={() => setDrawer(true)}>
        <PanelLeft />
        Topics
      </Button>
      <div className="tracker-layout">
        <TopicSidebar open={drawer} onClose={() => setDrawer(false)} />
        <section className="min-w-0">
          {path || collection ? (
            <>
              <div className="panel-header">
                <div>
                  <div className="breadcrumb">
                    <span>{collection ? "Collection" : path?.topic.name}</span>
                    <ChevronRight />
                    <span>{collection ? "All patterns" : path?.pattern.name}</span>
                  </div>
                  <h2 className="panel-title">
                    {collection ? "All questions" : path?.subPattern.name}
                    <span className="panel-count">{questions.length}</span>
                    {path && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="panel-edit"
                        title="Rename sub-pattern"
                        aria-label="Rename selected sub-pattern"
                        onClick={() => {
                          setPatternName(path.subPattern.name);
                          setRename(true);
                        }}
                      >
                        <Pencil />
                      </Button>
                    )}
                  </h2>
                </div>
                <span className="pattern-progress">
                  <CircleCheck size={13} />
                  {questions.filter((q) => q.mastered).length}/{questions.length} mastered
                </span>
              </div>
              <div className="filters">
                <div className="search-field">
                  <Search />
                  <input
                    aria-label="Search questions"
                    placeholder={collection ? "Search entire collection…" : "Search this pattern…"}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  {search && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="clear-search"
                      aria-label="Clear search"
                      onClick={() => setSearch("")}
                    >
                      <X />
                    </Button>
                  )}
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
                </div>
              </div>
              <div className="list-toolbar">
                <div className="status-tabs">
                  {[
                    ["all", "All"],
                    ["active", "In progress"],
                    ["mastered", "Mastered"],
                  ].map(([value, label]) => (
                    <Button
                      variant="ghost"
                      size="sm"
                      key={value}
                      aria-pressed={status === value}
                      className={status === value ? "status-active" : ""}
                      onClick={() => setStatus(value ?? "all")}
                    >
                      {label}
                    </Button>
                  ))}
                </div>
                <label className="sort-control">
                  <ArrowDownWideNarrow size={14} />
                  <select
                    aria-label="Sort questions"
                    value={sort}
                    onChange={(e) => setSort(e.target.value)}
                  >
                    <option value="saved">Saved order</option>
                    <option value="number">Question number</option>
                    <option value="difficulty">Difficulty</option>
                    <option value="due">Revision date</option>
                  </select>
                </label>
              </div>
              {!collection && (
                <form
                  className={`add-question ${number ? "has-input" : ""}`}
                  onSubmit={(e) => {
                    e.preventDefault();
                    add();
                  }}
                >
                  <Hash />
                  <input
                    ref={inputRef}
                    aria-label="LeetCode question number"
                    placeholder="LeetCode problem number"
                    inputMode="numeric"
                    value={number}
                    onChange={(e) => setNumber(e.target.value)}
                  />
                  <Button
                    variant="ghost"
                    type="button"
                    aria-label="Optional question details"
                    title="Set title and difficulty"
                    className="icon-muted px-2"
                    onClick={() => setCustom(true)}
                  >
                    <SlidersHorizontal />
                  </Button>
                  <Button type="submit" disabled={!ready || !number.trim()}>
                    <Plus />
                    Add
                  </Button>
                </form>
              )}
              <div className="question-list">
                {visible.map((q) => (
                  <div key={q.id}>
                    {collection && (
                      <p className="path-label">
                        {findPath(state, q.subPatternId)?.topic.name} /{" "}
                        {findPath(state, q.subPatternId)?.subPattern.name}
                      </p>
                    )}
                    <QuestionCard question={q} />
                  </div>
                ))}
              </div>
              {!visible.length && (
                <div className="empty-state">
                  <Inbox />
                  <h3>{questions.length ? "No matching questions" : "No questions yet"}</h3>
                  {questions.length ? (
                    <Button variant="outline" className="mt-3" onClick={resetFilters}>
                      Clear filters
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      className="mt-3"
                      onClick={() => inputRef.current?.focus()}
                    >
                      <Plus />
                      Add first problem
                    </Button>
                  )}
                </div>
              )}
              <div className="list-summary">
                <span>
                  {visible.length} of {questions.length} questions
                </span>
                <span>{questions.filter((q) => q.mastered).length} mastered</span>
              </div>
            </>
          ) : (
            <div className="empty-state">
              <BookOpen />
              <h3>No pattern selected</h3>
              <Button variant="outline" onClick={() => setSelected("all")} className="mt-4">
                View all questions
              </Button>
            </div>
          )}
        </section>
      </div>
      {custom && (
        <Modal title="Add problem" onClose={() => setCustom(false)}>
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
                placeholder="Problem title"
              />
            </div>
            <div className="modal-field">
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
            </div>
            {(collection || !path) && (
              <div className="modal-field">
                <label htmlFor="destination" className="field-label">
                  Save to sub-pattern
                </label>
                <select
                  id="destination"
                  className="text-input"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                >
                  {state.topics.flatMap((t) =>
                    t.patterns.flatMap((p) =>
                      p.subPatterns.map((s) => (
                        <option key={s.id} value={s.id}>
                          {t.name} / {p.name} / {s.name}
                        </option>
                      )),
                    ),
                  )}
                </select>
              </div>
            )}
            <div className="modal-actions">
              <Button variant="outline" type="button" onClick={() => setCustom(false)}>
                Cancel
              </Button>
              <Button type="submit">
                <Plus />
                Add problem
              </Button>
            </div>
          </form>
        </Modal>
      )}
      {rename && path && (
        <Modal title="Rename sub-pattern" onClose={() => setRename(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!patternName.trim()) return;
              update((s) => ({
                ...s,
                topics: s.topics.map((t) => ({
                  ...t,
                  patterns: t.patterns.map((p) => ({
                    ...p,
                    subPatterns: p.subPatterns.map((sub) =>
                      sub.id === selected ? { ...sub, name: patternName.trim() } : sub,
                    ),
                  })),
                })),
              }));
              setRename(false);
              toast.success("Sub-pattern renamed");
            }}
          >
            <label htmlFor="pattern-name" className="field-label">
              Name
            </label>
            <input
              id="pattern-name"
              className="text-input"
              value={patternName}
              onChange={(e) => setPatternName(e.target.value)}
              required
              maxLength={50}
            />
            <div className="modal-actions">
              <Button variant="outline" type="button" onClick={() => setRename(false)}>
                Cancel
              </Button>
              <Button type="submit">Save</Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
