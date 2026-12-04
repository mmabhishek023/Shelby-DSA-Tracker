import { useEffect, useState } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  Shuffle,
  Trophy,
  ExternalLink,
  Eye,
  CheckCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDsa, findPath } from "./DsaProvider";
import { pickContest } from "@/services/dsaService";
import type { Question } from "@/types/dsa";
import { toast } from "sonner";
export function ContestPage() {
  const { state, ready } = useDsa();
  const [count, setCount] = useState(3);
  const [pool, setPool] = useState<Question[]>([]);
  const [seconds, setSeconds] = useState(3600);
  const [running, setRunning] = useState(false);
  const [deadline, setDeadline] = useState(0);
  const [solved, setSolved] = useState<string[]>([]);
  const [reveal, setReveal] = useState(false);
  useEffect(() => {
    if (ready) setPool(pickContest(state.questions, 3));
  }, [ready]);
  useEffect(() => {
    if (!running) return;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSeconds(remaining);
      if (remaining === 0) {
        setRunning(false);
        toast.info("Time’s up! Review your contest progress.");
      }
    };
    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [running, deadline]);
  const reset = () => {
    setRunning(false);
    setSeconds(3600);
    setSolved([]);
    setReveal(false);
  };
  const choose = (n: number) => {
    setCount(n);
    setPool(pickContest(state.questions, n));
    reset();
  };
  return (
    <div className="contest-page">
      <div className="page-heading">
        <div>
          <h1 className="page-title">
            Sunday contest<span className="text-primary">.</span>
          </h1>
          <p className="page-subtitle">A quiet hour. A few problems. Just you and the challenge.</p>
        </div>
        <Trophy className="text-warning" size={25} />
      </div>
      <section className="contest-focus">
        <span className="timer-label">
          {running ? "Contest in progress" : seconds === 0 ? "Time’s up" : "Your focus session"}
        </span>
        <div
          className={`timer ${seconds === 0 ? "finished" : ""}`}
          role="timer"
          aria-label="Contest countdown"
        >
          {String(Math.floor(seconds / 60)).padStart(2, "0")}:
          {String(seconds % 60).padStart(2, "0")}
        </div>
        <div className="timer-controls">
          <Button
            disabled={!pool.length || seconds === 0}
            onClick={() => {
              if (running) {
                setSeconds(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
                setRunning(false);
              } else {
                setDeadline(Date.now() + seconds * 1000);
                setRunning(true);
              }
            }}
          >
            {running ? <Pause /> : <Play />}
            {running ? "Pause" : seconds === 3600 ? "Start contest" : "Resume"}
          </Button>
          <Button variant="outline" onClick={reset}>
            <RotateCcw />
            Reset
          </Button>
        </div>
      </section>
      <div className="contest-settings">
        <div className="contest-count">
          <span>Questions</span>
          {[3, 4, 5].map((n) => (
            <Button
              variant="outline"
              size="sm"
              key={n}
              disabled={running}
              className={count === n ? "count-active" : ""}
              onClick={() => choose(n)}
              aria-pressed={count === n}
            >
              {n}
            </Button>
          ))}
          <Button
            variant="ghost"
            size="icon"
            title="Shuffle questions"
            aria-label="Shuffle questions"
            disabled={running}
            onClick={() => choose(count)}
          >
            <Shuffle />
          </Button>
        </div>
        <label className="reveal-label">
          <Eye size={14} />
          Reveal pattern
          <input type="checkbox" checked={reveal} onChange={(e) => setReveal(e.target.checked)} />
        </label>
      </div>
      <div className="contest-progress">
        <progress
          className="native-progress"
          value={solved.length}
          max={pool.length || 1}
          aria-label="Contest progress"
        />
        <span>
          {solved.length} / {pool.length} solved
        </span>
      </div>
      {pool.map((q, index) => {
        const path = findPath(state, q.subPatternId);
        return (
          <article
            key={q.id}
            className={`contest-question ${solved.includes(q.id) ? "solved" : ""}`}
          >
            <input
              type="checkbox"
              aria-label={`Mark ${q.title} solved`}
              checked={solved.includes(q.id)}
              onChange={(e) =>
                setSolved((s) => (e.target.checked ? [...s, q.id] : s.filter((id) => id !== q.id)))
              }
            />
            <span className="question-number">0{index + 1}</span>
            <div className="contest-question-main">
              <h2 className="question-title">
                <a href={q.url} target="_blank" rel="noopener noreferrer">
                  {q.title}
                  <ExternalLink />
                </a>
              </h2>
              <div
                className={`pattern-badges ${reveal ? "" : "hidden-pattern"}`}
                aria-hidden={!reveal}
              >
                <span>{path?.topic.name}</span>
                <span>{path?.pattern.name}</span>
                <span>{path?.subPattern.name}</span>
              </div>
            </div>
            <span className={`difficulty ${q.difficulty.toLowerCase()}`}>{q.difficulty}</span>
          </article>
        );
      })}
      {!pool.length && (
        <div className="empty-state">
          <Trophy />
          <h3>Your contest pool is empty</h3>
          <p>Add some questions in the tracker to start a contest.</p>
        </div>
      )}
      {solved.length > 0 && solved.length === pool.length && (
        <div className="empty-state mt-6">
          <CheckCheck />
          <h3>Every question, conquered.</h3>
          <p>
            Completed with {Math.floor(seconds / 60)} minutes remaining. Ready for another round?
          </p>
        </div>
      )}
    </div>
  );
}
